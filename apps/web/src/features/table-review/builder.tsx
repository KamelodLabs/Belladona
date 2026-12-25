"use client";

// New review: documents with text, columns from a playbook, a trial, create.
import { BookOpen, GripVertical, Plus, RefreshCw, X } from "lucide-react";
import { useState } from "react";
import type {
  AnswerType,
  Document,
  Review,
  ReviewColumn,
} from "../../contracts";
import {
  Button,
  Checkbox,
  IconButton,
  Menu,
  MenuItem,
  Modal,
  SearchField,
  SelectField,
  TextField,
} from "@/shared/ui";
import { fold, row } from "../overview/model";
import { go, save, toast, useApp } from "../overview/store";
import { Header } from "../overview/ui";
import { typeIcons } from "./grid";
import { typeNames } from "./columns";
import { canEdit } from "./model";
import { column, columnsOf, estimate, playbooks } from "./playbooks";
import { useFirm } from "../firm/use-firm";
import { useUsage } from "../usage";
import { runPort, type TrialCell } from "./port";
import { errorMessage } from "@/shared/use-load";
import { startReview } from "./actions";

// Read outside render.
const now = () => performance.now();
const listNames: Partial<Record<AnswerType, string>> = {
  text: "Texto",
  amount: "Monto MXN",
};
const typeName = (t: AnswerType) =>
  listNames[t] ?? typeNames.find(([v]) => v === t)![1];

