import { askText } from "./store";
import type { Editor } from "@tiptap/react";
import { redo, undo } from "@tiptap/pm/history";
import {
  addColumnAfter,
  addRowAfter,
  deleteRow,
  deleteColumn,
  deleteTable,
} from "@tiptap/pm/tables";
import {
  Bold,
  Italic,
  Underline,
  Strikethrough,
  Undo2,
  Redo2,
  List,
  ListOrdered,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  Highlighter,
  MessageSquarePlus,
  Search,
  ChevronDown,
} from "lucide-react";
import { useId, type ReactNode } from "react";
import { Btn } from "./ui";
import { toast } from "./store";
import { referenceTypes } from "./extensions";
export function EditorMenu({
  title,
  children,
  search = false,
  icon,
}: {
  title: string;
  children: ReactNode;
  search?: boolean;
  icon?: ReactNode;
}) {
  const id = useId();
  return (
    <>
      <Btn
        popoverTarget={id}
        label={title}
        onClick={(e) => {
          const popup = document.getElementById(id)!;
          const anchor = e.currentTarget.getBoundingClientRect();
          const below = anchor.top < window.innerHeight / 2;
          popup.style.top = below ? anchor.bottom + 5 + "px" : "auto";
          popup.style.bottom = below
            ? "auto"
            : window.innerHeight - anchor.top + 5 + "px";
          popup.style.maxHeight =
            Math.min(
              window.innerHeight * 0.6,
              (below ? window.innerHeight - anchor.bottom : anchor.top) - 13,
            ) + "px";
          popup.style.left =
            Math.max(8, Math.min(anchor.left, window.innerWidth - 328)) + "px";
        }}
      >
        {icon ||
          (search ? (
            <Search />
          ) : (
            <>
              {title}
              <ChevronDown size={12} />
            </>
          ))}
      </Btn>
      <div
        id={id}
        role="group"
        aria-label={title}
        popover="auto"
        className="editorMenu"
        onToggle={(e) => {
          const popup = e.currentTarget;
          if (popup.matches(":popover-open")) {
            popup
              .querySelector<HTMLElement>(
                "button:not(:disabled),input,select:not(:disabled)",
              )
              ?.focus({ preventScroll: true });
          }
        }}
        onClick={(e) => {
          if (!search && (e.target as Element).closest("button"))
            e.currentTarget.hidePopover();
        }}
        onChange={(e) => {
          if (e.target instanceof HTMLSelectElement)
            e.currentTarget.hidePopover();
        }}
      >
        {children}
      </div>
    </>
  );
}
export function Format({ ed, compact }: { ed: Editor; compact?: boolean }) {
  return (
    <>
      {(
        [
          ["bold", Bold],
          ["italic", Italic],
          ["underline", Underline],
          ["strike", Strikethrough],
        ] as const
      )
        .slice(0, compact ? 3 : 4)
        .map(([key, I], i) => (
          <Btn
            key={key}
            label={["Negrita", "Cursiva", "Subrayado", "Tachado"][i]}
            aria-pressed={ed.isActive(key)}
            onClick={() => ed.chain().focus().toggleMark(key).run()}
          >
            <I />
          </Btn>
        ))}
      {!compact && (
        <Btn
          label="Resaltar"
          aria-pressed={ed.isActive("highlight")}
          onClick={() => ed.chain().focus().toggleHighlight().run()}
        >
          <Highlighter />
        </Btn>
      )}
    </>
  );
}
function ParagraphStyle({ ed }: { ed: Editor }) {
  const run = () => ed.chain().focus();
  return (
    <select
      aria-label="Estilo de párrafo"
      value={ed.getAttributes("heading").level || 0}
      onChange={(e) => {
        const level = +e.target.value as 1 | 2 | 3;
        if (level) run().setHeading({ level }).run();
        else run().setParagraph().run();
      }}
    >
      <option value="0">Normal</option>
      {[1, 2, 3, 4].map((i) => (
        <option value={i} key={i}>
          Título {i}
        </option>
      ))}
    </select>
  );
}
export function Toolbar({
  ed,
  annotate,
  insertField,
}: {
  ed: Editor;
  annotate: (change: boolean) => void;
  insertField: () => void;
}) {
  const run = () => ed.chain().focus();
  const choices = [
    "Cita jurídica",
    "Expediente",
    "Documento",
    "Cláusula",
    "Campo @",
    "Firma",
    "Nota al pie",
    "Referencia cruzada",
  ];
  async function insert(v: string) {
    if (v === "Campo @") return insertField();
    if (choices.includes(v)) {
      const label = await askText(v);
      if (label)
        run()
          .insertContent({
            type: referenceTypes[choices.indexOf(v)],
            attrs: { label },
          })
          .run();
      return;
    }
    const ops: Record<string, () => unknown> = {
      "Tabla 3 × 3": () =>
        run()
          .insertContent({
            type: "table",
            content: Array.from({ length: 3 }, () => ({
              type: "tableRow",
              content: Array.from({ length: 3 }, () => ({
                type: "tableCell",
                content: [{ type: "paragraph" }],
              })),
            })),
          })
          .run(),
      "Añadir fila": () => addRowAfter(ed.state, ed.view.dispatch),
      "Añadir columna": () => addColumnAfter(ed.state, ed.view.dispatch),
      "Eliminar fila": () => deleteRow(ed.state, ed.view.dispatch),
      "Eliminar columna": () => deleteColumn(ed.state, ed.view.dispatch),
      "Eliminar tabla": () => deleteTable(ed.state, ed.view.dispatch),
      Enlace: async () => {
        const href = await askText("Dirección https://");
        if (href?.startsWith("https://")) run().setLink({ href }).run();
      },
      "Salto de página": () => run().insertContent({ type: "pageBreak" }).run(),
      Línea: () => run().setHorizontalRule().run(),
      "Cita en bloque": () => run().toggleBlockquote().run(),
      Subíndice: () => run().toggleSubscript().run(),
      Superíndice: () => run().toggleSuperscript().run(),
      Código: () => run().toggleCode().run(),
      "Bloque de código": () => run().toggleCodeBlock().run(),
      Fórmula: async () => {
        const latex = await askText("Fórmula LaTeX");
        if (latex) run().insertInlineMath({ latex }).run();
      },
      Mención: async () => {
        const label = await askText("Nombre");
        if (label)
          run()
            .insertContent({ type: "mention", attrs: { id: label, label } })
            .run();
      },
      "Ocultar selección": async () => {
        if (
          !ed.state.selection.empty &&
          (await askText(
            "¿Sustituir el texto seleccionado? El historial conserva el original.",
            "",
            true,
          ))
        )
          run().insertContent("██████").run();
      },
      "Limpiar formato": () => run().unsetAllMarks().clearNodes().run(),
    };
    if (ops[v]?.() === false)
      toast("Coloca el cursor en una posición compatible");
  }
  return (
    <div
      className="toolbar"
      role="group"
      aria-label="Herramientas de edición"
      onMouseDown={(e) => {
        if ((e.target as Element).closest("button:not([popovertarget])"))
          e.preventDefault();
      }}
    >
      <div className="toolbarGroup">
        <Btn label="Deshacer" onClick={() => undo(ed.state, ed.view.dispatch)}>
          <Undo2 />
        </Btn>
        <Btn label="Rehacer" onClick={() => redo(ed.state, ed.view.dispatch)}>
          <Redo2 />
        </Btn>
      </div>
      <div className="toolbarGroup quickStyle">
        <ParagraphStyle ed={ed} />
      </div>
      <div className="toolbarGroup quickMarks">
        <Format ed={ed} compact />
      </div>
      <div className="toolbarGroup">
        <EditorMenu title="Formato">
          <span className="moreStyle">
            <ParagraphStyle ed={ed} />
          </span>
          <select
            aria-label="Fuente"
            value={ed.getAttributes("legalStyle").fontFamily || ""}
            onChange={(e) =>
              run().setMark("legalStyle", { fontFamily: e.target.value }).run()
            }
          >
            <option value="">Fuente</option>
            {[
              "Georgia",
              "Arial",
              "Times New Roman",
              "Instrument Sans",
              "Courier New",
            ].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
          <select
            aria-label="Tamaño"
            value={ed.getAttributes("legalStyle").fontSize || ""}
            onChange={(e) =>
              run().setMark("legalStyle", { fontSize: e.target.value }).run()
            }
          >
            <option value="">Pt</option>
            {[8, 9, 10, 11, 12, 14, 16, 18, 20, 24, 32, 40].map((n) => (
              <option value={n + "pt"} key={n}>
                {n}
              </option>
            ))}
          </select>
          <Format ed={ed} />
          <input
            aria-label="Color"
            type="color"
            onChange={(e) =>
              run().setMark("legalStyle", { color: e.target.value }).run()
            }
          />
          {[AlignLeft, AlignCenter, AlignRight, AlignJustify].map((I, i) => (
            <Btn
              key={i}
              label={["Izquierda", "Centrar", "Derecha", "Justificar"][i]}
              onClick={() =>
                run()
                  .setTextAlign(["left", "center", "right", "justify"][i])
                  .run()
              }
            >
              <I />
            </Btn>
          ))}
          <Btn
            label="Viñetas"
            onClick={() => run().toggleList("bulletList", "listItem").run()}
          >
            <List />
          </Btn>
          <Btn
            label="Numeración"
            onClick={() => run().toggleList("orderedList", "listItem").run()}
          >
            <ListOrdered />
          </Btn>
          <select
            aria-label="Interlineado"
            value={ed.getAttributes("paragraph").spacing || ""}
            onChange={(e) =>
              run()
                .updateAttributes("paragraph", { spacing: e.target.value })
                .run()
            }
          >
            <option value="">Espacio</option>
            {[1, 1.15, 1.5, 2].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
          <select
            aria-label="Sangría"
            value={ed.getAttributes("paragraph").indent || 0}
            onChange={(e) =>
              run()
                .updateAttributes("paragraph", {
                  indent: Number(e.target.value),
                })
                .run()
            }
          >
            {[0, 1, 2, 3, 4].map((n) => (
              <option value={n} key={n}>
                Sangría {n}
              </option>
            ))}
          </select>
          <label className="upload">
            Imagen
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                if (f.size > 600000)
                  return toast("Imagen de demo limitada a 600 KB");
                const reader = new FileReader();
                reader.onload = () =>
                  run()
                    .setImage({ src: String(reader.result), alt: f.name })
                    .run();
                reader.readAsDataURL(f);
              }}
            />
          </label>
          <Btn label="Comentar" onClick={() => annotate(false)}>
            <MessageSquarePlus /> Comentar
          </Btn>
        </EditorMenu>
        <select
          value=""
          aria-label="Insertar"
          onChange={(e) => insert(e.target.value)}
        >
          <option value="">Insertar</option>
          {[
            ...choices,
            "Tabla 3 × 3",
            ...(ed.isActive("table")
              ? [
                  "Añadir fila",
                  "Añadir columna",
                  "Eliminar fila",
                  "Eliminar columna",
                  "Eliminar tabla",
                ]
              : []),
            "Enlace",
            "Salto de página",
            "Línea",
            "Cita en bloque",
            "Subíndice",
            "Superíndice",
            "Código",
            "Bloque de código",
            "Fórmula",
            "Mención",
            "Ocultar selección",
            "Limpiar formato",
          ].map((n) => (
            <option key={n}>{n}</option>
          ))}
        </select>
      </div>
      <div className="toolbarGroup">
        <EditorMenu title="Buscar y reemplazar" search>
          <input
            aria-label="Buscar texto"
            placeholder="Buscar texto"
            onChange={(e) => ed.commands.setSearchTerm(e.target.value)}
          />
          <input
            aria-label="Reemplazar por"
            placeholder="Reemplazar por"
            onChange={(e) => ed.commands.setReplaceTerm(e.target.value)}
          />
          <Btn onClick={() => ed.commands.nextSearchResult()}>Siguiente</Btn>
          <Btn onClick={() => ed.commands.replaceAll()}>Reemplazar todo</Btn>
        </EditorMenu>
      </div>
    </div>
  );
}
