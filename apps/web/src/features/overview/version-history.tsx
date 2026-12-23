import { stamp } from "../editor/tracked";
import { liveText } from "../editor/tracked";
import { defaultPaper } from "./paper";
import { mapNote } from "./comment-anchors";
import { type Editor } from "@tiptap/react";
import { closeHistory } from "@tiptap/pm/history";
import { useState, useMemo, useRef, useEffect } from "react";
import { diffWordsWithSpace } from "diff";
import { snapshot, type Version, type Item } from "./model";
import { canRestore, askText, toast, update, useApp } from "./store";
import { DocumentReader } from "./reader";
import { plain } from "./files";
import { withClauseHeadings } from "./clauses";
import { Btn, Modal } from "./ui";
import { ChevronUp, ChevronDown, GitCompare, RotateCcw } from "lucide-react";

function VersionInfo({ version: v }: { version: Version }) {
  return (
    <small>
      {v.author || "Autor no registrado"} ·{" "}
      <time dateTime={stamp(v.at).toISOString()}>
        {stamp(v.at).toLocaleString("es-MX", {
          dateStyle: "medium",
          timeStyle: "short",
        })}
      </time>
    </small>
  );
}

// Only the internal history view receives running text. Public copies and
// citations continue to render the body of their own snapshot.
function runningText(
  source: Pick<Version, "paper">,
  target?: Pick<Version, "paper">,
) {
  return (["header", "footer"] as const).flatMap((key) => {
    const header = key === "header";
    const label = header ? "Encabezado" : "Pie de página";
    const absent = header ? "Sin encabezado" : "Sin pie de página";
    const from = source.paper?.[key] || "";
    const to = target?.paper?.[key] || "";
    const display = (text: string) => (text ? "«" + text + "»" : absent);
    if (target && from === to) return [];
    return [
      { label, from: display(from), to: target ? display(to) : undefined },
    ];
  });
}
function RunningText({
  rows,
  from,
  to,
}: {
  rows: ReturnType<typeof runningText>;
  from?: string;
  to?: string;
}) {
  if (!rows.length) return null;
  return (
    <section
      className="historyLines"
      aria-label={
        to ? "Cambios de encabezado y pie" : "Encabezado y pie de la versión"
      }
    >
      {rows.map((row) => (
        <div key={row.label}>
          <b>{row.label}</b>
          <div>
            {from && <small>{from}</small>}
            <span>{row.from}</span>
          </div>
          {to && (
            <div>
              <small>{to}</small>
              <span>{row.to}</span>
            </div>
          )}
        </div>
      ))}
    </section>
  );
}
function restoreDetails(doc: Item, v: Version, i: number) {
  const rows = runningText(doc, v);
  const last = doc.versions?.length || 0;
  const message =
    "Se conservará el borrador como v" +
    (last + 1) +
    " y se creará v" +
    (last + 2) +
    " con el contenido recuperado.";
  if (!rows.length) return message;
  return [
    message,
    "Cambios al imprimir o descargar Word:",
    ...rows.map(
      (row) =>
        row.label + "\nActual: " + row.from + "\nv" + (i + 1) + ": " + row.to,
    ),
  ].join("\n\n");
}