export function NewReviewScreen() {
  const { list, get, p, query } = useApp();
  const matters = list("case");
  const asked = query.get("matter") ?? "";
  const [matterId, pickMatter] = useState(
    get(asked)?.kind === "case" ? asked : "",
  );
  const matter = get(matterId);
  const docs = list("doc").filter((d) => d.matter === matterId);
  const readable = docs.filter((d) => d.text?.trim());
  const preset = query.get("docs")?.split(",") ?? [];
  const [picked, pick] = useState<string[]>(preset);
  const [q, search] = useState("");
  const [all, showAll] = useState(false);

  // Published rules only: a draft changes no review until it is published.
  const published = useFirm()
    .data.playbooks.filter((b) => b.version > 0 && b.rules.length > 0)
    .map((b) => ({
      id: b.id,
      name: b.name,
      summary: "",
      columns: b.rules.map((r): [string, AnswerType, string] => [
        r.topic,
        "text",
        r.standard.text || r.topic,
      ]),
      extra: [],
    }));
  // The firm publishing a playbook replaces the built-in one of the same id.
  const library = [
    ...playbooks.filter((b) => !published.some((x) => x.id === b.id)),
    ...published,
  ];
  const initial = library.find((b) => b.id === query.get("playbook"));
  const [book, setBook] = useState(initial ?? playbooks[0]!);
  const [own, setOwn] = useState(!!query.get("own"));
  const [columns, setColumns] = useState<ReviewColumn[]>(
    own ? [] : columnsOf(initial ?? playbooks[0]!),
  );
  const [name, rename] = useState("");
  const [editing, edit] = useState<{ id: string; before?: ReviewColumn }>();
  const [dragged, drag] = useState<string>();
  const [trial, setTrial] = useState<{
    ids: string[];
    cells: TrialCell[];
    seconds: number;
  }>();
  const [trying, setTrying] = useState(false);
  const [confirming, confirm] = useState(false);

  const selected = readable.filter((d) => picked.includes(d.id));
  const cells = selected.length * columns.length;
  const usage = useUsage();
  const cost = estimate(cells, usage.input);
  const ready = !!matter && !!name.trim() && !!cells;
  const readOnly = !canEdit(p.role, p.external);

  const toggle = (ids: string[], on: boolean) =>
    pick(
      on
        ? [...new Set([...picked, ...ids])]
        : picked.filter((i) => !ids.includes(i)),
    );
  const patch = (id: string, change: Partial<ReviewColumn>) =>
    setColumns(columns.map((c) => (c.id === id ? { ...c, ...change } : c)));
  const moveTo = (id: string, index: number) => {
    const next = columns.filter((c) => c.id !== id);
    next.splice(
      Math.max(0, Math.min(next.length, index)),
      0,
      columns.find((c) => c.id === id)!,
    );
    setColumns(next);
  };
  const add = (c?: ReviewColumn) => {
    const added =
      c ?? column(["Columna propia", "text", ""], crypto.randomUUID());
    setColumns([...columns, added]);
    if (!c) edit({ id: added.id });
  };
  const choose = (next: (typeof library)[number]) => {
    setBook(next);
    setOwn(false);
    setColumns(columnsOf(next));
  };

  async function runTrial() {
    const began = now();
    const ids = selected.slice(0, 3).map((d) => d.id);
    setTrying(true);
    try {
      const cells = await runPort.trial(ids, columns);
      setTrial({ ids, cells, seconds: (now() - began) / 1000 });
    } catch (error) {
      toast(errorMessage(error));
    }
    setTrying(false);
  }
  const shownTypes = ["date", "amount", "number", "text"];
  const trialColumns = columns
    .filter((c) => shownTypes.includes(c.type))
    .filter((c) => c.name !== "Arrendador" && !c.name.startsWith("Pena"))
    .toSorted((a, b) => shownTypes.indexOf(a.type) - shownTypes.indexOf(b.type))
    .slice(0, 4);
  const sample = (d: Document, c: ReviewColumn) =>
    trial?.cells.find((x) => x.docId === d.id && x.columnId === c.id)?.run;

  function create() {
    // The server repeats every limit before it runs anything.
    // The server repeats this gate.
    if (!ready || readOnly) return;
    if ("fits" in cost && !cost.fits)
      return toast("No cabe en lo que queda del límite semanal.");
    const item = row("review", name.trim(), {
      matter: matterId,
      owner: p.name,
    }) as Review;
    const made = selected.flatMap((d) =>
      columns.map((c) => ({
        docId: d.id,
        columnId: c.id,
        revision: 1,
        run: { state: "not_run" as const },
        human: { state: "unverified" as const },
        history: [],
      })),
    );
    save(
      {
        ...item,
        table: {
          documentIds: selected.map((d) => d.id),
          columns,
          cells: made,
          citations: [],
          state: "draft",
          ...(!own && {
            playbook: {
              id: book.id,
              version: 1,
              name: book.name,
              ...("party" in book && book.party && { party: book.party }),
            },
          }),
        },
      },
      "Revisión creada",
    );
    go("/reviews/" + item.id);
    void startReview(item.id, made);
  }

  const hits = docs.filter((d) => fold(d.name).includes(fold(q.trim())));
  const chosen = hits.filter((d) => picked.includes(d.id));
  const rest = hits.filter((d) => !picked.includes(d.id));
  const visible =
    all || q ? hits : [...chosen.slice(0, 11), ...rest.slice(0, 2)];
  const allPicked = !!readable.length && selected.length === readable.length;
  const work = "/cases/" + matterId + "/work";

  return (
    <form
      className="tr-new"
      onSubmit={(e) => {
        e.preventDefault();
        if (ready) {
          if (cost.percent !== undefined && cost.percent >= usage.estimateFrom)
            confirm(true);
          else create();
        }
      }}
    >
      <Header
        title="Nueva revisión"
        crumbs={[
          [matter?.name ?? "Expedientes", matter ? work : "/cases"],
          ...(matter ? [["Revisiones", work + "?"] as [string, string]] : []),
          ["Nueva revisión"],
        ]}
      />
      <div className="tr-new-body">
        <aside className="tr-new-docs" aria-labelledby="tr-docs">
          <header>
            <h2 id="tr-docs">Documentos</h2>
            {matter ? (
              <p>
                {selected.length} de {docs.length} del expediente, con texto
                legible
              </p>
            ) : (
              <SelectField
                label="Expediente"
                value=""
                onChange={(e) => pickMatter(e.target.value)}
                options={[
                  ["", "Elige un expediente"],
                  ...matters.map((m): [string, string] => [m.id, m.name]),
                ]}
              />
            )}
            <SearchField
              label="Buscar en el expediente"
              value={q}
              set={search}
            />
          </header>
          <ul>
            <li className="tr-all">
              <Checkbox
                label={`Seleccionar todos los contratos (${readable.length})`}
                checked={allPicked}
                onChange={(e) =>
                  toggle(
                    readable.map((d) => d.id),
                    e.target.checked,
                  )
                }
              />
            </li>
            {visible.map((d) => (
              <li key={d.id} data-off={!picked.includes(d.id) || undefined}>
                <Checkbox
                  label={d.name}
                  disabled={!d.text?.trim()}
                  checked={picked.includes(d.id)}
                  onChange={(e) => toggle([d.id], e.target.checked)}
                />
                {!d.text?.trim() && <small>sin texto</small>}
              </li>
            ))}
          </ul>
          {!all && !q && hits.length > visible.length && (
            <button
              type="button"
              className="tr-more"
              onClick={() => showAll(true)}
            >
              {chosen.length - Math.min(11, chosen.length)} contratos más
              seleccionados · ver los {docs.length}
            </button>
          )}
        </aside>
        <div className="tr-new-main">
          <TextField
            label="Nombre de la revisión"
            required
            value={name}
            onChange={(e) => rename(e.target.value)}
          />
          <div className="tr-new-head">
            <h2>Columnas</h2>
            <p>
              {columns.length}
              {!own &&
                ` · sugeridas por el playbook ${book.name}` +
                  ("party" in book && book.party
                    ? ` · Parte representada: ${book.party}`
                    : "")}
            </p>
            <Menu
              label="Playbook"
              align="end"
              trigger={(props) => (
                <button
                  type="button"
                  {...props}
                  className="ui-btn ui-btn-secondary"
                >
                  <BookOpen aria-hidden="true" />
                  Cambiar playbook
                </button>
              )}
            >
              {library.map((b) => (
                <MenuItem
                  key={b.id}
                  selection="radio"
                  checked={!own && b.id === book.id}
                  onClick={() => choose(b)}
                >
                  {b.name}
                </MenuItem>
              ))}
            </Menu>
          </div>
          <ul className="tr-cols">
            {columns.map((c, i) => {
              const Icon = typeIcons[c.type];
              return editing?.id === c.id ? (
                <li key={c.id} className="tr-col-edit">
                  <TextField
                    label="Nombre"
                    value={c.name}
                    autoFocus
                    onChange={(e) => patch(c.id, { name: e.target.value })}
                  />
                  <SelectField
                    label="Tipo de respuesta"
                    value={c.type}
                    onChange={(e) =>
                      patch(c.id, { type: e.target.value as AnswerType })
                    }
                    options={typeNames}
                  />
                  <label className="tr-instruction">
                    Instrucción
                    <textarea
                      value={c.instruction}
                      onChange={(e) =>
                        patch(c.id, { instruction: e.target.value })
                      }
                    />
                  </label>
                  <div className="tr-editor-foot">
                    <Button
                      variant="ghost"
                      onClick={() => {
                        setColumns(
                          editing.before
                            ? columns.map((x) =>
                                x.id === c.id ? editing.before! : x,
                              )
                            : columns.filter((x) => x.id !== c.id),
                        );
                        edit(undefined);
                      }}
                    >
                      Descartar
                    </Button>
                    <Button
                      disabled={!c.name.trim() || !c.instruction.trim()}
                      onClick={() => edit(undefined)}
                    >
                      Listo
                    </Button>
                  </div>
                </li>
              ) : (
                <li
                  key={c.id}
                  draggable
                  onDragStart={() => drag(c.id)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (dragged) moveTo(dragged, i);
                  }}
                >
                  <button
                    type="button"
                    className="tr-grip"
                    aria-label={`Mover ${c.name}: usa las flechas arriba y abajo`}
                    onKeyDown={(e) => {
                      const step =
                        e.key === "ArrowUp"
                          ? -1
                          : e.key === "ArrowDown"
                            ? 1
                            : 0;
                      if (!step) return;
                      e.preventDefault();
                      moveTo(c.id, i + step);
                    }}
                  >
                    <GripVertical aria-hidden="true" />
                  </button>
                  <Icon aria-hidden="true" />
                  <button
                    type="button"
                    className="tr-col-name"
                    onClick={() => edit({ id: c.id, before: c })}
                  >
                    {c.name}
                  </button>
                  <span>{typeName(c.type)}</span>
                  <span>{c.instruction}</span>
                  <IconButton
                    label={"Quitar " + c.name}
                    icon={X}
                    size="compact"
                    onClick={() =>
                      setColumns(columns.filter((x) => x.id !== c.id))
                    }
                  />
                </li>
              );
            })}
          </ul>
          <div className="tr-adds">
            <span>Añadir:</span>
            {!own &&
              book.extra
                .filter((c) => !columns.some((x) => x.name === c[0]))
                .map((c) => (
                  <button
                    key={c[0]}
                    type="button"
                    className="ui-chip"
                    onClick={() => add(column(c, crypto.randomUUID()))}
                  >
                    <Plus aria-hidden="true" />
                    {c[0]}
                  </button>
                ))}
            <button type="button" className="ui-chip" onClick={() => add()}>
              <Plus aria-hidden="true" />
              Columna propia
            </button>
          </div>
        </div>
        <section className="tr-trial" aria-labelledby="tr-trial">
          <header>
            <h2 id="tr-trial">Prueba con 3 documentos</h2>
            {trial && (
              <p>
                {trial.ids.length * columns.length} celdas en{" "}
                {Math.max(1, Math.round(trial.seconds))} s · se muestran{" "}
                {trialColumns.length} de {columns.length} columnas · la prueba
                no crea la revisión
              </p>
            )}
            <Button
              icon={RefreshCw}
              disabled={!selected.length || !columns.length || trying}
              onClick={() => void runTrial()}
            >
              {trial ? "Volver a probar" : "Probar"}
            </Button>
          </header>
          {trial && (
            <table>
              <thead>
                <tr>
                  <th scope="col">Documento</th>
                  {trialColumns.map((c) => (
                    <th key={c.id} scope="col" data-type={c.type}>
                      {c.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {trial.ids.map((id) => {
                  const d = docs.find((x) => x.id === id);
                  if (!d) return null;
                  return (
                    <tr key={id}>
                      <th scope="row">{d.name}</th>
                      {trialColumns.map((c) => {
                        const run = sample(d, c);
                        return (
                          <td key={c.id} data-type={c.type}>
                            {!run ? (
                              "Sin probar"
                            ) : run.state === "answered" ? (
                              <>
                                {run.text}
                                <span className="tr-chip">1</span>
                              </>
                            ) : run.state === "not_found" ? (
                              "No encontrado"
                            ) : (
                              "Falló"
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </section>
      </div>
      <footer className="tr-new-foot">
        <p>
          <b>
            {selected.length} documentos · {columns.length} columnas · unos{" "}
            {cost.minutes} min
          </b>
          <span>
            {confirming
              ? "Se ejecuta al crearla. "
              : cost.percent !== undefined &&
                !!cells &&
                `Usará cerca del ${cost.percent} % del límite semanal; quedará ${cost.left} %. `}
            Puedes salir: las celdas se van llenando.
          </span>
        </p>
        <Button variant="ghost" onClick={() => go(matter ? work : "/cases")}>
          Cancelar
        </Button>
        <Button variant="primary" type="submit" disabled={!ready || readOnly}>
          Crear revisión
        </Button>
      </footer>
      {confirming && cost.percent !== undefined && (
        <Modal title="Crear revisión" exit={() => confirm(false)}>
          <div className="tr-estimate">
            <p>
              {name} · {selected.length} documentos × {columns.length} columnas
              · unos {cost.minutes} min
            </p>
            <div>
              <b>Usará cerca del {cost.percent} % del límite semanal</b>
              <p>
                Quedará {cost.left} % al despacho.
                {cost.reset && ` Se restablece ${cost.reset}.`}
              </p>
              <span className="tr-meter" aria-hidden="true">
                <i style={{ inlineSize: cost.used + "%" }} />
                <i style={{ inlineSize: cost.percent + "%" }} />
              </span>
              <ul>
                <li>Ya usado {cost.used} %</li>
                <li>Esta revisión {cost.percent} %</li>
                <li>Quedará {cost.left} %</li>
              </ul>
            </div>
            <p>
              {cost.fits ? "Cabe en lo que queda." : "No cabe en lo que queda."}
              {cost.cap &&
                ` Tu uso pasaría de ${cost.own} % a ${cost.own! + cost.percent} % de un tope de ${cost.cap} %.`}{" "}
              Es una estimación; se cuenta por celda.
            </p>
          </div>
          <div className="ui-dialog-foot">
            <Button variant="ghost" onClick={() => confirm(false)}>
              Cancelar
            </Button>
            <Button
              variant="primary"
              disabled={!cost.fits}
              onClick={() => {
                confirm(false);
                create();
              }}
            >
              Crear revisión
            </Button>
          </div>
        </Modal>
      )}
    </form>
  );
}
