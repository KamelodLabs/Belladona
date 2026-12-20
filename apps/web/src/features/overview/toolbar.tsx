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
} from "lucide-react";
import { useState } from "react";
import { Btn } from "./ui";
import { toast } from "./store";
import { referenceTypes } from "./extensions";
export function Format({ ed }: { ed: Editor }) {
  return (
    <>
      {(
        [
          ["bold", Bold],
          ["italic", Italic],
          ["underline", Underline],
          ["strike", Strikethrough],
        ] as const
      ).map(([key, I], i) => (
        <Btn
          key={key}
          label={["Negrita", "Cursiva", "Subrayado", "Tachado"][i]}
          aria-pressed={ed.isActive(key)}
          onClick={() => ed.chain().focus().toggleMark(key).run()}
        >
          <I />
        </Btn>
      ))}
      <Btn
        label="Resaltar"
        onClick={() => ed.chain().focus().toggleHighlight().run()}
      >
        <Highlighter />
      </Btn>
    </>
  );
}
export function Toolbar({
  ed,
  annotate,
  insertField,
  draft,
}: {
  ed: Editor;
  annotate: (change: boolean) => void;
  insertField: () => void;
  draft: () => void;
}) {
  const [find, set] = useState(false);
  const run = () => ed.chain().focus();
  const choices = [
    "Cita jurídica",
    "Expediente",
    "Documento",
    "Cláusula",
    "Variable",
    "Firma",
    "Nota al pie",
    "Referencia cruzada",
  ];
  async function insert(v: string) {
    if (v === "Variable") return insertField();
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
      onMouseDown={(e) => {
        if ((e.target as Element).closest("button")) e.preventDefault();
      }}
    >
      <Btn aria-keyshortcuts="Control+j Meta+j" onClick={draft}>
        Redactar
      </Btn>
      <Btn label="Insertar campo" onClick={insertField}>
        @ Campo
      </Btn>
      <Btn label="Deshacer" onClick={() => undo(ed.state, ed.view.dispatch)}>
        <Undo2 />
      </Btn>
      <Btn label="Rehacer" onClick={() => redo(ed.state, ed.view.dispatch)}>
        <Redo2 />
      </Btn>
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
            run().setTextAlign(["left", "center", "right", "justify"][i]).run()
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
          run().updateAttributes("paragraph", { spacing: e.target.value }).run()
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
            .updateAttributes("paragraph", { indent: Number(e.target.value) })
            .run()
        }
      >
        {[0, 1, 2, 3, 4].map((n) => (
          <option value={n} key={n}>
            Sangría {n}
          </option>
        ))}
      </select>
      <select
        value=""
        aria-label="Insertar"
        onChange={(e) => insert(e.target.value)}
      >
        <option value="">Insertar</option>
        {[
          ...choices,
          "Tabla 3 × 3",
          "Añadir fila",
          "Añadir columna",
          "Eliminar fila",
          "Eliminar columna",
          "Eliminar tabla",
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
        <MessageSquarePlus />
      </Btn>
      <Btn label="Buscar y reemplazar" onClick={() => set(!find)}>
        <Search />
      </Btn>
      {find && (
        <div className="flex">
          <input
            placeholder="Buscar texto"
            onChange={(e) => ed.commands.setSearchTerm(e.target.value)}
          />
          <input
            placeholder="Reemplazar por"
            onChange={(e) => ed.commands.setReplaceTerm(e.target.value)}
          />
          <Btn onClick={() => ed.commands.nextSearchResult()}>Siguiente</Btn>
          <Btn onClick={() => ed.commands.replaceAll()}>Reemplazar todo</Btn>
        </div>
      )}
    </div>
  );
}
