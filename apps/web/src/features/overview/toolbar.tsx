import { askText } from "./store";
import type { Editor } from "@tiptap/react";
import { redo, undo } from "@tiptap/pm/history";
import { TableSize, TableActions } from "./table-tools";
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
  Type,
  Table2,
  AtSign,
  Link2,
  ImagePlus,
  SeparatorHorizontal,
  Minus,
  Scale,
  FolderOpen,
  FileText,
  FileSignature,
  ScrollText,
  Hash,
  CornerDownRight,
  Sigma,
  UserRound,
  Subscript,
  Superscript,
  Code,
  Quote,
  CodeXml,
  Eraser,
  EyeOff,
  Search,
  ChevronDown,
} from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import { Btn } from "./ui";
import { toast } from "./store";

export function EditorMenu({
  title,
  children,
  search = false,
  icon,
  onClose,
}: {
  title: string;
  children: ReactNode;
  search?: boolean;
  icon?: ReactNode;
  onClose?: () => void;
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
            // Native toggle is queued. The user or a nested picker may
            // already have focused a control by the time it arrives.
            if (popup.contains(document.activeElement)) return;
            popup.scrollTop = 0;
            Array.from(
              popup.querySelectorAll<HTMLElement>(
                "button:not(:disabled),input,select:not(:disabled),summary",
              ),
            )
              .find((node) => node.checkVisibility())
              ?.focus({ preventScroll: true });
          } else {
            popup.querySelectorAll("details").forEach((details) => {
              details.open = false;
            });
            onClose?.();
          }
        }}
        onClick={(e) => {
          if (
            !search &&
            (e.target as Element).closest("button:not([data-keep])") &&
            e.currentTarget.matches(":popover-open")
          )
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
export function Format({
  ed,
  compact,
  extra,
}: {
  ed: Editor;
  compact?: boolean;
  extra?: boolean;
}) {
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
            className={extra && i < 3 ? "moreStyle" : undefined}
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
  insertField,
}: {
  ed: Editor;
  insertField: () => void;
}) {
  const run = () => ed.chain().focus();
  const [sizing, setSizing] = useState(false);
  const inTable = ed.isActive("table");
  const legal = [
    ["Cita jurídica", Scale, "legalCitation"],
    ["Cláusula", ScrollText, "clause"],
    ["Expediente", FolderOpen, "caseReference"],
    ["Documento", FileText, "documentReference"],
    ["Nota al pie", Hash, "footnote"],
    ["Referencia cruzada", CornerDownRight, "crossReference"],
    ["Firma", FileSignature, "signature"],
  ] as const;
  function insert(v: string) {
    const ops: Record<string, () => unknown> = {
      Enlace: async () => {
        const href = await askText("Dirección https://");
        if (!href || ed.isDestroyed) return;
        if (!href.startsWith("https://"))
          return toast("Escribe una dirección que empiece con https://");
        if (ed.state.selection.empty)
          run()
            .insertContent({
              type: "text",
              text: href,
              marks: [{ type: "link", attrs: { href } }],
            })
            .run();
        else run().setLink({ href }).run();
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
      {inTable ? (
        <div className="toolbarGroup">
          <EditorMenu title="Editar tabla" icon={<Table2 />}>
            <TableActions ed={ed} />
          </EditorMenu>
        </div>
      ) : (
        <div className="toolbarGroup quickStyle">
          <ParagraphStyle ed={ed} />
        </div>
      )}
      <div className="toolbarGroup quickMarks">
        <Format ed={ed} compact />
      </div>
      <div className="toolbarGroup">
        <EditorMenu
          title="Más herramientas de texto"
          icon={
            <>
              <Type />
              <ChevronDown />
            </>
          }
        >
          <div className="textTools">
            <strong>Texto</strong>
            <div className="flex">
              <span className={inTable ? "" : "moreStyle"}>
                <ParagraphStyle ed={ed} />
              </span>
              <select
                aria-label="Fuente"
                value={ed.getAttributes("legalStyle").fontFamily || ""}
                onChange={(e) =>
                  run()
                    .setMark("legalStyle", { fontFamily: e.target.value })
                    .run()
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
                  run()
                    .setMark("legalStyle", { fontSize: e.target.value })
                    .run()
                }
              >
                <option value="">Pt</option>
                {[8, 9, 10, 11, 12, 14, 16, 18, 20, 24, 32, 40].map((n) => (
                  <option value={n + "pt"} key={n}>
                    {n}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex">
              <Format ed={ed} extra />
              <input
                aria-label="Color"
                type="color"
                onChange={(e) =>
                  run().setMark("legalStyle", { color: e.target.value }).run()
                }
              />
              {(
                [
                  ["Subíndice", Subscript],
                  ["Superíndice", Superscript],
                  ["Limpiar formato", Eraser],
                ] as const
              ).map(([title, Icon]) => (
                <Btn key={title} label={title} onClick={() => insert(title)}>
                  <Icon />
                </Btn>
              ))}
            </div>
            <strong>Párrafo</strong>
            <div className="flex">
              {[AlignLeft, AlignCenter, AlignRight, AlignJustify].map(
                (I, i) => (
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
                ),
              )}
              <Btn
                label="Viñetas"
                onClick={() => run().toggleList("bulletList", "listItem").run()}
              >
                <List />
              </Btn>
              <Btn
                label="Numeración"
                onClick={() =>
                  run().toggleList("orderedList", "listItem").run()
                }
              >
                <ListOrdered />
              </Btn>
              <Btn
                label="Cita en bloque"
                onClick={() => insert("Cita en bloque")}
              >
                <Quote />
              </Btn>
            </div>
            <div className="flex">
              <select
                aria-label="Interlineado"
                value={
                  ed.getAttributes(
                    ed.isActive("heading") ? "heading" : "paragraph",
                  ).spacing || ""
                }
                onChange={(e) =>
                  run()
                    .updateAttributes(
                      ed.isActive("heading") ? "heading" : "paragraph",
                      { spacing: e.target.value },
                    )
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
                value={
                  ed.getAttributes(
                    ed.isActive("heading") ? "heading" : "paragraph",
                  ).indent || 0
                }
                onChange={(e) =>
                  run()
                    .updateAttributes(
                      ed.isActive("heading") ? "heading" : "paragraph",
                      {
                        indent: Number(e.target.value),
                      },
                    )
                    .run()
                }
              >
                {[0, 1, 2, 3, 4].map((n) => (
                  <option value={n} key={n}>
                    Sangría {n}
                  </option>
                ))}
              </select>
            </div>
            <strong>Avanzado</strong>
            <div className="flex">
              <Btn label="Código" onClick={() => insert("Código")}>
                <Code />
              </Btn>
              <Btn
                label="Bloque de código"
                onClick={() => insert("Bloque de código")}
              >
                <CodeXml />
              </Btn>
              <Btn
                disabled={ed.state.selection.empty}
                onClick={() => insert("Ocultar selección")}
              >
                <EyeOff />
                Ocultar selección
              </Btn>
            </div>
          </div>
        </EditorMenu>
        <EditorMenu title="Insertar" onClose={() => setSizing(false)}>
          {sizing ? (
            <TableSize
              ed={ed}
              back={() => {
                setSizing(false);
                requestAnimationFrame(() =>
                  document
                    .querySelector<HTMLButtonElement>(
                      ".editorMenu:popover-open [data-table]",
                    )
                    ?.focus(),
                );
              }}
            />
          ) : (
            <div className="insertTools">
              <strong>Contenido</strong>
              <Btn onClick={insertField} label="Campo">
                <AtSign />
                Campo
              </Btn>
              {!inTable && (
                <Btn data-table data-keep onClick={() => setSizing(true)}>
                  <Table2 />
                  Tabla
                </Btn>
              )}
              <Btn onClick={() => insert("Enlace")}>
                <Link2 />
                Enlace
              </Btn>
              <label className="upload">
                <ImagePlus />
                Imagen
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    e.target.value = "";
                    e.currentTarget
                      .closest<HTMLElement>("[popover]")
                      ?.hidePopover();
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
              <Btn onClick={() => insert("Salto de página")}>
                <SeparatorHorizontal />
                Salto de página
              </Btn>
              <Btn onClick={() => insert("Línea")}>
                <Minus />
                Línea
              </Btn>
              <strong>Referencias jurídicas</strong>
              {legal.map(([title, Icon, type]) => (
                <Btn
                  key={title}
                  onClick={async () => {
                    const label = await askText(title);
                    if (label && !ed.isDestroyed && ed.isEditable)
                      run().insertContent({ type, attrs: { label } }).run();
                  }}
                >
                  <Icon />
                  {title}
                </Btn>
              ))}
              <strong>Avanzado</strong>
              <Btn onClick={() => insert("Fórmula")}>
                <Sigma />
                Fórmula
              </Btn>
              <Btn onClick={() => insert("Mención")}>
                <UserRound />
                Mención
              </Btn>
            </div>
          )}
        </EditorMenu>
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
