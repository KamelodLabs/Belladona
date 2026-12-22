import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import {
  ArrowLeft,
  ArrowRight,
  Download,
  Expand,
  RefreshCw,
  X,
} from "lucide-react";
import type { ReviewFlag } from "../../contracts";
import { DocumentReader } from "./reader";
import { useView } from "./view";
import { askText, isCurrent, save, toast, update, useApp } from "./store";
import { evaluate, fold, row, type Item } from "./model";
import { A, Btn, Field, Find, Modal, Multi } from "./ui";
import { csv } from "./files";
import { Chat } from "./assistant";
import {
  cellKey,
  csvRows,
  flagLabel,
  flagOfRisk,
  idle,
  matchesFlag,
  pushHistory,
  readHistory,
  reduce,
  type CellView,
} from "./review-cells";
import {
  columnTitle,
  formats,
  guidePositions,
  moveColumn,
  presets,
  removeColumn,
  replaceColumn,
} from "./review-columns";
import { analyze, runReview } from "./review-engine";

function Flag({ flag }: { flag: ReviewFlag }) {
  return (
    <span className="flag" data-flag={flag}>
      {flagLabel[flag]}
    </span>
  );
}

const groupKey = (f: Item) => f.parent || f.id;
// A folder review shows one row per parent, with the text of its files joined.
function group(
  files: Item[],
  parentName: (id?: string) => string | undefined,
): Item[] {
  return files
    .filter((f, i) => files.findIndex((v) => groupKey(v) === groupKey(f)) === i)
    .map((f) =>
      f.parent
        ? ({
            ...f,
            name: parentName(f.parent) || f.name,
            text: files
              .filter((t) => t.parent === f.parent)
              .map((t) => t.text)
              .join("\n"),
          } as Item)
        : f,
    );
}

