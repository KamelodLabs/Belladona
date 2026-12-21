import { documentUrl } from "./extensions";
import type { Section } from "./ribbon";
import {
  StyleGallery,
  FontProperties,
  Alignment,
  ParagraphProperties,
  selectionProperties,
} from "./selection-properties";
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
  triggerClass,
  title,
  children,
  search = false,
  icon,
  onClose,
}: {
  triggerClass?: string;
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
        className={triggerClass}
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
            const cell = popup.querySelector<HTMLButtonElement>(
              ".sizeGrid button[tabindex='0']",
            );
            if (cell) return cell.focus({ preventScroll: true });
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
export function Toolbar({
  ed,
  insertField,
  section,
}: {
  section?: Section;
  ed: Editor;
  insertField: () => void;
}) {
  const run = () => ed.chain().focus();
  const [sizing, setSizing] = useState(false);
  const inTable = ed.isActive("table");
  const selected = selectionProperties(ed);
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
        if (!ed.isEditable || !documentUrl(href))
          return toast(
            "Usa una dirección HTTPS válida, sin credenciales ni espacios.",
          );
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
  const historyTools = (
    <>
      <Btn label="Deshacer" onClick={() => undo(ed.state, ed.view.dispatch)}>
        <Undo2 />
      </Btn>
      <Btn label="Rehacer" onClick={() => redo(ed.state, ed.view.dispatch)}>
        <Redo2 />
      </Btn>
    </>
  );
  const textActions = (
    <>
      <Format ed={ed} extra={!section} />
      <input
        aria-label="Color"
        type="color"
        onChange={(e) =>
          run().setMark("legalStyle", { color: e.target.value }).run()
        }
      />
    </>
  );
  const effects = (
    <>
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
    </>
  );
  const alignment = (
    <>
      <Alignment ed={ed} selected={selected} />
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
    </>
  );
  const advanced = (
    <>
      <Btn label="Código" onClick={() => insert("Código")}>
        <Code />
      </Btn>
      <Btn label="Bloque de código" onClick={() => insert("Bloque de código")}>
        <CodeXml />
      </Btn>
      <Btn
        disabled={ed.state.selection.empty}
        onClick={() => insert("Ocultar selección")}
      >
        <EyeOff />
        Ocultar selección
      </Btn>
    </>
  );
  const search = (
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
  );
  const field = (
    <Btn onClick={insertField} label="Campo">
      <AtSign />
      Campo
    </Btn>
  );
  const content = (
    <>
      <Btn onClick={() => insert("Enlace")}>
        <Link2 />
        Enlace
      </Btn>
      {ed.isActive("link") && (
        <>
          <a
            href={
              documentUrl(ed.getAttributes("link").href)
                ? ed.getAttributes("link").href
                : undefined
            }
            target="_blank"
            rel="noopener noreferrer"
          >
            Abrir enlace en otra pestaña
          </a>
          <Btn onClick={() => run().extendMarkRange("link").unsetLink().run()}>
            Quitar enlace
          </Btn>
        </>
      )}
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
            e.currentTarget.closest<HTMLElement>("[popover]")?.hidePopover();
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
    </>
  );
  const references = (
    <>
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
    </>
  );
  const extras = (
    <>
      <Btn onClick={() => insert("Fórmula")}>
        <Sigma />
        Fórmula
      </Btn>
      <Btn onClick={() => insert("Mención")}>
        <UserRound />
        Mención
      </Btn>
    </>
  );

  if (section === "Tabla")
    return (
      <div className="ribbonActions">
        <TableActions ed={ed} />
      </div>
    );
  if (section === "Insertar")
    return (
      <>
        <div className="ribbonActions">
          {field}
          {!inTable && (
            <EditorMenu
              title="Tabla"
              icon={
                <>
                  <Table2 />
                  Tabla
                  <ChevronDown />
                </>
              }
            >
              <TableSize
                ed={ed}
                back={() =>
                  document
                    .querySelector<HTMLElement>(
                      ".ribbonPanel .editorMenu:popover-open",
                    )
                    ?.hidePopover()
                }
              />
            </EditorMenu>
          )}
          {content}
        </div>
        <div className="ribbonActions">
          <EditorMenu title="Referencias jurídicas">
            <div className="insertTools">{references}</div>
          </EditorMenu>
          {extras}
        </div>
      </>
    );
  if (section === "Inicio")
    return (
      <>
        <div className="ribbonGroup">
          <FontProperties ed={ed} selected={selected} />
          <div className="flex">
            {textActions}
            <EditorMenu
              title="Más herramientas de texto"
              icon={<ChevronDown />}
            >
              <div className="textTools">
                <div className="flex">{effects}</div>
                <div className="flex">{advanced}</div>
              </div>
            </EditorMenu>
          </div>
        </div>
        <div className="ribbonGroup">
          <ParagraphProperties ed={ed} selected={selected} />
          <div className="flex">{alignment}</div>
        </div>
        <StyleGallery ed={ed} selected={selected} />
        <div className="ribbonGroup">
          <div className="flex">{historyTools}</div>
          {search}
        </div>
      </>
    );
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
      <div className="toolbarGroup">{historyTools}</div>
      {inTable ? (
        <div className="toolbarGroup">
          <EditorMenu title="Editar tabla" icon={<Table2 />}>
            <TableActions ed={ed} />
          </EditorMenu>
        </div>
      ) : (
        <div className="toolbarGroup quickStyle">
          <EditorMenu
            title={"Estilo de párrafo: " + selected.caption}
            icon={
              <>
                {selected.caption}
                <ChevronDown />
              </>
            }
          >
            <StyleGallery ed={ed} selected={selected} />
          </EditorMenu>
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
            <FontProperties ed={ed} selected={selected} />
            <div className="flex">
              {textActions}
              {effects}
            </div>
            <strong>Párrafo</strong>
            <div className="flex">{alignment}</div>
            <ParagraphProperties ed={ed} selected={selected} />
            <div className={inTable ? "" : "moreStyle"}>
              <StyleGallery ed={ed} selected={selected} />
            </div>
            <strong>Avanzado</strong>
            <div className="flex">{advanced}</div>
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
              {field}
              {!inTable && (
                <Btn data-table data-keep onClick={() => setSizing(true)}>
                  <Table2 />
                  Tabla
                </Btn>
              )}
              {content}
              <strong>Referencias jurídicas</strong>
              {references}
              <strong>Avanzado</strong>
              {extras}
            </div>
          )}
        </EditorMenu>
      </div>
      <div className="toolbarGroup">{search}</div>
    </div>
  );
}
