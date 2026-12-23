"use client";
import type { Editor } from "@tiptap/core";
import { useEffect, useState } from "react";
import { Btn } from "../overview/ui";
import { changes, stamp, type Change } from "./tracked";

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
}: {
  ed: Editor;
  /** False while some edit has no mark: then only "all" can be decided. */
  oneByOne: boolean;
  decide: (change: Change, decision: "accept" | "reject") => void;
  acceptAll: () => void;
}) {
  const list = changes(ed.state.doc);
  const [preview, setPreview] = useState(false);
  const [picked, pick] = useState(0);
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
        <Btn label="Cambio anterior" onClick={() => show(current - 1)}>
          ↑
        </Btn>
        <Btn label="Cambio siguiente" onClick={() => show(current + 1)}>
          ↓
        </Btn>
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
        <Btn
          className="outline"
          disabled={!ed.isEditable || !preview}
          onClick={acceptAll}
        >
          Aceptar todos
        </Btn>
      </div>
      <small>
        {oneByOne
          ? "«Aceptar todos» se activa después de la vista previa."
          : "Hay ediciones sin marca: solo se pueden decidir todas juntas."}
      </small>
      <ol>
        {list.map((change, i) => (
          <li key={change.from} aria-current={i === current || undefined}>
            <button type="button" onClick={() => show(i)}>
              <small>
                {change.author || "Sin autor"}
                {change.at > 0 && ` · ${when.format(stamp(change.at))}`}
              </small>
              <span>
                {change.removed && <del>{change.removed}</del>}
                {change.removed && change.added && " → "}
                {change.added && <ins>{change.added}</ins>}
              </span>
            </button>
            {i === current && (
              <div className="end">
                <Btn
                  className="outline"
                  disabled={!ed.isEditable || !oneByOne}
                  onClick={() => decide(change, "reject")}
                >
                  Rechazar
                </Btn>
                <Btn
                  className="primary"
                  disabled={!ed.isEditable || !oneByOne}
                  onClick={() => decide(change, "accept")}
                >
                  Aceptar
                </Btn>
              </div>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}