function Changes({
  before,
  after,
  from,
  to,
}: {
  before: Version;
  after: Version;
  from: string;
  to: string;
}) {
  const rows = runningText(before, after);
  const lines = <RunningText rows={rows} from={from} to={to} />;
  const [current, jump] = useState(0);
  const active = useRef<HTMLElement>(null);
  function trackActive(node: HTMLElement | null) {
    active.current = node;
  }
  const diff = useMemo(
    () =>
      diffWordsWithSpace(before.text, after.text, {
        timeout: 250,
        maxEditLength: 6000,
      }),
    [before.text, after.text],
  );
  useEffect(() => {
    const frame = requestAnimationFrame(() =>
      active.current?.scrollIntoView({ block: "center" }),
    );
    return () => cancelAnimationFrame(frame);
  }, [current]);
  if (!diff)
    return (
      <div className="historyScroll" tabIndex={0}>
        {lines}
        <p>No se pudo comparar todo el texto. Consulta las vistas previas.</p>
      </div>
    );
  if (before.text === after.text) {
    const rich = before.json && after.json;
    return (
      <div className="historyScroll" tabIndex={0}>
        {lines}
        <p role="status">
          {JSON.stringify(before.paper ?? defaultPaper) !==
          JSON.stringify(after.paper ?? defaultPaper)
            ? "El texto coincide, pero cambió la configuración de página."
            : !rich
              ? "Texto idéntico. No hay formato guardado para comparar ambas versiones."
              : JSON.stringify(before.json) === JSON.stringify(after.json)
                ? "Sin diferencias."
                : "El texto coincide, pero cambiaron el formato, los campos o la estructura."}
        </p>
      </div>
    );
  }
  const count = (key: "added" | "removed") =>
    diff.reduce(
      (sum, part) =>
        sum +
        (part[key] ? part.value.match(/[\p{L}\p{N}]+/gu)?.length || 0 : 0),
      0,
    );
  const added = count("added"),
    removed = count("removed");

  // Treat a removal immediately followed by an insertion as a single edit.
  const groups: React.ReactNode[] = [];
  let index = rows.length ? 1 : 0;
  for (let i = 0; i < diff.length; i++) {
    const part = diff[i];
    if (!part.added && !part.removed) {
      groups.push(part.value);
      continue;
    }
    const change = [];
    do {
      const item = diff[i];
      if (change.length)
        change.push(
          <span
            key={"separator" + i}
            aria-hidden="true"
            className="changeArrow"
          >
            →
          </span>,
        );
      change.push(
        item.added ? (
          <ins key={i} aria-label={"Adición: " + item.value}>
            {item.value}
          </ins>
        ) : (
          <del key={i} aria-label={"Eliminación: " + item.value}>
            {item.value}
          </del>
        ),
      );
      i++;
    } while (diff[i]?.added || diff[i]?.removed);
    i--;
    groups.push(
      <span
        key={i}
        ref={current === index ? trackActive : null}
        aria-current={current === index ? "step" : undefined}
      >
        {change}
      </span>,
    );
    index++;
  }
  return (
    <section
      className="revisionDiff"
      role="region"
      aria-label="Cambios de texto"
    >
      <div className="between diffNavigation">
        <div className="flex">
          <span>
            + {added} {added === 1 ? "palabra añadida" : "palabras añadidas"}
          </span>
          <span>
            − {removed}{" "}
            {removed === 1 ? "palabra eliminada" : "palabras eliminadas"}
          </span>
        </div>
        <div className="flex">
          <Btn
            label="Cambio anterior"
            disabled={current === 0}
            onClick={() => jump(current - 1)}
          >
            <ChevronUp />
          </Btn>
          <span role="status">
            {current + 1} de {index}
          </span>
          <Btn
            label="Siguiente cambio"
            disabled={current === index - 1}
            onClick={() => jump(current + 1)}
          >
            <ChevronDown />
          </Btn>
        </div>
      </div>
      <div
        className="historyScroll"
        tabIndex={0}
        role="region"
        aria-label="Documento con diferencias"
      >
        {!!rows.length && (
          <div
            aria-current={current === 0 ? "step" : undefined}
            ref={current === 0 ? trackActive : null}
          >
            {lines}
          </div>
        )}
        <article className="readerPaper" data-theme="light">
          {groups}
        </article>
      </div>
    </section>
  );
}

