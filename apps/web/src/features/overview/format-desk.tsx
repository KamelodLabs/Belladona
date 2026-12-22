import { useState, useMemo } from "react";
import { terms, money } from "./clause-review";
import type { structure } from "./document-map";
import { closeHistory } from "@tiptap/pm/history";
import type { Item } from "./model";
import { canWriteDocument, toast } from "./store";
import type { Editor } from "@tiptap/react";
import { Bold, Italic, Underline, Strikethrough } from "lucide-react";
import { Btn } from "./ui";
import {
  Alignment,
  FontProperties,
  ParagraphProperties,
  StyleGallery,
  selectionProperties,
} from "./selection-properties";

export function FormatDesk({
  ed,
  jumped,
  document,
  blocks,
  annotate,
}: {
  ed: Editor;
  document: Item;
  blocks: ReturnType<typeof structure>;
  annotate: () => void;
  jumped: () => void;
}) {
  const [scan, setScan] = useState(false);
  const entries = useMemo(() => {
    let title = "Inicio";
    const matches = [];
    for (const b of blocks) {
      if (b.level) title = b.text;
      const values = [
        b.text.match(terms)?.[0],
        b.text.match(money)?.[0],
      ].filter(Boolean);
      if (values.length) matches.push({ b, title, values });
    }
    return matches;
  }, [blocks]);
  function selectBlock(b: (typeof blocks)[number], note: boolean) {
    jumped();
    ed.chain()
      .focus()
      .setTextSelection({ from: b.at, to: b.end })
      .scrollIntoView()
      .run();
    if (note) annotate();
  }
  const selected = selectionProperties(ed);
  const changes: number[] = [];
  ed.state.doc.forEach((node, pos) => {
    if (node.type.name !== "paragraph" || !node.textContent.trim()) return;
    if (node.attrs.spacing !== "1.5" || node.attrs.textAlign !== "justify")
      changes.push(pos);
  });
  function applyContract() {
    if (!ed.isEditable || !canWriteDocument(document))
      return toast(
        "El documento cambió. Revisa la versión antes de aplicar el formato.",
      );
    const tr = closeHistory(ed.state.tr);
    for (const pos of changes) {
      const node = tr.doc.nodeAt(pos)!;
      tr.setNodeMarkup(pos, node.type, {
        ...node.attrs,
        textAlign: "justify",
        spacing: "1.5",
      });
    }
    ed.view.dispatch(tr);
    ed.view.dispatch(closeHistory(ed.state.tr));
    ed.view.focus();
    toast("Formato aplicado. Puedes deshacerlo en un paso.");
  }

  const props = { ed, selected, prefix: "Panel de formato · " };
  return (
    <div className="formatDesk" role="group" aria-label="Propiedades del texto">
      <div className="segmented">
        <Btn aria-pressed={!scan} onClick={() => setScan(false)}>
          Formato
        </Btn>
        <Btn aria-pressed={scan} onClick={() => setScan(true)}>
          Cifras y plazos
        </Btn>
      </div>
      {scan ? (
        <div className="scanList">
          <p>Coincidencias de texto en el documento</p>
          {!entries.length && <p>Sin plazos ni importes reconocidos.</p>}
          {entries.map(({ b, title, values }) => (
            <article key={b.at}>
              <small>{title}</small>
              <Btn onClick={() => selectBlock(b, false)}>
                {values.join(" · ")}
              </Btn>
              <p>{b.text}</p>
              <Btn className="outline" onClick={() => selectBlock(b, true)}>
                Comentar fragmento
              </Btn>
            </article>
          ))}
        </div>
      ) : (
        <>
          <details className="contractStyle">
            <summary>Dar formato al contrato</summary>
            <p>
              {changes.length} párrafos a justificar con interlineado 1.5. Los
              títulos de cláusula, tablas, listas y citas se conservan.
            </p>
            <Btn
              className="primary"
              disabled={!changes.length}
              onClick={applyContract}
            >
              {changes.length ? "Aplicar al documento" : "Formato aplicado"}
            </Btn>
          </details>
          <section>
            <h3>Texto</h3>
            <FontProperties {...props} />
            <div className="markRow">
              {(
                [
                  ["bold", "Negrita", Bold],
                  ["italic", "Cursiva", Italic],
                  ["underline", "Subrayado", Underline],
                  ["strike", "Tachado", Strikethrough],
                ] as const
              ).map(([mark, label, Icon]) => (
                <Btn
                  key={mark}
                  label={"Panel de formato · " + label}
                  aria-pressed={ed.isActive(mark)}
                  onClick={() => ed.chain().focus().toggleMark(mark).run()}
                >
                  <Icon />
                </Btn>
              ))}
            </div>
          </section>
          <section>
            <h3>Párrafo</h3>
            <div className="markRow">
              <Alignment {...props} />
            </div>
            <ParagraphProperties {...props} />
          </section>
          <section>
            <h3>Estilos</h3>
            <StyleGallery {...props} />
          </section>
        </>
      )}
    </div>
  );
}
