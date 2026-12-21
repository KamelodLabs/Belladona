import { closeHistory } from "@tiptap/pm/history";
import type { Item } from "./model";
import { canWriteDocument, toast } from "./store";
import type { Editor } from "@tiptap/react";
import { Bold, Italic, Underline, Strikethrough, X } from "lucide-react";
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
  close,
  closeSmall,
  document,
  headings,
}: {
  ed: Editor;
  document: Item;
  headings: { at: number }[];
  close: () => void;
  closeSmall: () => void;
}) {
  const selected = selectionProperties(ed);
  const positions = new Set(headings.map((h) => h.at - 1));
  const changes: { pos: number; heading: boolean }[] = [];
  ed.state.doc.forEach((node, pos) => {
    if (node.type.name !== "paragraph" || !node.textContent.trim()) return;
    const heading = positions.has(pos);
    if (
      heading ||
      node.attrs.spacing !== "1.5" ||
      node.attrs.textAlign !== "justify"
    )
      changes.push({ pos, heading });
  });
  const titles = changes.filter((c) => c.heading).length;
  function applyContract() {
    if (!ed.isEditable || !canWriteDocument(document))
      return toast(
        "El documento cambió. Revisa la versión antes de aplicar el formato.",
      );
    const tr = closeHistory(ed.state.tr);
    for (const { pos, heading } of changes) {
      const node = tr.doc.nodeAt(pos)!;
      tr.setNodeMarkup(pos, heading ? ed.schema.nodes.heading : node.type, {
        ...node.attrs,
        ...(heading
          ? { level: 2, textAlign: "left", spacing: null }
          : { textAlign: "justify", spacing: "1.5" }),
      });
    }
    ed.view.dispatch(tr);
    ed.view.dispatch(closeHistory(ed.state.tr));
    ed.view.focus();
    toast("Formato aplicado. Puedes deshacerlo en un paso.");
  }

  const props = { ed, selected, prefix: "Panel de formato · " };
  return (
    <aside
      className="formatDesk"
      aria-label="Propiedades del texto"
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          if (window.matchMedia("(min-width: 1360px)").matches) close();
          else closeSmall();
        }
      }}
    >
      <div className="between">
        <b>Formato</b>
        <Btn className="closeWide" label="Ocultar formato" onClick={close}>
          <X />
        </Btn>
        <Btn className="closeSmall" label="Cerrar formato" onClick={closeSmall}>
          <X />
        </Btn>
      </div>
      <details className="contractStyle">
        <summary>Dar formato al contrato</summary>
        <p>
          {titles} encabezados a Título 2 y {changes.length - titles} párrafos
          justificados con interlineado 1.5. Se conservan las tablas, listas y
          citas en bloque.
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
    </aside>
  );
}
