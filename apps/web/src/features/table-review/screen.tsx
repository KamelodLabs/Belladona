"use client";

// One table review: counters, filters, grid and the panels around it.
import {
  ArrowDownAZ,
  Download,
  Ellipsis,
  EyeOff,
  FilePlus2,
  ListFilter,
  LoaderCircle,
  MessageCircle,
  Minus,
  Pencil,
  Plus,
  RefreshCw,
  Rows3,
  Square,
  Check,
  ChevronDown,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import type {
  Document,
  HumanState,
  Review,
  TableReview,
} from "../../contracts";
import {
  Button,
  CounterTile,
  Menu,
  MenuItem,
  Modal,
  moveInMenu,
  ProgressBar,
} from "@/shared/ui";
import { useMedia } from "../overview/media";
import {
  askAbout,
  askText,
  copy,
  download,
  go,
  save,
  toast,
  useApp,
} from "../overview/store";
import { Header } from "../overview/ui";
import { useView } from "../overview/view";
import { date, dayOf } from "../matters/model";
import { memberId, memberName } from "../verification/rules";
import { AgentPanel } from "./agent";
import { ColumnEditor, DocumentPicker, typeNames } from "./columns";
import { gridRows, ReviewGrid } from "./grid";
import {
  answerText,
  bulkPreview,
  bulkVerify,
  cellAt,
  cellGate,
  canEdit,
  cellKey,
  columnFilter,
  columnOf,
  columnValues,
  editAnswer,
  counters,
  exportRows,
  highlight,
  isStale,
  setHuman,
  withInstruction,
  xlsx,
  type Highlight,
} from "./model";
import { EvidencePanel, stampText } from "./panel";
import { PhoneReview } from "./phone";
import { startReview, stopReview } from "./actions";
import { runPort } from "./port";
import { apiBase } from "../overview/config";
import { reload } from "../overview/store";

const tiles = [
  ["unverified", "unverified"],
  ["verified", "verified"],
  ["needs_review", "review"],
  ["problem", "issue"],
] as const;
const verdicts = [
  ["complies", "Cumple"],
  ["deviation", "Desviación"],
  ["unacceptable", "Inaceptable"],
  ["missing_data", "Falta dato"],
] as const;
const lit: Record<string, string> = {
  unverified: "sin verificar",
  verified: "verificadas",
  needs_review: "por revisar",
  problem: "con problema",
  not_found: "«No encontrado»",
  complies: "que cumplen",
  deviation: "con desviación",
  unacceptable: "inaceptables",
  missing_data: "con falta de dato",
};
const reasons = {
  needs_review: ["ya está Por revisar", "ya están Por revisar"],
  no_source: ["sin fuente localizada", "sin fuente localizada"],
  check_not_passed: [
    "sin todas las comprobaciones",
    "sin todas las comprobaciones",
  ],
  stale: ["desactualizada", "desactualizadas"],
} as const;

// Read in handlers and in the dialog, which is rebuilt when it opens.
const now = () => Date.now();
const count = (n: number, one: string, many: string) =>
  n + " " + (n === 1 ? one : many);

export function ReviewScreen({ review }: { review: Review }) {
  const { get, list, p, query } = useApp();
  const phone = useMedia("(max-width: 768px)");
  const compact = useMedia("(max-width: 1279px)");
  const table = review.table!;
  const matter = get(review.matter);
  // The server repeats every gate of this screen.
  const allowed = canEdit(p.role, p.external);
  const readOnly = !allowed || table.state === "closed";
  const doc = useCallback(
    (id: string) => {
      const d = get(id);
      return d?.kind === "doc" ? (d as Document) : undefined;
    },
    [get],
  );
  const members = list("member");
  const me = memberId(p, members);
  // Stored work may name its author instead of pointing at the member.
  // An id has no spaces; anything else already is the name of the author.
  const person = (by: string) =>
    by.includes(" ") ? by : memberName(by, p, members);
  const actor = { type: "member", id: me } as const;

  const [filter, setFilter] = useView<string>("lit", "");
  const [grouped, group] = useView<boolean>("grouped", !!table.groupBy);
  const [open, openCell] = useState<string>();
  const [focus, move] = useState<[number, number]>([0, 1]);
  const [expanded, expand] = useState<string[]>([]);
  const [selected, select] = useState<string[]>([]);
  const [closed, close] = useState<string[]>([]);
  const [sort, sortBy] = useState<string>();
  const [menu, setMenu] = useState<{
    column: string;
    x: number;
    editing?: boolean;
    filtering?: boolean;
    header: HTMLElement;
  }>();
  const [dialog, show] = useState<"verify" | "documents" | "column">();
  const [agent, ask] = useState(query.get("agent") === "1");
  const [elapsed, tick] = useState(0);
  const root = useRef<HTMLDivElement>(null);

  const running = table.state === "running";
  useEffect(() => {
    if (!running) return;
    const beat = () => tick(Date.now() - (table.startedAt ?? Date.now()));
    beat();
    const timer = setInterval(beat, 1000);
    return () => clearInterval(timer);
  }, [running, table.startedAt]);
  // The server has no push channel: ask while it runs and read the cells.
  useEffect(() => {
    if (!apiBase || !running) return;
    const timer = setInterval(
      () => void runPort.status(review.id).then(reload, () => {}),
      3000,
    );
    return () => clearInterval(timer);
  }, [running, review.id]);

  // The one way this screen changes the shared table.
  const write = (next: TableReview, event = "") => {
    if (!readOnly) save({ ...review, table: next }, event, !event);
  };
  // Hiding a column is how one person looks at the table, not a change to it.
  const [hidden, hide] = useView<string>("hidden:" + review.id, "");

  const shown = table.columns.filter(
    (c) =>
      !c.hidden &&
      !hidden.split("|").includes(c.id) &&
      !(agent && table.asked?.hidden?.includes(c.id)),
  );
  const view = { ...table, columns: shown };
  const order = sort
    ? table.documentIds.toSorted((a, b) => {
        const text = (id: string) => {
          const cell = cellAt(table, id, sort);
          return cell ? answerText(table, cell) : "";
        };
        return text(a).localeCompare(text(b), "es", { numeric: true });
      })
    : table.documentIds;
  const rows = gridRows(view, grouped, order)
    .filter((g) => !closed.includes(g.group))
    .flatMap((g) => g.ids);
  const totals = counters(table);
  const lighted = filter ? highlight(table, filter as Highlight) : [];
  const only = filter.startsWith("column:")
    ? (JSON.parse(filter.slice(7)) as [string, string])
    : undefined;
  const cited =
    agent && table.asked
      ? Object.fromEntries(
          table.asked.points.flatMap((point, i) =>
            point.cells.map((c) => [cellKey(c), i + 1]),
          ),
        )
      : undefined;
  const failed = table.cells.filter((c) => c.run.state === "failed");
  const failedColumn = failed[0] && columnOf(table, failed[0].columnId);
  const stale = table.cells.filter((c) => isStale(table, c) && !c.edited);
  const done = table.cells.filter(
    (c) => c.run.state !== "running" && c.run.state !== "not_run",
  );
  const bilingual = table.documentIds.findIndex((id) => doc(id)?.tags?.length);

  const [docId, columnId] = open?.split(":") ?? [];
  const cell = open ? cellAt(table, docId!, columnId!) : undefined;
  const flat = table.documentIds.flatMap((d) =>
    table.columns.map((c) => d + ":" + c.id),
  );

  const focusCell = (row: number, column: number) => {
    move([row, column]);
    requestAnimationFrame(() =>
      root.current
        ?.querySelector<HTMLElement>(`[data-at="${row}:${column}"]`)
        ?.focus(),
    );
  };
  function reveal(docId: string, columnId: string) {
    openCell(docId + ":" + columnId);
    ask(false);
    const row = rows.indexOf(docId);
    const column = shown.findIndex((c) => c.id === columnId);
    if (row >= 0) move([row, column + 1]);
  }
  function mark(docId: string, columnId: string, state: HumanState["state"]) {
    const target = cellAt(table, docId, columnId);
    if (!target || readOnly) return false;
    const commit = (note?: string) => {
      const next = setHuman(table, target, state, actor, doc, Date.now(), note);
      if (next)
        write({
          ...table,
          cells: table.cells.map((c) => (c === target ? next : c)),
        });
      return !!next;
    };
    if (state === "problem") {
      void askText("Qué está mal en esta respuesta").then((note) => {
        if (note) commit(note);
      });
      return true;
    }
    if (commit()) return true;
    toast(
      state === "verified"
        ? "No se puede verificar: abre su fuente."
        : "Esta celda no se puede marcar.",
    );
    return false;
  }

  function keys(e: React.KeyboardEvent<HTMLTableElement>) {
    const at = (e.target as HTMLElement).closest<HTMLElement>("[data-at]");
    if (!at || e.ctrlKey || e.metaKey || e.altKey) return;
    const [row, column] = at.dataset.at!.split(":").map(Number) as [
      number,
      number,
    ];
    const step: Record<string, [number, number]> = {
      ArrowUp: [row - 1, column],
      ArrowDown: [row + 1, column],
      ArrowLeft: [row, column - 1],
      ArrowRight: [row, column + 1],
      Home: [row, 0],
      End: [row, shown.length],
    };
    const next = step[e.key];
    if (next && e.target === at) {
      e.preventDefault();
      focusCell(
        Math.max(0, Math.min(rows.length - 1, next[0])),
        Math.max(0, Math.min(shown.length, next[1])),
      );
      return;
    }
    const id = rows[row]!;
    if (column === 0) {
      if (e.key === " ") {
        e.preventDefault();
        toggle(id);
      }
      return;
    }
    const col = shown[column - 1]!.id;
    if (e.key === "Enter" && e.target === at) {
      e.preventDefault();
      const text = at.querySelector<HTMLElement>(".tr-text");
      const key = id + ":" + col;
      const long = text && text.scrollHeight > text.clientHeight + 1;
      if (long && !expanded.includes(key)) expand([...expanded, key]);
      else reveal(id, col);
    } else if (/^v$/i.test(e.key)) {
      e.preventDefault();
      mark(id, col, "verified");
    } else if (/^f$/i.test(e.key)) {
      e.preventDefault();
      mark(id, col, "needs_review");
    }
  }

  const toggle = (id: string) =>
    select(
      selected.includes(id)
        ? selected.filter((x) => x !== id)
        : [...selected, id],
    );
  const rerun = (cells: { docId: string; columnId: string }[]) => {
    if (!readOnly) void startReview(review.id, cells);
  };
  const preview = bulkPreview(table, selected, doc);
  const excluded = Object.entries(reasons).flatMap(([reason, [one, many]]) => {
    const n = preview.excluded.filter((c) => c.reason === reason).length;
    return n ? [`${n} ${n === 1 ? one : many}`] : [];
  });
  const excludedText = count(preview.excluded.length, "excluida", "excluidas");

  function verifySelection() {
    show(undefined);
    if (readOnly) return;
    const result = bulkVerify(table, selected, actor, doc, now());
    write(result.review, "Celdas verificadas en grupo");
    select([]);
    toast(
      count(result.verified, "celda verificada", "celdas verificadas") +
        (result.refused.length
          ? ` · ${result.refused.length} sin verificar`
          : ""),
    );
  }
  function markSelection() {
    if (readOnly) return;
    const cells = table.cells.map((c) =>
      selected.includes(c.docId) && c.human.state === "unverified"
        ? (setHuman(table, c, "needs_review", actor, doc, Date.now()) ?? c)
        : c,
    );
    write({ ...table, cells });
    select([]);
  }
  const exportFile = () =>
    download(
      review.name + ".xlsx",
      new Blob([xlsx(exportRows(table, doc))], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      }),
    );
  // Focus goes back to the column header the menu came from.
  const closeMenu = () => {
    menu?.header.focus();
    setMenu(undefined);
  };
  const openAgent = () => {
    openCell(undefined);
    ask(true);
  };

  if (phone)
    return (
      <PhoneReview
        title={matter?.kind === "case" ? matter.name : review.name}
        table={table}
        get={doc}
        person={person}
      />
    );

  const work = "/cases/" + review.matter + "/work";
  const total = table.documentIds.length * table.columns.length;
  const finished = table.finishedAt ?? table.startedAt ?? review.at;
  const eta = done.length
    ? Math.ceil(((total - done.length) * elapsed) / done.length / 60_000)
    : 0;
  const reading = table.cells.find((c) => c.run.state === "running");
  const complete = table.documentIds.filter((d) =>
    table.cells.every((c) => c.docId !== d || c.run.state !== "running"),
  ).length;
  const column = menu && columnOf(table, menu.column);
  const chosen = verdicts.filter(([v]) => v === filter).length > 0;

  return (
    <div
      className="tr-screen"
      ref={root}
      data-panel={agent ? "agent" : open ? "evidence" : undefined}
    >
      <Header
        title={review.name}
        crumbs={[
          [matter?.name ?? "Expedientes", work],
          ["Revisiones", work + "?"],
          [review.name],
        ]}
      >
        {compact ? (
          <Menu
            label="Acciones de la revisión"
            align="end"
            trigger={(props) => (
              <button
                type="button"
                {...props}
                className="ui-icon-btn"
                aria-label="Acciones de la revisión"
              >
                <Ellipsis aria-hidden="true" />
              </button>
            )}
          >
            <MenuItem icon={MessageCircle} onClick={openAgent}>
              Preguntar al agente sobre esta tabla
            </MenuItem>
            {allowed && (
              <MenuItem icon={Download} onClick={exportFile}>
                Exportar XLSX con citas
              </MenuItem>
            )}
          </Menu>
        ) : (
          <>
            <Button icon={MessageCircle} onClick={openAgent}>
              Preguntar al agente sobre esta tabla
            </Button>
            {/* The server repeats this: nothing leaves through a reader. */}
            {allowed && (
              <Button variant="primary" icon={Download} onClick={exportFile}>
                Exportar XLSX con citas
              </Button>
            )}
          </>
        )}
      </Header>
      <div className="tr-counters">
        {tiles.map(([key, status]) => (
          <CounterTile
            key={key}
            count={totals[key]}
            status={status}
            pressed={filter === key}
            onClick={() => setFilter(filter === key ? "" : key)}
          />
        ))}
        <div className="tr-summary">
          {compact ? (
            <b>
              {table.documentIds.length} doc. · {table.columns.length} col.
            </b>
          ) : (
            <>
              <b>
                {count(table.documentIds.length, "documento", "documentos")} ·{" "}
                {count(table.columns.length, "columna", "columnas")} · {total}{" "}
                celdas
              </b>
              <span>
                {table.playbook
                  ? `Playbook: ${table.playbook.name}` +
                    (table.playbook.party
                      ? ` · Parte representada: ${table.playbook.party}`
                      : "")
                  : "Columnas propias"}
                {table.law && ` · Ley aplicable: ${table.law}`}
              </span>
              <span>
                {running
                  ? `Iniciada ${stampText(table.startedAt!)} · quedan unos ${eta} min`
                  : `${table.state === "stopped" ? "Detenida" : "Terminada"} ${stampText(finished)} · ${person(table.by ?? me)}`}
                {table.currency && ` · Montos en ${table.currency}`}
              </span>
            </>
          )}
        </div>
      </div>
      {running ? (
        <div className="tr-toolbar tr-progress">
          <LoaderCircle className="ui-spin" aria-hidden="true" />
          <b>
            {done.length} de {total} celdas
          </b>
          <span>· Leyendo {reading && doc(reading.docId)?.name}</span>
          <ProgressBar
            label="Avance de la revisión"
            value={Math.round((100 * done.length) / total)}
          />
          <small>
            {Math.floor(elapsed / 60_000)} min {Math.floor(elapsed / 1000) % 60}{" "}
            s
          </small>
          <span className="tr-space" />
          <small>Las filas terminadas ya se pueden verificar</small>
          {!readOnly && (
            <Button icon={Square} onClick={() => void stopReview(review.id)}>
              Detener
            </Button>
          )}
        </div>
      ) : (
        <div className="tr-toolbar">
          {failedColumn ? (
            <p role="alert" className="tr-alert">
              <b>
                {failedColumn.name}: falló en{" "}
                {failed.filter((c) => c.columnId === failedColumn.id).length} de{" "}
                {table.documentIds.length} documentos (
                {failed[0]!.run.state === "failed" && failed[0]!.run.reason})
              </b>
              {!readOnly && (
                <Button variant="link" onClick={() => rerun(failed)}>
                  Reintentar {failed.length}
                </Button>
              )}
            </p>
          ) : hidden && !cited ? (
            <p>
              {table.columns.length - shown.length} columnas ocultas
              <Button variant="link" onClick={() => hide("")}>
                Mostrar todas
              </Button>
            </p>
          ) : cited ? (
            <p>
              {table.columns.length - shown.length} columnas ocultas ·{" "}
              {Object.keys(cited).length} celdas citadas por el agente
              resaltadas
              <Button variant="link" onClick={() => ask(false)}>
                Mostrar todas
              </Button>
            </p>
          ) : filter ? (
            <p>
              {lighted.length} celdas{" "}
              {only
                ? `«${only[1]}» en ${columnOf(table, only[0])?.name}`
                : lit[filter]}{" "}
              resaltadas
              <Button variant="link" onClick={() => setFilter("")}>
                Quitar filtro
              </Button>
            </p>
          ) : bilingual >= 0 ? (
            <p>
              1 documento en dos idiomas: revisa qué versión prevalece
              <Button
                variant="link"
                onClick={() =>
                  focusCell(rows.indexOf(table.documentIds[bilingual]!), 0)
                }
              >
                Ver fila {bilingual + 1}
              </Button>
            </p>
          ) : stale.length && !readOnly ? (
            <p>
              {stale.length} celdas desactualizadas
              <Button variant="link" onClick={() => rerun(stale)}>
                Volver a ejecutar
              </Button>
            </p>
          ) : null}
          <button
            type="button"
            className="ui-chip tr-chip-toggle"
            aria-pressed={filter === "not_found"}
            onClick={() => setFilter(filter === "not_found" ? "" : "not_found")}
          >
            No encontrado · {totals.not_found}
            {filter === "not_found" ? (
              <Check aria-hidden="true" />
            ) : (
              <ChevronDown aria-hidden="true" />
            )}
          </button>
          <Menu
            label="Filtrar por veredicto"
            trigger={(props, isOpen) => (
              <button
                type="button"
                {...props}
                className="ui-chip tr-chip-toggle"
                aria-pressed={chosen || isOpen}
              >
                Con desviación · {totals.deviation}
                {chosen || isOpen ? (
                  <Check aria-hidden="true" />
                ) : (
                  <ChevronDown aria-hidden="true" />
                )}
              </button>
            )}
          >
            {verdicts.map(([value, label]) => (
              <MenuItem
                key={value}
                selection="checkbox"
                checked={filter === value}
                shortcut={String(highlight(table, value).length)}
                onClick={() => setFilter(filter === value ? "" : value)}
              >
                {label}
              </MenuItem>
            ))}
          </Menu>
          <span className="tr-space" />
          {table.groups && (
            <button
              type="button"
              className="ui-chip tr-action"
              aria-pressed={grouped}
              onClick={() => group(!grouped)}
            >
              <Rows3 aria-hidden="true" />
              {compact
                ? table.groupBy![0]!.toUpperCase() + table.groupBy!.slice(1)
                : "Agrupar: " + table.groupBy}
            </button>
          )}
          {!readOnly && (
            <>
              <button
                type="button"
                className="ui-chip tr-action"
                onClick={() => show("documents")}
              >
                <FilePlus2 aria-hidden="true" />
                {compact ? "Documentos" : "Añadir documentos"}
              </button>
              <button
                type="button"
                className="ui-chip tr-action"
                onClick={() => show("column")}
              >
                <Plus aria-hidden="true" />
                {compact ? "Columna" : "Añadir columna"}
              </button>
            </>
          )}
        </div>
      )}
      <div className="tr-scroll">
        <ReviewGrid
          table={view}
          get={doc}
          grouped={grouped}
          focus={focus}
          expanded={expanded}
          selected={selected}
          closed={closed}
          open={open}
          cited={cited}
          lit={filter ? lighted.map(cellKey) : undefined}
          menu={menu?.column}
          order={order}
          onKeyDown={keys}
          onCell={reveal}
          onExpand={(key) =>
            expand(
              expanded.includes(key)
                ? expanded.filter((k) => k !== key)
                : [...expanded, key],
            )
          }
          onSelect={toggle}
          onGroup={(g) =>
            close(
              closed.includes(g)
                ? closed.filter((x) => x !== g)
                : [...closed, g],
            )
          }
          onColumn={(column, header) => {
            const box = header.parentElement!.getBoundingClientRect();
            setMenu({ column, x: box.left, header });
          }}
          onRetry={
            readOnly
              ? undefined
              : (docId, columnId) => rerun([{ docId, columnId }])
          }
        />
      </div>
      {selected.length ? (
        <div className="tr-bulk" role="toolbar" aria-label="Filas elegidas">
          <button
            type="button"
            className="tr-mixed"
            aria-label="Quitar selección de filas"
            onClick={() => select([])}
          >
            <Minus aria-hidden="true" />
          </button>
          <b role="status">
            {count(selected.length, "fila seleccionada", "filas seleccionadas")}{" "}
            · {count(preview.unverified, "celda", "celdas")} sin verificar
          </b>
          {!!preview.excluded.length && (
            <span>{excludedText}: abre su fuente</span>
          )}
          <span className="tr-space" />
          <Button variant="ghost" onClick={() => select([])}>
            Quitar selección
          </Button>
          {!readOnly && (
            <>
              <Button onClick={markSelection}>Marcar por revisar</Button>
              <Button
                variant="primary"
                disabled={!preview.eligible.length}
                onClick={() => show("verify")}
              >
                Verificar {count(preview.eligible.length, "celda", "celdas")}
              </Button>
            </>
          )}
        </div>
      ) : (
        <footer className="tr-foot">
          <span>
            {running
              ? `${complete} de ${table.documentIds.length} documentos completos · Si detienes, se conservan las ${done.length} celdas ya respondidas`
              : compact
                ? `${rows.length} de ${table.documentIds.length} · desplaza → 3 columnas más`
                : `${rows.length} de ${table.documentIds.length} documentos` +
                  (table.note ? " · " + table.note : "")}
          </span>
          <span>
            ↑↓←→ mover · Enter abrir evidencia · V verificar · F marcar por
            revisar
          </span>
        </footer>
      )}
      {cell && (
        <EvidencePanel
          key={open}
          table={table}
          cell={cell}
          doc={doc(cell.docId)}
          position={flat.indexOf(open!) + 1}
          total={total}
          person={person}
          readOnly={readOnly}
          blocked={
            cellGate(table, cell, doc, "note") === "no_source"
              ? "Sin fuente: no se puede verificar."
              : undefined
          }
          onStep={(by) => {
            const next = flat[flat.indexOf(open!) + by];
            if (next) reveal(...(next.split(":") as [string, string]));
          }}
          onClose={() => {
            openCell(undefined);
            focusCell(...focus);
          }}
          onState={(state) => mark(cell.docId, cell.columnId, state)}
          onAnswer={(text) => {
            const next = editAnswer(table, cell, text, me, now(), !readOnly);
            if (next) write(next);
          }}
          onRetry={() => rerun([cell])}
          onOpen={() => go("/read/" + cell.docId)}
          onCopy={copy}
        />
      )}
      {agent && (
        <AgentPanel
          table={table}
          matter={matter?.name}
          onClose={() => ask(false)}
          onCell={(docId, columnId) => {
            const row = rows.indexOf(docId);
            const at = shown.findIndex((c) => c.id === columnId);
            if (row >= 0) focusCell(row, at + 1);
          }}
          onExpand={() => askAbout(review.matter, table.documentIds)}
          onSend={(text) => {
            sessionStorage.setItem("draft:table", text);
            askAbout(review.matter, table.documentIds);
          }}
        />
      )}
      {column && (
        <>
          <button
            type="button"
            className="tr-catch"
            aria-label="Cerrar menú de columna"
            onClick={closeMenu}
          />
          <div
            className="tr-column"
            style={{ "--x": menu.x + "px" } as React.CSSProperties}
            onKeyDown={(e) => {
              if (e.key !== "Escape") return;
              e.preventDefault();
              e.stopPropagation();
              closeMenu();
            }}
          >
            <div
              className="ui-menu"
              role="menu"
              aria-label={column.name}
              onKeyDown={moveInMenu}
              key={menu.filtering ? "filter" : "actions"}
            >
              {menu.filtering ? (
                columnValues(table, column.id).map(([text, n], i) => {
                  const value = columnFilter(column.id, text);
                  return (
                    <MenuItem
                      key={text}
                      autoFocus={!i}
                      selection="checkbox"
                      checked={filter === value}
                      shortcut={String(n)}
                      onClick={() => {
                        setFilter(filter === value ? "" : value);
                        closeMenu();
                      }}
                    >
                      {text}
                    </MenuItem>
                  );
                })
              ) : (
                <>
                  <MenuItem
                    autoFocus
                    icon={Pencil}
                    disabled={readOnly}
                    data-state={menu.editing ? "hover" : undefined}
                    onClick={() => setMenu({ ...menu, editing: true })}
                  >
                    Editar instrucción
                  </MenuItem>
                  <MenuItem
                    icon={ListFilter}
                    disabled={readOnly}
                    onClick={() => setMenu({ ...menu, editing: true })}
                  >
                    Tipo:{" "}
                    {column.type === "text"
                      ? "Texto"
                      : typeNames.find(([v]) => v === column.type)![1]}
                  </MenuItem>
                  <MenuItem
                    icon={RefreshCw}
                    disabled={readOnly}
                    onClick={() => {
                      closeMenu();
                      rerun(
                        table.cells.filter((c) => c.columnId === column.id),
                      );
                    }}
                  >
                    Volver a ejecutar columna
                  </MenuItem>
                  <MenuItem
                    icon={ArrowDownAZ}
                    onClick={() => {
                      sortBy(sort === column.id ? undefined : column.id);
                      closeMenu();
                    }}
                  >
                    Ordenar A → Z
                  </MenuItem>
                  <MenuItem
                    icon={ListFilter}
                    onClick={() => setMenu({ ...menu, filtering: true })}
                  >
                    Filtrar
                  </MenuItem>
                  <MenuItem
                    icon={EyeOff}
                    onClick={() => {
                      closeMenu();
                      hide(
                        [...hidden.split("|").filter(Boolean), column.id].join(
                          "|",
                        ),
                      );
                    }}
                  >
                    Ocultar columna
                  </MenuItem>
                </>
              )}
            </div>
            {menu.editing && (
              <ColumnEditor
                column={column}
                affected={
                  table.cells.filter(
                    (c) =>
                      c.columnId === column.id && c.run.state !== "not_run",
                  ).length
                }
                onCancel={closeMenu}
                onSave={(patch, run) => {
                  closeMenu();
                  const next = withInstruction(
                    table,
                    column.id,
                    patch,
                    Date.now(),
                  );
                  write(next, "Columna actualizada");
                  if (run)
                    rerun(next.cells.filter((c) => c.columnId === column.id));
                }}
              />
            )}
          </div>
        </>
      )}
      {dialog === "verify" && (
        <Modal
          title={
            "Verificar " + count(preview.eligible.length, "celda", "celdas")
          }
          exit={() => show(undefined)}
        >
          <div className="tr-confirm">
            <p>
              Vas a marcar {count(preview.eligible.length, "celda", "celdas")}{" "}
              como Verificada en{" "}
              {count(preview.documents, "documento", "documentos")}. Cada una
              quedará registrada con tu nombre: {person(me)} ·{" "}
              {date(dayOf(now()))}.
            </p>
            <p>
              Son las que pasaron todas las comprobaciones automáticas.
              Verificar es tu afirmación de que revisaste lo que dicen.
            </p>
            {!!preview.excluded.length && (
              <p>
                {excludedText}: abre su fuente ({excluded.join(" y ")}).
              </p>
            )}
          </div>
          <div className="ui-dialog-foot">
            <Button variant="ghost" onClick={() => show(undefined)}>
              Cancelar
            </Button>
            <Button variant="primary" onClick={verifySelection}>
              Verificar {count(preview.eligible.length, "celda", "celdas")}
            </Button>
          </div>
        </Modal>
      )}
      {dialog === "documents" && (
        <DocumentPicker
          docs={list("doc").filter(
            (d) =>
              d.matter === review.matter && !table.documentIds.includes(d.id),
          )}
          onClose={() => show(undefined)}
          onAdd={(ids) => {
            show(undefined);
            const cells = ids.flatMap((docId) =>
              table.columns.map((c) => ({
                docId,
                columnId: c.id,
                revision: c.revision,
                run: { state: "not_run" } as const,
                human: { state: "unverified" } as const,
                history: [],
              })),
            );
            write({
              ...table,
              documentIds: [...table.documentIds, ...ids],
              cells: [...table.cells, ...cells],
              groups:
                table.groups &&
                Object.fromEntries([
                  ...Object.entries(table.groups),
                  ...ids.map((id) => [id, "Sin grupo"]),
                ]),
            });
            rerun(cells);
          }}
        />
      )}
      {dialog === "column" && (
        <Modal title="Nueva columna" exit={() => show(undefined)}>
          <ColumnEditor
            affected={0}
            onCancel={() => show(undefined)}
            onSave={(patch, run) => {
              show(undefined);
              const id = crypto.randomUUID();
              const added = {
                id,
                name: patch.name!,
                instruction: patch.instruction!,
                type: patch.type!,
                revision: 1,
              };
              const cells = table.documentIds.map((docId) => ({
                docId,
                columnId: id,
                revision: 1,
                run: { state: "not_run" } as const,
                human: { state: "unverified" } as const,
                history: [],
              }));
              write({
                ...table,
                columns: [...table.columns, added],
                cells: [...table.cells, ...cells],
              });
              if (run) rerun(cells);
            }}
          />
        </Modal>
      )}
    </div>
  );
}
