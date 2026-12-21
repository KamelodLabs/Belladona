import type { Editor } from "@tiptap/react";
import { AlignLeft, AlignCenter, AlignRight, AlignJustify } from "lucide-react";
import { Btn } from "./ui";
import {
  alignments,
  families,
  points,
  spacing,
  paragraphStyle,
  textStyle,
} from "./typography";

const labels = {
  normal: "Normal",
  legal: "Cuerpo jurídico",
  quote: "Cita en bloque",
  h1: "Título 1",
  h2: "Título 2",
  h3: "Título 3",
  h4: "Título 4",
};
type Style = keyof typeof labels;

export function selectionProperties(ed: Editor) {
  const { selection, doc } = ed.state;
  const sets = {
    family: new Set<string>(),
    size: new Set<string>(),
    style: new Set<string>(),
    spacing: new Set<string>(),
    align: new Set<string>(),
    indent: new Set<string>(),
  };
  function inline(attrs?: Record<string, unknown>) {
    const style = textStyle(attrs);
    sets.family.add(style.fontFamily || "");
    sets.size.add(style.fontSize || "");
  }
  doc.nodesBetween(selection.from, selection.to, (node, _pos, parent) => {
    if (node.isInline && !selection.empty)
      inline(node.marks.find((m) => m.type.name === "legalStyle")?.attrs);
    if (!node.isTextblock) return;
    const { lineHeight, textAlign, marginLeft } = paragraphStyle(node.attrs);
    sets.spacing.add(lineHeight || "");
    sets.align.add(textAlign || "left");
    sets.indent.add(marginLeft?.slice(0, -2) || "0");
    sets.style.add(
      parent?.type.name === "blockquote"
        ? "quote"
        : node.type.name === "heading"
          ? "h" + node.attrs.level
          : textAlign === "justify" && lineHeight === "1.5"
            ? "legal"
            : "normal",
    );
  });
  if (!sets.family.size) inline(ed.getAttributes("legalStyle"));
  const current = (values: Set<string>) =>
    values.size > 1 ? "mixed" : values.values().next().value || "";
  const style = current(sets.style);
  return {
    style,
    caption:
      style === "mixed"
        ? "Mixto"
        : style === "quote"
          ? "Cita"
          : style === "legal"
            ? "Jurídico"
            : labels[style as Style] || "Normal",
    family: current(sets.family),
    size: current(sets.size),
    line: current(sets.spacing),
    indent: current(sets.indent),
    align: current(sets.align),
    alignments: sets.align,
  };
}
type Props = {
  prefix?: string;
  ed: Editor;
  selected: ReturnType<typeof selectionProperties>;
};

export function StyleGallery({ ed, selected, prefix = "" }: Props) {
  function apply(style: Style) {
    const chain = ed.chain().focus();
    if (style === "quote") return chain.toggleBlockquote().run();
    if (ed.isActive("blockquote")) chain.unsetBlockquote();
    if (style === "legal" || style === "normal") {
      const legal = style === "legal";
      return chain
        .setParagraph()
        .updateAttributes("paragraph", {
          spacing: legal ? "1.5" : null,
          textAlign: legal ? "justify" : null,
          indent: null,
        })
        .run();
    }
    return chain
      .setHeading({ level: Number(style.slice(1)) as 1 | 2 | 3 | 4 })
      .run();
  }
  return (
    <div
      className="styleGallery"
      role="group"
      aria-label={prefix + "Estilos de párrafo"}
    >
      {Object.entries(labels).map(([value, label]) => (
        <Btn
          key={value}
          label={prefix && value === "legal" ? undefined : prefix + label}
          data-style={value}
          aria-pressed={selected.style === value}
          onClick={() => apply(value as Style)}
        >
          {label}
          {value === "legal" && <small>Justificado · 1.5</small>}
        </Btn>
      ))}
    </div>
  );
}
const mixed = (
  <option value="mixed" disabled>
    Mixto
  </option>
);
export function FontProperties({ ed, selected, prefix = "" }: Props) {
  function change(key: string, value: string) {
    ed.chain()
      .focus()
      .setMark("legalStyle", { [key]: value || null })
      .run();
  }
  return (
    <div className="fontProperties">
      <label>
        Fuente
        <select
          aria-label={prefix + "Fuente"}
          value={selected.family}
          onChange={(e) => change("fontFamily", e.target.value)}
        >
          <option value="">Del documento</option>
          {selected.family === "mixed" && mixed}
          {families.map((f) => (
            <option key={f} style={{ fontFamily: f }}>
              {f}
            </option>
          ))}
        </select>
      </label>
      <label>
        Tamaño (pt)
        <select
          aria-label={prefix + "Tamaño en puntos"}
          value={selected.size}
          onChange={(e) => change("fontSize", e.target.value)}
        >
          <option value="">Auto</option>
          {selected.size === "mixed" && mixed}
          {points.map((n) => (
            <option key={n} value={n + "pt"}>
              {n} pt
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
export function Alignment({ ed, selected, prefix = "" }: Props) {
  return (
    <>
      {[AlignLeft, AlignCenter, AlignRight, AlignJustify].map((Icon, i) => (
        <Btn
          key={i}
          label={prefix + ["Izquierda", "Centrar", "Derecha", "Justificar"][i]}
          aria-pressed={
            selected.align === "mixed" && selected.alignments.has(alignments[i])
              ? "mixed"
              : selected.align === alignments[i]
          }
          onClick={() => ed.chain().focus().setTextAlign(alignments[i]).run()}
        >
          <Icon />
        </Btn>
      ))}
    </>
  );
}
export function ParagraphProperties({ ed, selected, prefix = "" }: Props) {
  function update(attrs: Record<string, unknown>) {
    ed.chain()
      .focus()
      .updateAttributes("heading", attrs)
      .updateAttributes("paragraph", attrs)
      .run();
  }
  return (
    <div className="paragraphProperties">
      <label>
        Interlineado
        <select
          aria-label={prefix + "Interlineado"}
          value={selected.line}
          onChange={(e) => update({ spacing: e.target.value || null })}
        >
          <option value="">Auto</option>
          {selected.line === "mixed" && mixed}
          {spacing.map((n) => (
            <option key={n}>{n}</option>
          ))}
        </select>
      </label>
      <label>
        Sangría
        <select
          aria-label={prefix + "Sangría"}
          value={selected.indent}
          onChange={(e) => update({ indent: Number(e.target.value) })}
        >
          {selected.indent === "mixed" && mixed}
          {[0, 1, 2, 3, 4].map((n) => (
            <option key={n} value={n}>
              {n ? n + " em" : "Ninguna"}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
