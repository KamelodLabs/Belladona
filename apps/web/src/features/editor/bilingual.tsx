"use client";
import { EditorContent, useEditor, type Editor } from "@tiptap/react";
import { CircleCheck, Languages, TriangleAlert } from "lucide-react";
import { useEffect } from "react";
import { Button } from "../../shared/ui";
import type { Parallel, RichText } from "../../contracts";
import { extensions } from "../overview/extensions";
import { figuresMatch, pairs, type Pair } from "./parallel";
import { liveText, stamp } from "./tracked";

const when = new Intl.DateTimeFormat("es-MX", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

/** The same document in two languages, the prevailing one first. */
export function Columns({
  ed,
  parallel,
  editable,
  write,
}: {
  ed: Editor;
  parallel: Parallel;
  editable: boolean;
  /** The second column was typed in. */
  write: (json: RichText) => void;
}) {
  const second = useEditor(
    {
      extensions,
      content: parallel.json,
      editable,
      immediatelyRender: false,
      editorProps: {
        attributes: {
          role: "textbox",
          "aria-multiline": "true",
          "aria-label": "Documento en " + parallel.labels[1],
          spellcheck: "true",
        },
      },
      onUpdate: ({ editor }) => write(editor.getJSON()),
    },
    [],
  );
  useEffect(() => second?.setEditable(editable, false), [second, editable]);
  // A decision or a restored version changes the stored text from outside.
  useEffect(() => {
    if (!second) return;
    const next = JSON.stringify(
      second.schema.nodeFromJSON(parallel.json).toJSON(),
    );
    if (JSON.stringify(second.getJSON()) !== next)
      second.commands.setContent(parallel.json, { emitUpdate: false });
  }, [second, parallel.json]);
  return (
    <div className="ed-parallel">
      <p className="ed-prevails">
        <Languages aria-hidden="true" />
        Si las versiones difieren, prevalece la versión en {
          parallel.prevails
        }{" "}
        (cláusula {parallel.clause}). Los cambios se sincronizan entre ambas
        columnas.
      </p>
      <div className="ed-columns">
        {[ed, second].map((editor, i) => (
          <section
            key={i}
            className="ed-column"
            data-theme="light"
            aria-label={parallel.labels[i]}
          >
            <h2>
              <span>{parallel.labels[i]}</span>
              {i === 0 && " · prevalece"}
              {parallel.review === i && <em> · Por revisar</em>}
            </h2>
            {editor && <EditorContent editor={editor} />}
          </section>
        ))}
      </div>
    </div>
  );
}

/** One card per clause with pending changes, decided in both languages. */
export function PairChanges({
  ed,
  parallel,
  writable,
  decide,
}: {
  ed: Editor;
  parallel: Parallel;
  writable: boolean;
  decide: (pair: Pair, decision: "accept" | "reject") => void;
}) {
  const other = ed.schema.nodeFromJSON(parallel.json);
  const list = pairs(ed.state.doc, other);
  const agree = figuresMatch(
    liveText(ed.schema, ed.getJSON()),
    liveText(ed.schema, parallel.json),
  );
  return (
    <section className="ed-pairs" aria-label="Cambios pendientes">
      <h2>
        {list.length === 1
          ? "1 cambio pendiente"
          : `${list.length} cambios pendientes`}{" "}
        · {parallel.labels.length} idiomas
      </h2>
      <ol>
        {list.map((pair) => (
          <li key={pair.clause}>
            <b>
              {pair.reason || "Cambio"} · cl. {pair.clause}
            </b>
            <small>
              {pair.author || "Sin autor"}
              {pair.at > 0 && " · " + when.format(stamp(pair.at))}
            </small>
            {pair.sides.map(
              (side, i) =>
                side && (
                  <div key={i}>
                    <strong>{parallel.labels[i]}</strong>
                    <p className="ed-was">Antes: {side.before}</p>
                    <p>Ahora: {side.after}</p>
                  </div>
                ),
            )}
            {pair.source && <small>{pair.source}</small>}
            <div className="end">
              <Button
                disabled={!writable}
                onClick={() => decide(pair, "reject")}
              >
                Rechazar
              </Button>
              <Button
                variant="primary"
                disabled={!writable}
                onClick={() => decide(pair, "accept")}
              >
                Aceptar en ambos
              </Button>
            </div>
          </li>
        ))}
      </ol>
      <p className="ed-synced" data-agree={agree}>
        {agree ? (
          <CircleCheck aria-hidden="true" />
        ) : (
          <TriangleAlert aria-hidden="true" />
        )}
        {agree
          ? "Columnas sincronizadas: cifras y plazos coinciden."
          : "Las cifras de las dos columnas no coinciden."}{" "}
        Si editas solo una, la otra se marca Por revisar.
      </p>
    </section>
  );
}