export function Matrix({ d }: { d: Item }) {
  const { get, list, p } = useApp();
  const readOnly = p.role === "Lector";
  const [column, editColumn] = useState<number>();
  const [selected, pick] = useState("");
  const [q, set] = useView<string>("q", "");
  const [flag, filterFlag] = useView<string>("flag", "todas");
  const [chat, show] = useState(false);
  const [adding, add] = useState(false);
  const [run, setRun] = useState(idle);
  const [at, move] = useState<[number, number]>([0, 0]);
  const stop = useRef<AbortController | undefined>(undefined);
  const undo = useRef<Partial<Item> | undefined>(undefined);
  const grid = useRef<HTMLTableSectionElement>(null);
  const panel = useRef<HTMLElement>(null);
  const byKeyboard = useRef(false);
  const columns = d.columns || [],
    ids = d.ids || [];
  const files: Item[] =
    d.copies || list("doc").filter((x) => ids.includes(x.id));
  const docs =
    d.type === "Carpeta" ? group(files, (id) => get(id)?.name) : files;
  const key = (doc: Item, i: number) => cellKey(doc.id, i);
  const running = run.running;

  function cell(doc: Item, i: number): CellView {
    const live = run.cells[key(doc, i)];
    if (live) return live;
    if (!d.copies) return { status: "pending" };
    const result = analyze(doc, columns[i]);
    if (!result.ok) return { status: "error", message: result.message };
    const fixed = d.cells?.[key(doc, i)];
    return {
      status: "done",
      ...result,
      ...(fixed !== undefined && {
        answer: fixed,
        flag: flagOfRisk(evaluate(columns[i], fixed)),
      }),
    };
  }
  const active = docs.find((doc) => doc.id === selected.split(":")[0]),
    idx = Number(selected.split(":")[1]);
  const visible = docs.filter(
    (doc) =>
      (!q ||
        fold(
          [
            doc.name,
            doc.text,
            ...columns.map(
              (_, i) =>
                (cell(doc, i).answer ?? "") +
                " " +
                (d.cells?.[key(doc, i) + "-note"] || ""),
            ),
          ].join(" "),
        ).includes(fold(q.trim()))) &&
      matchesFlag(
        flag,
        columns.flatMap((_, i) => cell(doc, i).flag ?? []),
      ),
  );
  const done = Object.values(run.cells).filter(
    (c) => c.status === "done" || c.status === "error",
  ).length;

  useEffect(() => () => stop.current?.abort(), []);
  useEffect(() => {
    if (selected && byKeyboard.current) panel.current?.focus();
    byKeyboard.current = false;
  }, [selected]);

  function cancel() {
    stop.current?.abort();
    stop.current = undefined;
    if (undo.current) update(d.id, undo.current, "", true);
    setRun(idle);
    toast("Se canceló el análisis. Se conservan las correcciones.");
  }
  /** Runs some cells; `refresh` lists the rows that take the current document. */
  async function launch(
    targets: [Item, number][],
    { full = false, refresh = [] as string[], ask = "" } = {},
  ) {
    if (running) return;
    const keys = targets.map(([doc, i]) => key(doc, i));
    const dirty = full
      ? d.checked?.length || Object.keys(d.cells || {}).length
      : keys.some((k) => d.cells?.[k] !== undefined || d.checked?.includes(k));
    if (dirty && !(await askText(ask, "", true))) return;
    if (!isCurrent(d))
      return toast("La revisión cambió. Vuelve a revisar antes de ejecutar.");
    pick("");
    const fresh = list("doc").filter((x) => ids.includes(x.id));
    const latest =
      d.type === "Carpeta" ? group(fresh, (id) => get(id)?.name) : fresh;
    // The run captures the documents up front, so a reload mid-run keeps a
    // complete review; cancelling restores what was there before.
    undo.current = { copies: d.copies, checked: d.checked, cells: d.cells };
    update(
      d.id,
      full
        ? { copies: fresh, checked: [], cells: {} }
        : {
            copies: d.copies?.map((c) =>
              refresh.includes(groupKey(c))
                ? (fresh.find((x) => x.id === c.id) ?? c)
                : c,
            ),
            checked: d.checked?.filter((k) => !keys.includes(k)),
            cells: Object.fromEntries(
              Object.entries(d.cells || {}).filter(([k]) => !keys.includes(k)),
            ),
          },
      "",
      true,
    );
    const control = new AbortController();
    stop.current = control;
    const plan = targets.map(([doc, i]) => ({
      doc: refresh.includes(groupKey(doc))
        ? (latest.find((x) => x.id === doc.id) ?? doc)
        : doc,
      column: i,
      rule: columns[i],
    }));
    for await (const event of runReview(
      { runId: crypto.randomUUID(), cells: plan },
      control.signal,
    )) {
      if (stop.current !== control) return;
      setRun((s) => reduce(s, event));
    }
    stop.current = undefined;
    if (control.signal.aborted) return;
    setRun(idle);
    toast(
      full ? "Revisión de coincidencias completada" : "Celdas actualizadas",
    );
  }
  const everyColumn = (doc: Item) =>
    columns.map((_, i): [Item, number] => [doc, i]);
  const rerunRow = (doc: Item) =>
    launch(everyColumn(doc), {
      refresh: [groupKey(doc)],
      ask: "¿Sustituir las correcciones y verificaciones de esta fila?",
    });
  const rerunColumn = (i: number) =>
    launch(
      docs.map((doc): [Item, number] => [doc, i]),
      { ask: "¿Sustituir las correcciones y verificaciones de esta columna?" },
    );
  const rerunCell = (doc: Item, i: number, refresh = false) =>
    launch([[doc, i]], {
      refresh: refresh ? [groupKey(doc)] : [],
      ask: "¿Sustituir el resultado y retirar la verificación de esta celda?",
    });

  function gridKeys(e: KeyboardEvent) {
    const td = e.target as HTMLElement;
    if (td.getAttribute("role") !== "gridcell") return;
    const r = Number(td.dataset.row),
      c = Number(td.dataset.col);
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      byKeyboard.current = true;
      td.querySelector<HTMLElement>(".open,.retry")?.click();
      return;
    }
    if (e.key === "Escape") return pick("");
    const next: Record<string, [number, number]> = {
      ArrowRight: [r, c + 1],
      ArrowLeft: [r, c - 1],
      ArrowDown: [r + 1, c],
      ArrowUp: [r - 1, c],
      Home: [r, 0],
      End: [r, columns.length - 1],
    };
    const to = next[e.key];
    if (!to) return;
    e.preventDefault();
    grid.current
      ?.querySelector<HTMLElement>(`[data-row="${to[0]}"][data-col="${to[1]}"]`)
      ?.focus();
  }
  function closePanel() {
    const cellKeyOpen = selected;
    pick("");
    requestAnimationFrame(() =>
      grid.current
        ?.querySelector<HTMLElement>(`[data-key="${cellKeyOpen}"]`)
        ?.focus(),
    );
  }

  return (
    <section className="stack">
      <div className="reviewBar">
        <div className="flex">
          <Find value={q} set={set} />
          <select
            aria-label="Estado"
            value={flag}
            onChange={(e) => filterFlag(e.target.value)}
          >
            <option value="todas">Todos los estados</option>
            {(Object.keys(flagLabel) as ReviewFlag[]).map((f) => (
              <option key={f} value={f}>
                {flagLabel[f]}
              </option>
            ))}
          </select>
          {(flag !== "todas" || q) && (
            <Btn
              onClick={() => {
                filterFlag("todas");
                set("");
              }}
            >
              Limpiar filtros
            </Btn>
          )}
          <Btn aria-expanded={adding} onClick={() => add(!adding)}>
            Documentos · {ids.length}
          </Btn>
          <Btn disabled={readOnly} onClick={() => editColumn(columns.length)}>
            + Columna
          </Btn>
        </div>
        <div className="flex">
          <Btn
            label="Exportar CSV"
            onClick={() =>
              csv(
                d.name,
                csvRows(columns, visible, (doc, i) => {
                  const c = cell(doc, i);
                  return {
                    answer: c.answer ?? "Pendiente",
                    flag: c.flag ?? "grey",
                  };
                }),
              )
            }
          >
            <Download />
          </Btn>
          <Btn
            onClick={() =>
              save(
                row("tool", d.name, {
                  tag: "Tabular",
                  text: columns.join("\n"),
                }),
                "Plantilla guardada",
              )
            }
          >
            Guardar plantilla
          </Btn>
          <Btn onClick={() => show(!chat)}>Chat</Btn>
          <Btn
            className="primary"
            disabled={readOnly || (!running && !ids.length)}
            onClick={
              running
                ? cancel
                : () =>
                    launch(docs.flatMap(everyColumn), {
                      full: true,
                      refresh: docs.map(groupKey),
                      ask: "¿Sustituir las correcciones, comentarios y verificaciones de esta revisión?",
                    })
            }
          >
            {running ? "Cancelar análisis" : "Ejecutar"}
          </Btn>
        </div>
      </div>
      {column !== undefined && (
        <ColumnDialog
          d={d}
          column={column}
          setColumn={editColumn}
          exit={() => editColumn(undefined)}
        />
      )}
      {adding && (
        <Multi
          items={list("doc").filter((x) => !d.matter || x.matter === d.matter)}
          selected={ids}
          set={(v) => {
            pick("");
            const retained = (k: string) => v.includes(k.split(":")[0]);
            const copies =
              d.copies &&
              v.flatMap((id) => {
                const doc = d.copies?.find((c) => c.id === id) || get(id);
                return doc?.kind === "doc" ? [doc] : [];
              });
            update(d.id, {
              ids: v,
              copies,
              cells: Object.fromEntries(
                Object.entries(d.cells || {}).filter(([k]) => retained(k)),
              ),
              checked: d.checked?.filter(retained),
            });
          }}
        />
      )}
      <small aria-live="polite">
        {running
          ? "Analizando · " +
            done +
            " de " +
            Object.keys(run.cells).length +
            " celdas"
          : "Coincidencias en el documento · " +
            d.access +
            " · " +
            (d.checked?.length || 0) +
            " celdas revisadas. Ejecutar de nuevo sustituye correcciones y toma las versiones actuales."}
      </small>
      {!visible.length && (
        <p role="status">
          {ids.length
            ? "Sin coincidencias"
            : "Añade documentos para comenzar la revisión."}
        </p>
      )}
      <div className="reviewWork" data-open={!!active || chat}>
        <div className="reviewScroll">
          <table
            className="reviewGrid"
            role="grid"
            aria-label={"Revisión " + d.name}
            aria-rowcount={visible.length + 1}
            aria-colcount={columns.length + 1}
            aria-busy={running}
          >
            <thead>
              <tr>
                <th scope="col">Documento</th>
                {columns.map((c, i) => (
                  <th key={i} scope="col">
                    <div className="reviewHead">
                      <Btn
                        disabled={readOnly}
                        label={"Editar columna " + columnTitle(c)}
                        onClick={() => editColumn(i)}
                      >
                        {columnTitle(c)}
                      </Btn>
                      <Btn
                        label={"Volver a ejecutar la columna " + columnTitle(c)}
                        disabled={readOnly || running || !d.copies}
                        onClick={() => rerunColumn(i)}
                      >
                        <RefreshCw />
                      </Btn>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody ref={grid} onKeyDown={gridKeys}>
              {visible.map((doc, r) => (
                <tr key={doc.id}>
                  <th scope="row">
                    <div className="reviewHead">
                      <A to={"/studio/" + doc.id}>{doc.name}</A>
                      <Btn
                        label={"Volver a ejecutar la fila " + doc.name}
                        disabled={readOnly || running || !d.copies}
                        onClick={() => rerunRow(doc)}
                      >
                        <RefreshCw />
                      </Btn>
                    </div>
                  </th>
                  {columns.map((_, c) => {
                    const k = key(doc, c),
                      view = cell(doc, c);
                    const roving =
                      r === Math.min(at[0], visible.length - 1) &&
                      c === Math.min(at[1], columns.length - 1);
                    return (
                      <td
                        key={c}
                        role="gridcell"
                        tabIndex={roving ? 0 : -1}
                        data-row={r}
                        data-col={c}
                        data-key={k}
                        aria-selected={k === selected}
                        onFocus={(e) => {
                          if (e.target === e.currentTarget) move([r, c]);
                        }}
                      >
                        <CellFace
                          view={view}
                          verified={!!d.checked?.includes(k)}
                          pressed={k === selected}
                          open={() => {
                            show(false);
                            pick(k);
                            move([r, c]);
                          }}
                          retry={() => rerunCell(doc, c, true)}
                          disabled={readOnly || running}
                        />
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {chat ? (
          <div className="side">
            <Chat
              initial={d.matter}
              chat={{
                id: d.id + "-chat",
                kind: "chat",
                name: d.name,
                at: d.at,
                matter: d.matter,
                parent: d.parent,
                ids: d.ids,
              }}
              onQuote={(v) => toast(v)}
            />
          </div>
        ) : (
          active && (
            <CellPanel
              d={d}
              doc={active}
              index={idx}
              selected={selected}
              cell={cell(active, idx)}
              panel={panel}
              readOnly={readOnly}
              close={closePanel}
              rerun={() => rerunCell(active, idx)}
              next={() => {
                const keys = visible.flatMap((doc) =>
                  columns.map((_, i) => key(doc, i)),
                );
                const from = keys.indexOf(selected);
                pick(
                  [...keys.slice(from + 1), ...keys.slice(0, from)].find(
                    (k) => !d.checked?.includes(k),
                  ) || "",
                );
              }}
              hasNext={visible.some((doc) =>
                columns.some(
                  (_, i) =>
                    key(doc, i) !== selected &&
                    !d.checked?.includes(key(doc, i)),
                ),
              )}
            />
          )
        )}
      </div>
    </section>
  );
}

function CellFace({
  view,
  verified,
  pressed,
  open,
  retry,
  disabled,
}: {
  view: CellView;
  verified: boolean;
  pressed: boolean;
  open: () => void;
  retry: () => void;
  disabled: boolean;
}) {
  if (view.status === "generating")
    return (
      <div
        className="cell reviewCell"
        data-status="generating"
        aria-busy="true"
      >
        <span className="skeleton" />
        <span className="skeleton" />
        <span className="skeleton short" />
        <span className="visually-hidden">Analizando…</span>
      </div>
    );
  if (view.status === "pending")
    return (
      <div className="cell reviewCell" data-status="pending">
        <span className="cellAnswer">Pendiente</span>
        <Flag flag="grey" />
      </div>
    );
  if (view.status === "error")
    return (
      <div className="cell reviewCell" data-status="error">
        <span className="cellAnswer">{view.message}</span>
        <Btn
          className="retry"
          tabIndex={-1}
          disabled={disabled}
          onClick={retry}
        >
          <RefreshCw />
          Reintentar
        </Btn>
      </div>
    );
  return (
    <button
      type="button"
      className="cell reviewCell open"
      data-status="done"
      tabIndex={-1}
      aria-pressed={pressed}
      onClick={open}
    >
      <span className="cellAnswer">{view.answer}</span>
      <span className="cellMeta">
        <Flag flag={view.flag ?? "grey"} />
        {verified && <small>✓ Verificado</small>}
      </span>
    </button>
  );
}

function Verdict({ rule, cell }: { rule: string; cell: CellView }) {
  const guide = guidePositions(rule);
  if (!guide) return null;
  const flag = cell.flag ?? "grey";
  return (
    <section
      className="guideCompare"
      aria-label="Posición del despacho y contrato"
    >
      <article className="positionCard">
        <h4>Posición del despacho</h4>
        <dl>
          {guide.positions.map((x) => (
            <div key={x.label}>
              <dt>{x.label}</dt>
              <dd>{x.text}</dd>
            </div>
          ))}
        </dl>
      </article>
      <article className="positionCard" data-flag={flag}>
        <h4>Contrato</h4>
        <p>{cell.answer}</p>
        <Flag flag={flag} />
        <small>
          {
            {
              green: "Dentro de la posición preferida.",
              yellow: "Revisa si conviene negociar este punto.",
              red: "Supera el límite de escalamiento.",
              grey: "El contrato no menciona este punto.",
            }[flag]
          }
        </small>
      </article>
    </section>
  );
}

function CellPanel({
  d,
  doc,
  index,
  selected,
  cell,
  panel,
  readOnly,
  close,
  rerun,
  next,
  hasNext,
}: {
  d: Item;
  doc: Item;
  index: number;
  selected: string;
  cell: CellView;
  panel: React.RefObject<HTMLElement | null>;
  readOnly: boolean;
  close: () => void;
  rerun: () => void;
  next: () => void;
  hasNext: boolean;
}) {
  const { p } = useApp();
  const [reading, read] = useState(false);
  const rule = d.columns?.[index] || "";
  const verified = !!d.checked?.includes(selected);
  const history = readHistory(d.cells?.[selected + "-history"]);
  const note = useRef<HTMLInputElement>(null);
  const field = (label: string, body: ReactNode) => (
    <section className="panelField">
      <h4>{label}</h4>
      {body}
    </section>
  );
  return (
    <aside
      className="reviewPanel stack"
      ref={panel}
      tabIndex={-1}
      aria-label={"Detalle · " + columnTitle(rule)}
      onKeyDown={(e) => {
        if (
          e.key === "Escape" &&
          !e.defaultPrevented &&
          !(e.target as Element).closest("dialog")
        ) {
          e.stopPropagation();
          close();
        }
      }}
    >
      <div className="between">
        <b>{doc.name}</b>
        <Btn label="Cerrar" onClick={close}>
          <X />
        </Btn>
      </div>
      <h3>
        {columnTitle(rule)} <Flag flag={cell.flag ?? "grey"} />
      </h3>
      <Verdict rule={rule} cell={cell} />
      {field("Respuesta", <p className="pre">{cell.answer}</p>)}
      {field(
        "Razonamiento",
        <p>
          {cell.reasoning} Versión de{" "}
          {new Date(doc.at).toLocaleDateString("es-MX")}.
        </p>,
      )}
      {field("Cita", <blockquote>{cell.quote}</blockquote>)}
      <Btn label="Ver fuente completa" onClick={() => read(true)}>
        <Expand />
        Ver fuente completa
      </Btn>
      {reading && (
        <Modal title={doc.name} drawer exit={() => read(false)}>
          <DocumentReader
            doc={
              d.type === "Carpeta" ? { name: doc.name, text: doc.text } : doc
            }
            quote={cell.quote === "Sin evidencia" ? undefined : cell.quote}
            caption="La cita aparece resaltada"
          />
        </Modal>
      )}
      <div className="flex">
        <Btn
          disabled={readOnly}
          onClick={async () => {
            const v = await askText("Corregir resultado", cell.answer ?? "");
            if (v && v !== cell.answer && isCurrent(d))
              update(d.id, {
                checked: d.checked?.filter((k) => k !== selected),
                cells: {
                  ...d.cells,
                  [selected]: v,
                  [selected + "-history"]: pushHistory(
                    d.cells?.[selected + "-history"],
                    {
                      at: Date.now(),
                      by: p.name || "Tú",
                      before: cell.answer ?? "",
                      after: v,
                    },
                  ),
                },
              });
          }}
        >
          Corregir
        </Btn>
        <Btn disabled={readOnly} onClick={rerun}>
          Reprocesar
        </Btn>
      </div>
      {history.length > 0 && (
        <details className="panelField">
          <summary>Historial de correcciones · {history.length}</summary>
          <ol className="corrections">
            {history.map((h) => (
              <li key={h.at}>
                <small>
                  {h.by} · {new Date(h.at).toLocaleString("es-MX")}
                </small>
                <del>{h.before}</del>
                <ins>{h.after}</ins>
              </li>
            ))}
          </ol>
        </details>
      )}
      <label>
        Comentario
        <input
          key={selected}
          ref={note}
          readOnly={readOnly}
          name="comment"
          defaultValue={d.cells?.[selected + "-note"]}
          onBlur={(e) => {
            if (e.target.value !== (d.cells?.[selected + "-note"] || ""))
              update(d.id, {
                cells: { ...d.cells, [selected + "-note"]: e.target.value },
              });
          }}
        />
      </label>
      <Btn
        disabled={readOnly}
        className="primary"
        onClick={() =>
          update(
            d.id,
            {
              checked: verified
                ? d.checked?.filter((k) => k !== selected)
                : Array.from(new Set([...(d.checked || []), selected])),
              cells: {
                ...d.cells,
                [selected + "-note"]: note.current?.value ?? "",
              },
            },
            verified ? "Celda pendiente" : "Celda verificada",
          )
        }
      >
        {verified ? "Retirar verificación" : "Marcar verificada"}
      </Btn>
      {hasNext && <Btn onClick={next}>Siguiente pendiente</Btn>}
      <A to={"/studio/" + doc.id}>Proponer cambio en estudio</A>
    </aside>
  );
}

function ColumnDialog({
  d,
  column,
  setColumn,
  exit,
}: {
  d: Item;
  column: number;
  setColumn: (n: number) => void;
  exit: () => void;
}) {
  const columns = d.columns || [];
  const creating = column >= columns.length;
  const used = columns.map((c) => fold(columnTitle(c)));
  return (
    <Modal title="Criterio de revisión" exit={exit}>
      <div className="stack">
        {creating && (
          <section className="presets" aria-label="Preajustes">
            <small>Preajustes para contratos mexicanos</small>
            <div className="flex">
              {presets
                .filter((x) => !used.includes(fold(x.title)))
                .map((x) => (
                  <Btn
                    key={x.title}
                    className="pill"
                    onClick={() => {
                      update(
                        d.id,
                        { columns: [...columns, x.column] },
                        "Columna añadida",
                      );
                      exit();
                    }}
                  >
                    + {x.title}
                  </Btn>
                ))}
            </div>
          </section>
        )}
        <form
          key={column}
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const value = [f.get("title"), f.get("format"), f.get("prompt")]
              .filter(Boolean)
              .join(" · ");
            update(
              d.id,
              creating
                ? { columns: [...columns, value] }
                : replaceColumn(d, column, value),
              creating ? "Columna añadida" : "Criterio actualizado",
            );
            exit();
          }}
        >
          <Field
            title="Título o regla"
            name="title"
            value={columns[column]?.split(" · ")[0]}
            required
          />
          <Field
            title="Formato"
            name="format"
            options={formats}
            value={columns[column]?.split(" · ")[1]}
          />
          <Field
            title="Instrucciones"
            name="prompt"
            area
            value={columns[column]?.split(" · ")[2]}
          />
          <button className="primary">Guardar columna</button>
        </form>
        {!creating && (
          <div className="flex">
            <Btn
              disabled={column === 0}
              onClick={() => {
                update(
                  d.id,
                  moveColumn(d, column, column - 1),
                  "Columna movida",
                );
                setColumn(column - 1);
              }}
            >
              <ArrowLeft />
              Mover a la izquierda
            </Btn>
            <Btn
              disabled={column === columns.length - 1}
              onClick={() => {
                update(
                  d.id,
                  moveColumn(d, column, column + 1),
                  "Columna movida",
                );
                setColumn(column + 1);
              }}
            >
              Mover a la derecha
              <ArrowRight />
            </Btn>
            <Btn
              className="danger"
              onClick={async () => {
                exit();
                if (
                  await askText(
                    "¿Eliminar la columna «" +
                      columnTitle(columns[column]) +
                      "» con sus respuestas?",
                    "",
                    true,
                  )
                )
                  update(d.id, removeColumn(d, column), "Columna eliminada");
              }}
            >
              Eliminar columna
            </Btn>
          </div>
        )}
      </div>
    </Modal>
  );
}