export function VersionHistory({
  doc,
  ed,
  tracking,
  save,
}: {
  doc: Item;
  ed: Editor;
  tracking: boolean;
  save: (name?: string) => void;
}) {
  const { p } = useApp();
  const history = doc.versions || [];
  const [label, setLabel] = useState("");

  const [selection, select] = useState<number>();
  const [comparing, compare] = useState(false);
  const [target, to] = useState("current");
  const selected = selection !== undefined ? history[selection] : undefined;
  const other =
    target === "current"
      ? {
          name: doc.name,
          text: doc.text || "",
          json: doc.json,
          paper: doc.paper,
          at: doc.at,
        }
      : history[Number(target)];
  function show(index: number, changes: boolean) {
    to("current");
    compare(changes);
    select(index);
  }
  const disabled = tracking || !ed.isEditable || p.role === "Lector";

  async function restore(v: Version, i: number) {
    if (disabled) return;
    const original = ed.state.doc;
    if (
      !(await askText(
        "¿Restaurar v" + (i + 1) + " de " + doc.name + "?",
        restoreDetails(doc, v, i),
        true,
      ))
    )
      return;
    if (
      ed.isDestroyed ||
      !ed.isEditable ||
      original !== ed.state.doc ||
      !canRestore(doc)
    )
      return toast(
        "No se pudo verificar la versión actual. Revisa los cambios y el almacenamiento antes de restaurar.",
      );
    const backup = snapshot(
      doc,
      p.name,
      "Borrador antes de restaurar v" + (i + 1),
    );
    let notes = doc.notes;
    try {
      // Persist both snapshots and the new body together, not via normal autosave.
      const ok = ed
        .chain()
        .command(({ tr }) => {
          closeHistory(tr);
          return true;
        })
        .setContent(withClauseHeadings(v.json || plain(v.text)), {
          emitUpdate: false,
          errorOnInvalidContent: true,
        })
        .command(({ tr }) => {
          notes = doc.notes?.map((n) => mapNote(n, tr));
          return true;
        })
        .run();
      if (!ok || ed.state.doc === original)
        return toast("No se pudo recuperar el contenido de esta versión.");
    } catch {
      return toast("La versión no es compatible con este editor.");
    }
    const body = {
      paper: v.paper,
      json: ed.getJSON(),
      text: liveText(ed.schema, ed.getJSON()),
    };
    const restored = snapshot(
      { ...doc, ...body },
      p.name,
      "Restaurada desde v" + (i + 1),
    );
    update(
      doc.id,
      {
        ...body,
        notes,
        status: "Guardado",
        versions: [...history, backup, restored],
      },
      "Versión restaurada",
    );

    select(undefined);
  }

  return (
    <div className="versionHistory stack">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (disabled) return;
          if (!canRestore(doc))
            return toast(
              "Verifica los cambios y el almacenamiento antes de guardar.",
            );
          save(label.trim());
          setLabel("");
        }}
      >
        <input
          placeholder="Nombre opcional"
          aria-label="Nombre de la versión"
          maxLength={100}
          value={label}
          disabled={disabled}
          onChange={(e) => setLabel(e.target.value)}
        />
        <button
          className="outline"
          disabled={disabled}
          aria-label="Guardar instantánea"
        >
          Guardar
        </button>
      </form>
      {disabled && (
        <small>
          {tracking
            ? "Finaliza el seguimiento para guardar o restaurar versiones."
            : "Historial de solo lectura."}
        </small>
      )}
      {!history.length ? (
        <p>No hay versiones guardadas.</p>
      ) : (
        <ol className="timeline">
          {history
            .map((v, i) => (
              <li key={i}>
                <Btn
                  label={"Leer v" + (i + 1)}
                  onClick={() => show(i, false)}
                  className="readVersion"
                  aria-describedby={"revision-name-" + i}
                >
                  <span>v{i + 1}</span>
                  <b id={"revision-name-" + i}>{v.label || v.name}</b>
                </Btn>
                <VersionInfo version={v} />
                <Btn
                  label={"Comparar v" + (i + 1)}
                  className="compareVersion"
                  onClick={() => show(i, true)}
                >
                  <GitCompare />
                  Comparar
                </Btn>
              </li>
            ))
            .reverse()}
        </ol>
      )}
      {selection !== undefined && selected && (
        <Modal
          drawer
          title={
            "v" + (selection + 1) + " · " + (selected.label || selected.name)
          }
          returnLabel="Volver al historial"
          exit={() => select(undefined)}
        >
          <div className="historySurface">
            <div className="between revisionActions">
              {comparing ? (
                <>
                  <label>
                    Comparar con
                    <select
                      aria-label="Versión de destino"
                      value={target}
                      onChange={(e) => to(e.target.value)}
                    >
                      <option value="current">Borrador actual</option>
                      {history
                        .map(
                          (v, i) =>
                            i !== selection && (
                              <option key={i} value={String(i)}>
                                v{i + 1} · {v.label || v.name}
                              </option>
                            ),
                        )
                        .reverse()}
                    </select>
                  </label>
                  <Btn className="outline" onClick={() => compare(false)}>
                    Leer versión
                  </Btn>
                </>
              ) : (
                <>
                  <VersionInfo version={selected} />
                  <div className="flex">
                    <Btn className="outline" onClick={() => compare(true)}>
                      <GitCompare />
                      Comparar
                    </Btn>
                    <Btn
                      disabled={disabled}
                      onClick={() => restore(selected, selection)}
                    >
                      <RotateCcw />
                      Restaurar
                    </Btn>
                  </div>
                </>
              )}
            </div>
            {comparing ? (
              <Changes
                key={target}
                before={selected}
                after={other}
                from={"v" + (selection + 1)}
                to={
                  target === "current"
                    ? "Borrador actual"
                    : "v" + (Number(target) + 1)
                }
              />
            ) : (
              <div
                className="historyScroll"
                role="region"
                aria-label={"Vista previa de v" + (selection + 1)}
                tabIndex={0}
              >
                {(selected.paper?.header || selected.paper?.footer) && (
                  <RunningText rows={runningText(selected)} />
                )}
                <DocumentReader doc={selected} />
              </div>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}
