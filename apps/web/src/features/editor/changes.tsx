"use client";
import type { Editor } from "@tiptap/core";
import { Check, ChevronDown, ChevronUp, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Button, IconButton, Modal } from "../../shared/ui";
import { authorMark, changes, stamp, type Change } from "./tracked";

const when = new Intl.DateTimeFormat("es-MX", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

/** The marked changes, one card each, and the preview that unlocks "all". */
export function Changes({
  ed,
  oneByOne,
  decide,
  acceptAll,
  rejectAll,
  clause,
  name,
  version,
}: {
  ed: Editor;
  /** False while some edit has no mark: then only "all" can be decided. */
  oneByOne: boolean;
  decide: (change: Change, decision: "accept" | "reject") => void;
  acceptAll: () => void;
  /** The way out when a change cannot be decided on its own. */
  rejectAll: () => void;
  /** The clause a position falls in, as the card names it. */
  clause: (at: number) => string;
  name: string;
  /** The number of the text as it is now. */
  version: number;
}) {
  const list = changes(ed.state.doc);
  const [preview, setPreview] = useState(false);
  const [picked, pick] = useState(0);
  const [confirming, confirm] = useState(false);
  const current = Math.min(picked, list.length - 1);
  useEffect(() => {
    if (!preview) return;
    const dom = ed.view.dom;
    dom.setAttribute("data-clean", "true");
    return () => {
      dom.removeAttribute("data-clean");
    };
  }, [ed, preview]);
  function show(index: number) {
    const next = (index + list.length) % list.length;
    pick(next);
    const at = ed.view.domAtPos(list[next]!.from + 1).node;
    (at instanceof Element ? at : at.parentElement)?.scrollIntoView({
      block: "center",
    });
  }
  return (
    <section className="ed-changes" aria-label="Cambios pendientes">
      <div className="ed-changes-head">
        <b>
          {list.length === 1
            ? "1 cambio pendiente"
            : `${list.length} cambios pendientes`}
        </b>
        <span>
          {current + 1} de {list.length}
        </span>
        <IconButton
          label="Cambio anterior"
          icon={ChevronUp}
          size="compact"
          onClick={() => show(current - 1)}
        />
        <IconButton
          label="Cambio siguiente"
          icon={ChevronDown}
          size="compact"
          onClick={() => show(current + 1)}
        />
      </div>
      <div className="between">
        <label>
          <input
            type="checkbox"
            checked={preview}
            onChange={(e) => setPreview(e.target.checked)}
          />{" "}
          Vista previa sin cambios
        </label>
        {!oneByOne && (
          <Button variant="ghost" disabled={!ed.isEditable} onClick={rejectAll}>
            Rechazar todos
          </Button>
        )}
        <Button
          disabled={!ed.isEditable || !preview}
          onClick={() => confirm(true)}
        >
          Aceptar todos
        </Button>
      </div>
      <small>
        {!oneByOne
          ? "Hay ediciones sin marca: solo se pueden decidir todas juntas."
          : preview
            ? "Revisaste la vista previa: ya puedes aceptar " +
              (list.length === 1 ? "el cambio." : `los ${list.length} cambios.`)
            : "«Aceptar todos» se activa después de la vista previa."}
      </small>
      <ol>
        {list.map((change, i) => {
          const open = i === current;
          const who = change.author || "Sin autor";
          const where = clause(change.from);
          return (
            <li key={change.from} aria-current={open || undefined}>
              <button type="button" onClick={() => show(i)}>
                <small>
                  <span className="ui-avatar" aria-hidden="true">
                    {authorMark(change.author)}
                  </span>
                  {who}
                  {where && " · " + where}
                  {open &&
                    change.at > 0 &&
                    " · " + when.format(stamp(change.at))}
                </small>
                {!open && (
                  <span>
                    {change.removed && <del>{change.removed}</del>}
                    {change.removed && change.added && " → "}
                    {!change.removed && "→ Inserta "}
                    {change.added && <ins>{change.added}</ins>}
                    {!change.added && " → Se elimina"}
                  </span>
                )}
              </button>
              {open && (
                <>
                  {change.removed && (
                    <p className="ed-was">
                      <b>Antes</b>
                      {reading(ed, change, "removed")}
                    </p>
                  )}
                  {change.added && (
                    <p className="ed-now">
                      <b>Ahora</b>
                      {reading(ed, change, "added")}
                    </p>
                  )}
                  {change.reason && <p className="ed-why">{change.reason}</p>}
                  {change.source && (
                    <p className="ed-source">{change.source}</p>
                  )}
                  <div className="end">
                    <Button
                      disabled={!ed.isEditable || !oneByOne}
                      onClick={() => decide(change, "reject")}
                    >
                      Rechazar
                    </Button>
                    <Button
                      variant="primary"
                      disabled={!ed.isEditable || !oneByOne}
                      onClick={() => decide(change, "accept")}
                    >
                      Aceptar
                    </Button>
                  </div>
                </>
              )}
            </li>
          );
        })}
      </ol>
      {confirming && (
        <AcceptAll
          list={list}
          name={name}
          version={version}
          close={() => confirm(false)}
          accept={() => {
            confirm(false);
            acceptAll();
          }}
        />
      )}
    </section>
  );
}

/** The sentence around a change, as it was or as it would stay. */
function reading(ed: Editor, change: Change, side: "removed" | "added") {
  const at = ed.state.doc.resolve(change.from);
  const gone = side === "removed" ? "insertion" : "deletion";
  const text = (from: number, to: number) => {
    let out = "";
    at.parent.nodesBetween(from, to, (node, pos) => {
      if (node.isText && !node.marks.some((m) => m.type.name === gone))
        out += node.text!.slice(Math.max(0, from - pos), to - pos);
    });
    return out;
  };
  const from = change.from - at.start(),
    to = change.to - at.start();
  const before = text(0, from),
    after = text(to, at.parent.content.size);
  return (
    (before.length > 50 ? "…" + before.slice(-50) : before) +
    change[side] +
    (after.length > 50 ? after.slice(0, 50) + "…" : after)
  );
}

const plural = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`;

/** What accepting everything does and does not do, before doing it. */
export function AcceptAll({
  list,
  name,
  version,
  accept,
  close,
}: {
  list: Change[];
  name: string;
  version: number;
  accept: () => void;
  close: () => void;
}) {
  const by = new Map<string, number>();
  for (const c of list) by.set(c.author, (by.get(c.author) ?? 0) + 1);
  const parts = [...by].map(([author, n]) =>
    author === "Agente"
      ? plural(n, "sugerencia del Agente", "sugerencias del Agente")
      : plural(n, "cambio", "cambios") +
        (author === "Contraparte"
          ? " de la contraparte"
          : author
            ? " de " + author
            : " sin autor"),
  );
  const all = parts.join(", ").replace(/, ([^,]*)$/, " y $1");
  return (
    <Modal
      title={
        (list.length === 1
          ? "Aceptar el cambio de "
          : `Aceptar los ${list.length} cambios de `) + name
      }
      exit={close}
    >
      <div className="ed-confirm">
        <h3>Qué sucederá</h3>
        <ul>
          <li>
            <Check aria-hidden="true" />
            {(list.length === 1 ? "Se aplica " : "Se aplican ") +
              all +
              ` en una nueva versión, v${version + 1}.`}
          </li>
          <li>
            <Check aria-hidden="true" />
            Puedes restaurar la v{version} desde Versiones.
          </li>
        </ul>
        <h3>Qué no sucederá</h3>
        <ul>
          <li>
            <X aria-hidden="true" />
            No se envía nada al cliente ni se marcan las citas como verificadas.
          </li>
        </ul>
        <div className="ed-actions">
          <Button variant="ghost" onClick={close}>
            Cancelar
          </Button>
          <Button variant="primary" onClick={accept}>
            Aceptar {plural(list.length, "cambio", "cambios")}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
