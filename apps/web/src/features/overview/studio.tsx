import { SourcesPanel } from "./workbench";
import { FieldSteps, FieldsPanel, suggestion } from "../editor/fields";
import { StudioHome } from "./studio-home";
import { revisionMarks } from "./review-choices";
import { AgentPassage } from "./agent-passage";
import { ClauseReview } from "./clause-review";
import { FormatDesk } from "./format-desk";
import { DocumentMap, structure } from "./document-map";
import { usePageViews } from "./page-views";
import { printStyle, templatePaper } from "./paper";
import { PaperSettings } from "./paper-settings";
import { DocumentReader, Viewer, isBinary } from "./reader";
import { commentAnchors, mapNote } from "./comment-anchors";
import { useComments } from "./comments";
import { CommandPalette, type Command } from "./command-palette";
import { useKeyboardInset, useMedia } from "./studio-chrome";
import {
  EditorBar,
  FormatBar,
  Outline,
  Panel,
  ShowOutline,
  type Mode,
} from "../editor/frame";
import { outlineEntries } from "../editor/outline";
import { ExportDialog } from "../editor/export";
import { Shortcuts } from "../editor/shortcuts";
import { changeCount, emptyFields, hasFields } from "../editor/counts";
import { MenuItem } from "../../shared/ui";
import { useStateDB, inspect, askText, save, download } from "./store";
import { diffWordsWithSpace } from "diff";
import { useState, useMemo, useEffect, useLayoutEffect, useRef } from "react";
import { EditorContent, useEditor, type Editor } from "@tiptap/react";
import { Selection } from "@tiptap/pm/state";
import { redo, undo } from "@tiptap/pm/history";
import { BubbleMenu } from "@tiptap/react/menus";
import { MessageCircle, MessageSquare, Minimize2, PenLine } from "lucide-react";
import { useApp, go, open, update, toast } from "./store";
import { Versions } from "../editor/versions";
import { snapshot, row, type EntityOf } from "./model";
import { plain, documentJson, getFile } from "./files";
import { downloadName } from "../editor/name";
import { A, Btn } from "./ui";
import { extensions } from "./extensions";
import type { RichText } from "../../contracts";
import { Changes } from "../editor/changes";
import {
  baselineOf,
  acceptInto,
  decide,
  decideChange,
  liveText,
  resolve,
  tracks,
  unrecorded,
  blockedReason,
  type Change,
} from "../editor/tracked";
import { Toolbar } from "./toolbar";
import { FieldPicker, mentionAtCaret, type FieldTarget } from "./field-picker";
import { useDrafting } from "./drafting";
import {
  fieldFrom,
  pendingFields,
  templateSource,
  documentText,
} from "./legal-fields";
import { Chat } from "./assistant";
import "katex/dist/katex.min.css";
function locate(ed: Editor, quote: string) {
  let found = -1;
  ed.state.doc.descendants((node, pos) => {
    if (node.isText && found === -1) {
      const i = node.text!.indexOf(quote);
      if (i >= 0) found = pos + i;
    }
  });
  if (found < 0) {
    toast("No se encontró la selección en esta versión");
    return false;
  }
  ed.chain()
    .focus()
    .setTextSelection({ from: found, to: found + quote.length })
    .scrollIntoView()
    .run();
  return true;
}
export default function Studio() {
  const { current, editorRevision, p } = useApp();
  if (!current || current.trash || current.kind !== "doc")
    return (
      <StudioHome
        key={current?.id}
        matter={
          current?.trash || current?.kind !== "case" ? undefined : current
        }
      />
    );
  return (
    <Desk
      key={JSON.stringify([current.id, editorRevision, p.role])}
      d={current}
    />
  );
}
// A new options object makes BubbleMenu dispatch a transaction on every render.
const selectionPosition = {
  placement: "top",
  offset: 8,
  shift: { padding: 10 },
  flip: true,
} as const;
function Desk({ d }: { d: EntityOf<"doc"> }) {
  const { p, list, get } = useApp();
  const matter = get(d.matter),
    files = list("doc").filter((x) => x.matter === d.matter);
  const compact = useMedia("(max-width: 900px)");
  const [concentration, focusMode] = useState(false);
  const [outline, showOutline] = useState(() => innerWidth >= 1200),
    [right, panel] = useState(() =>
      innerWidth < 1200 || p.role === "Lector"
        ? ""
        : d.tag === "Seguimiento"
          ? "Cambios"
          : "Agente",
    ),
    [reading, read] = useState(p.role === "Lector"),
    [source, show] = useState("");
  const [palette, setPalette] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [historyMode, track] = useState(d.tag === "Seguimiento");
  // One source of truth: Sugerir is shown exactly while tracking runs.
  const mode: Mode = reading ? "Leer" : historyMode ? "Sugerir" : "Editar";
  const dismissedField = useRef<number | undefined>(undefined);
  const [field, pickField] = useState<FieldTarget>();
  const binary = isBinary(d);
  const ref = useRef<HTMLDivElement>(null);
  useKeyboardInset(ref);
  const editWithAgent = useRef<(slash?: boolean) => boolean>(() => false);
  const ed = useEditor(
    {
      extensions: [...extensions, commentAnchors, revisionMarks],
      content: documentJson(d),
      editable: mode !== "Leer",
      immediatelyRender: false,
      shouldRerenderOnTransaction: true,
      editorProps: {
        handleTextInput(view, from, to, text) {
          if (
            text === "/" &&
            from === to &&
            view.editable &&
            !view.composing &&
            view.state.selection.empty &&
            view.state.selection.$from.parent.type.name === "paragraph" &&
            view.state.selection.$from.parent.content.size === 0
          ) {
            return editWithAgent.current(true);
          }
          return false;
        },
        handleClickOn(view, _pos, node, at) {
          if (!view.editable || node.type.name !== "templateVariable")
            return false;
          pickField({ at, edit: fieldFrom(node.attrs) });
          return true;
        },
        handleKeyDown(view, e) {
          if (view.composing || e.isComposing) return false;
          if (e.ctrlKey && !e.altKey && !e.shiftKey && e.key === "Home") {
            view.dispatch(
              view.state.tr
                .setSelection(Selection.atStart(view.state.doc))
                .scrollIntoView(),
            );
            return true;
          }
          if (
            view.editable &&
            (e.ctrlKey || e.metaKey) &&
            e.key.toLowerCase() === "j"
          ) {
            editWithAgent.current();
            return true;
          }
          const { selection } = view.state;
          const node = selection.$from.nodeAfter;
          if (
            !view.editable ||
            e.key !== "Enter" ||
            node?.type.name !== "templateVariable" ||
            selection.to !== selection.from + 1
          )
            return false;
          pickField({ at: selection.from, edit: fieldFrom(node.attrs) });
          return true;
        },
        attributes: {
          role: "textbox",
          "aria-multiline": "true",
          "aria-label": "Documento editable",
          spellcheck: "true",
        },
      },
      onTransaction: ({ editor, transaction }) => {
        if (!transaction.docChanged && !transaction.selectionSet) return;
        const next = mentionAtCaret(editor, transaction);
        if (next && next.at === dismissedField.current) return;
        dismissedField.current = undefined;
        pickField(next);
      },
      onUpdate: ({ editor, transaction }) => {
        if (binary) return;
        const current = get(d.id) || d;
        const mapped = current.notes?.map((n) => mapNote(n, transaction));
        const changes = {
          json: editor.getJSON(),
          text: liveText(editor.schema, editor.getJSON()),
          status: "Borrador",
          notes: mapped,
        };
        update(d.id, changes);
      },
    },
    [d.id],
  );
  const { begin, revision } = useDrafting(ed, d);
  useLayoutEffect(() => {
    editWithAgent.current = (slash = false) => {
      if (slash && revision) return false;
      begin(slash);
      return true;
    };
  }, [begin, revision]);
  const canvas = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const area = canvas.current;
    if (!area || !ed || binary) return;
    const key = "studio-scroll:" + d.id;
    let frame = 0;
    try {
      const top = Number(sessionStorage.getItem(key));
      if (top > 0)
        frame = requestAnimationFrame(() => {
          area.scrollTop = top;
        });
    } catch {
      /* Reading remains available without session storage. */
    }
    const remember = () => {
      try {
        sessionStorage.setItem(key, String(area.scrollTop));
      } catch {
        /* Optional position only. */
      }
    };
    area.addEventListener("scroll", remember, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      area.removeEventListener("scroll", remember);
    };
  }, [ed, binary, d.id]);
  const views = usePageViews(canvas, d, binary ? null : ed, {
    fontFamily: p.font || "var(--font-doc)",
    fontSize: Number(p.size || 16) + "px",
  });
  // Only one panel at a time on phones; wide screens may dock both.
  function showPanel(name: string) {
    focusMode(false);
    if (compact || innerWidth < 1200) showOutline(false);
    panel(name);
  }
  const showComments = () => showPanel("Comentarios");
  const comments = useComments(
    binary ? null : ed,
    d,
    right === "Comentarios",
    showComments,
    () => panel(""),
  );

  const baseline = baselineOf(d);
  const tracked =
    historyMode && baseline && right === "Cambios"
      ? diffWordsWithSpace(baseline.text, d.text || "", {
          timeout: 100,
          maxEditLength: 5000,
        })
      : null;
  function tracking() {
    if (historyMode) {
      showPanel("Cambios");
      return;
    }
    update(
      d.id,
      {
        tag: "Seguimiento",
        baseline: d.versions?.length ?? 0,
        versions: [
          ...(d.versions || []),
          snapshot(d, p.name, "Inicio del seguimiento"),
        ],
      },
      "Seguimiento activado",
    );
    track(true);
    showPanel("Cambios");
  }
  const marked = !!ed && tracks(ed.getJSON());
  function endTracking(accepted: boolean) {
    if (!ed?.isEditable) return;
    const result = decide(
      ed.getJSON(),
      baseline && (baseline.json || plain(baseline.text)),
      historyMode,
      accepted ? "accept" : "reject",
    );
    if (!result) return toast("No hay un original que restaurar.");
    ed.commands.setContent(result.json);
    update(
      d.id,
      {
        ...(result.finished && { tag: "", baseline: undefined }),
        versions: [
          ...(d.versions || []),
          snapshot(
            d,
            p.name,
            accepted ? "Cambios aceptados" : "Antes de rechazar cambios",
          ),
        ],
      },
      result.event,
    );
    if (result.finished) track(false);
  }
  const original = baseline && (baseline.json || plain(baseline.text));
  // Typed text carries no mark, so it can only be decided all together.
  const words = (json: RichText) =>
    liveText(ed!.schema, resolve(json, "reject"));
  const oneByOne =
    !historyMode ||
    (!!ed && !!original && words(ed.getJSON()) === words(original));
  function decideOne(change: Change, decision: "accept" | "reject") {
    if (!ed?.isEditable || !oneByOne) return;
    // Rejecting leaves the original as it is; accepting moves it along.
    const moved =
      historyMode && decision === "accept"
        ? acceptInto(
            ed.schema.nodeFromJSON(original!),
            ed.state.doc,
            change,
          ).toJSON()
        : original;
    ed.view.dispatch(decideChange(ed.state.tr, change, decision));
    if (!historyMode) return;
    const next = ed.getJSON();
    const done = !tracks(next) && !unrecorded(ed.schema, next, moved);
    const label =
      decision === "accept" ? "Cambio aceptado" : "Cambio rechazado";
    if (done) track(false);
    update(
      d.id,
      {
        ...(done
          ? { tag: "", baseline: undefined }
          : { baseline: d.versions?.length ?? 0 }),
        versions: [
          ...(d.versions || []),
          {
            ...snapshot(d, p.name, label),
            json: moved,
            text: liveText(ed.schema, moved!),
          },
        ],
      },
      label,
    );
  }
  const version = (label?: string) =>
    historyMode
      ? toast("Finaliza el seguimiento antes de crear otra versión")
      : update(
          d.id,
          {
            versions: [...(d.versions || []), snapshot(d, p.name, label)],
            status: "Guardado",
          },
          "Versión guardada",
        );
  const others = files.filter((f) => f.id !== d.id);
  const active = others.find((f) => f.id === source);

  const reviewDialog = useRef<HTMLDialogElement>(null);
  const tree = ed?.state.doc;
  const blocks = useMemo(
    () => (tree && !binary ? structure(tree, d.name) : []),
    [tree, binary, d.name],
  );
  const headings = blocks.filter((b) => b.level);
  const editing = mode !== "Leer" && p.role !== "Lector";
  const configuring = right === "Formato del documento";
  const canConfigure = !!ed?.isEditable && !historyMode && p.role !== "Lector";
  // Sheets close after an action so the page is visible again.
  const settle = () => {
    if (compact) {
      panel("");
      showOutline(false);
    }
  };
  function reviewClauses() {
    reviewDialog.current?.showModal();
  }
  function closeInspector() {
    panel("");
  }
  // The format panel took the focus from the menu that opened it.
  function closeFormat() {
    closeInspector();
    requestAnimationFrame(() =>
      ref.current
        ?.querySelector<HTMLElement>(
          '.ed-bar [aria-label="Más opciones del documento"]',
        )
        ?.focus(),
    );
  }
  const error = useStateDB()?.error;
  const pending = pendingFields(d);
  function switchMode(value: Mode) {
    if (!ed || p.role === "Lector") return;
    revision?.close();
    read(value === "Leer");
    // Reading starts with nothing but the text; views open on request.
    if (value === "Leer") panel("");
    ed.setEditable(value !== "Leer", false);
    if (value === "Editar" && historyMode) {
      toast("Resuelve los cambios en seguimiento antes de volver a Editar.");
      showPanel("Cambios");
    }
    // Suggesting records every change from where the text stands now.
    if (value === "Sugerir" && !historyMode) tracking();
    else if (value === "Sugerir") showPanel("Cambios");
  }
  function concentrate(active: boolean) {
    focusMode(active);
    ed?.commands.focus();
  }
  function goTo(at: number) {
    if (!ed) return;
    settle();
    ed.chain().focus().setTextSelection(at).scrollIntoView().run();
  }
  const focusAgent = () =>
    document
      .querySelector<HTMLTextAreaElement>(".studioAgent textarea")
      ?.focus();
  const toggleInspector = () =>
    right
      ? closeInspector()
      : showPanel(editing && !binary ? "Agente" : "Comentarios");

  // Document-scoped command palette: every action lives here too.
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        e.isComposing ||
        !(e.ctrlKey || e.metaKey) ||
        e.altKey ||
        e.shiftKey ||
        e.key.toLowerCase() !== "k"
      )
        return;
      e.preventDefault();
      setPalette((open) => !open);
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  // Built only while the palette is open.
  const commands = () => {
    const list: Command[] = [];
    if (!ed || binary) return list;
    const run = () => ed.chain().focus();
    const write = editing;
    const add = (
      group: string,
      label: string,
      action: () => void,
      more: Partial<Command> = {},
    ) =>
      list.push({
        id: group + ":" + label,
        group,
        label,
        run: action,
        ...more,
      });
    add("Modo", "Editar", () => switchMode("Editar"), {
      disabled: p.role === "Lector",
    });
    add("Modo", "Sugerir", () => switchMode("Sugerir"), {
      disabled: p.role === "Lector",
      keywords: "comentarios sugerencias cambios",
    });
    add("Modo", "Leer", () => switchMode("Leer"), {
      disabled: p.role === "Lector",
    });
    (
      [
        ["Negrita", "bold", "Ctrl/⌘ B"],
        ["Cursiva", "italic", "Ctrl/⌘ I"],
        ["Subrayado", "underline", "Ctrl/⌘ U"],
        ["Tachado", "strike", ""],
      ] as const
    ).forEach(([label, mark, shortcut]) =>
      add("Formato", label, () => run().toggleMark(mark).run(), {
        disabled: !write,
        shortcut,
      }),
    );
    add("Formato", "Resaltar", () => run().toggleHighlight().run(), {
      disabled: !write,
    });
    add(
      "Formato",
      "Título de cláusula",
      () => run().toggleHeading({ level: 2 }).run(),
      { disabled: !write, keywords: "encabezado título 2" },
    );
    add("Formato", "Párrafo normal", () => run().setParagraph().run(), {
      disabled: !write,
    });
    add(
      "Formato",
      "Lista con viñetas",
      () => run().toggleList("bulletList", "listItem").run(),
      { disabled: !write },
    );
    add(
      "Formato",
      "Lista numerada",
      () => run().toggleList("orderedList", "listItem").run(),
      { disabled: !write },
    );
    add("Formato", "Deshacer", () => undo(ed.state, ed.view.dispatch), {
      disabled: !write,
      shortcut: "Ctrl/⌘ Z",
    });
    add("Formato", "Rehacer", () => redo(ed.state, ed.view.dispatch), {
      disabled: !write,
      shortcut: "Ctrl/⌘ Shift Z",
    });
    add("Formato", "Panel de formato", () => showPanel("Insertar y formato"), {
      disabled: !write,
      keywords: "fuente párrafo estilos contrato cifras plazos",
    });
    add(
      "Insertar",
      "Campo",
      () => {
        ed.view.focus();
        pickField({ at: ed.state.selection.from });
      },
      { disabled: !write, shortcut: "@", keywords: "dato variable" },
    );
    add(
      "Insertar",
      "Salto de página",
      () => run().insertContent({ type: "pageBreak" }).run(),
      { disabled: !write },
    );
    add("Insertar", "Línea horizontal", () => run().setHorizontalRule().run(), {
      disabled: !write,
    });
    add("Revisar", "Comentar selección", () => comments.begin(), {
      disabled: !ed.isEditable,
      shortcut: "Ctrl/⌘ Alt M",
      keywords: "anotar nota",
    });
    add("Revisar", "Proponer cambio", () => comments.begin(true), {
      disabled: !ed.isEditable || historyMode || ed.state.selection.empty,
      keywords: "sugerir sugerencia",
    });
    add(
      "Revisar",
      historyMode ? "Ver seguimiento" : "Registrar cambios",
      tracking,
      {
        disabled: !ed.isEditable,
        keywords: "control de cambios seguimiento",
      },
    );
    add("Revisar", "Cotejar con otro documento", () =>
      inspect("compare", undefined, [d.id]),
    );
    add(
      "Revisar",
      "Comparar selección con anexo u otro documento",
      () => begin(false, true),
      {
        disabled:
          !ed.isEditable ||
          ed.state.selection.empty ||
          !d.matter ||
          !others.some((f) => f.text?.trim()),
      },
    );
    add("Revisar", "Revisión por cláusulas", reviewClauses);
    add("Revisar", "Ver comentarios", showComments);
    add("Agente", "Editar con el agente", () => begin(), {
      disabled: !ed.isEditable,
      shortcut: "Ctrl/⌘ J",
    });
    add("Agente", "Consultar al agente", focusAgent, {
      keywords: "preguntar pregunta",
    });
    add("Documento", "Datos del documento", () => showPanel("Campos"), {
      keywords: "campos",
      disabled: !hasFields(ed.state.doc),
    });
    add("Documento", "Fuentes del expediente", () => showPanel("Fuentes"), {
      keywords: "documentos anexos explorar importar",
    });
    add("Documento", "Historial de versiones", () => showPanel("Versiones"));
    add("Documento", "Exportar", () => setExporting(true), {
      keywords: "descargar word pdf imprimir exportar",
    });
    add("Documento", "Vista previa de impresión", () => views.openPreview(), {
      keywords: "pdf páginas",
    });
    add(
      "Documento",
      "Formato del documento",
      () => showPanel("Formato del documento"),
      {
        disabled: !canConfigure,
        keywords: "márgenes papel numeración encabezado",
      },
    );
    add(
      "Documento",
      "Compartir",
      () => open("share", { matter: d.matter, parent: d.id }),
      {
        disabled: !matter || historyMode || !!pending || p.role === "Lector",
      },
    );
    add(
      "Documento",
      "Nuevo documento",
      () => open("edit", { kind: "doc", matter: d.matter }),
      {
        disabled: p.role === "Lector",
      },
    );
    add("Documento", outline ? "Ocultar esquema" : "Mostrar esquema", () =>
      showOutline(!outline),
    );
    add("Documento", "Concentración", () => concentrate(true), {
      keywords: "enfoque pantalla completa",
    });
    headings.forEach((h) =>
      add("Ir a cláusula", h.text, () => goTo(h.at), { keywords: "índice" }),
    );
    return list;
  };
  const fields = !!ed && !binary && hasFields(ed.state.doc);
  const tabNames = binary
    ? ["Comentarios"]
    : [...(fields ? ["Campos"] : []), "Cambios", "Comentarios", "Agente"];
  const openComments = d.notes?.filter((n) => !n.done).length;
  const shown = revision ? "Agente" : right;
  const entries = outlineEntries(
    blocks.filter((b, i) => i > 0 || b.level !== 1),
  );
  const caret = ed?.state.selection.from ?? 0;
  const current = entries.findLastIndex((e) => e.at <= caret + 1);
  const frameless = reading || concentration;
  const askName = async () => {
    const name = await askText(
      "Nombre de la plantilla. Se vaciarán los campos, el encabezado y el pie de página, pero se copiarán el texto fijo y las imágenes. Revisa que no contengan datos privados.",
    );
    if (!name || !ed) return;
    const json = templateSource(resolve(ed.getJSON(), "accept"));
    save(
      row("template", name, {
        json,
        text: documentText(json),
        paper: templatePaper(d.paper),
      }),
      "Plantilla guardada",
    );
  };
  const view = (name: string) => () => showPanel(name);
  const menu = (
    <>
      {!binary && ed && (
        <>
          <MenuItem onClick={view("Buscar en el documento")}>
            Buscar en el documento
          </MenuItem>
          {editing && (
            <MenuItem onClick={view("Insertar y formato")}>
              Insertar y formato
            </MenuItem>
          )}
          <MenuItem
            disabled={!canConfigure}
            onClick={view("Formato del documento")}
          >
            Formato del documento
          </MenuItem>
          <MenuItem onClick={view("Vista")}>Vista de páginas</MenuItem>
          <MenuItem onClick={() => views.openPreview()}>
            Vista previa de impresión
          </MenuItem>
          <MenuItem disabled={!ed.isEditable} onClick={() => comments.begin()}>
            Comentar selección
          </MenuItem>
          <MenuItem onClick={showComments}>Ver comentarios</MenuItem>
          <MenuItem onClick={reviewClauses}>Revisión por cláusulas</MenuItem>
          <MenuItem onClick={() => inspect("compare", undefined, [d.id])}>
            Cotejar con otro documento
          </MenuItem>
        </>
      )}
      {d.file && (
        <MenuItem onClick={() => getFile(d, true)}>Descargar original</MenuItem>
      )}
      <MenuItem onClick={view("Fuentes")}>Fuentes del expediente</MenuItem>
      {!binary && ed && (
        <>
          <MenuItem onClick={() => concentrate(true)}>Concentración</MenuItem>
          <MenuItem
            disabled={historyMode || p.role === "Lector"}
            onClick={() => void askName()}
          >
            Guardar como plantilla
          </MenuItem>
          <MenuItem onClick={() => go("/templates")}>Usar plantilla</MenuItem>
          <MenuItem
            disabled={pending}
            onClick={() =>
              download(downloadName(d.name) + ".txt", d.text || "")
            }
          >
            Descargar como texto
          </MenuItem>
          <MenuItem
            onClick={() =>
              download(
                downloadName(d.name) + ".json",
                JSON.stringify(documentJson(d)),
              )
            }
          >
            Copia editable (.json)
          </MenuItem>
          <MenuItem shortcut="Ctrl/⌘ K" onClick={() => setPalette(true)}>
            Buscar una acción
          </MenuItem>
          <MenuItem onClick={view("Atajos de escritura")}>
            Atajos de escritura
          </MenuItem>
        </>
      )}
    </>
  );
  return (
    <div
      className="ed"
      data-workspace={!binary && !concentration}
      data-reading={reading}
      data-mode={mode}
      ref={ref}
      data-concentration={concentration}
      data-revision={!!revision}
      onKeyDown={(e) => {
        if (
          e.nativeEvent.isComposing ||
          document.querySelector("dialog[open],:popover-open")
        )
          return;
        const target = e.target as Element;
        if (e.key === "Escape" && concentration && !field && !revision) {
          e.preventDefault();
          concentrate(false);
        }
        if (
          e.key === "Escape" &&
          compact &&
          target.closest(".ed-side,.ed-panel") &&
          !target.closest("input,textarea,select")
        ) {
          e.preventDefault();
          panel("");
          showOutline(false);
          ed?.view.focus();
        }
        if (e.altKey && e.key === "F10") {
          e.preventDefault();
          const bubble = ref.current?.querySelector<HTMLElement>(".bubble");
          const group = bubble?.checkVisibility({ visibilityProperty: true })
            ? bubble
            : ref.current?.querySelector(".ed-format");
          group
            ?.querySelector<HTMLElement>(
              "button:not(:disabled):not([tabindex='-1'])",
            )
            ?.focus();
        }
      }}
    >
      {!concentration && (
        <EditorBar
          back={() => go(matter ? "/cases/" + matter.id : "/library")}
          crumb={
            <A to={matter ? "/cases/" + matter.id : "/library"}>
              {matter ? matter.name : "Biblioteca"}
            </A>
          }
          title={d.title || d.name.replace(/\.docx$/i, "")}
          version={
            "v" +
            ((d.versions?.length || 0) + 1) +
            (/contraparte|recibida de/i.test(d.origin || "")
              ? " · Contraparte"
              : "")
          }
          versions={() => showPanel("Versiones")}
          save={error ? "failed" : p.role === "Lector" ? "readonly" : "saved"}
          mode={mode}
          setMode={switchMode}
          locked={p.role === "Lector" || binary}
          menu={menu}
          panel={{
            open: !!shown,
            toggle: toggleInspector,
            draft: comments.hasDraft,
          }}
          share={
            matter && {
              disabled: historyMode || !!pending || p.role === "Lector",
              run: () => open("share", { matter: d.matter, parent: d.id }),
            }
          }
          exportDocument={!binary && ed ? () => setExporting(true) : undefined}
        />
      )}
      {concentration && (
        <div className="focusBar between">
          <b>{d.name}</b>
          <Btn
            label="Salir de concentración"
            onClick={() => concentrate(false)}
          >
            <Minimize2 />
            Salir de concentración <kbd>Esc</kbd>
          </Btn>
        </div>
      )}
      {ed && !binary && (
        <ClauseReview
          dialog={reviewDialog}
          blocks={blocks}
          editable={ed.isEditable}
          go={(b, comment) => {
            settle();
            ed.commands.setTextSelection({ from: b.at, to: b.end });
            ed.view.focus();
            ed.commands.scrollIntoView();
            if (comment) comments.begin();
          }}
        />
      )}
      {ed && !binary && exporting && (
        <ExportDialog
          doc={d}
          version={(d.versions?.length || 0) + 1}
          changes={changeCount(ed.getJSON())}
          fields={emptyFields(ed.state.doc)}
          blocked={
            error
              ? "Reintenta el guardado antes de continuar."
              : pending
                ? "Completa o unifica los campos pendientes."
                : revision
                  ? "Termina la propuesta pendiente."
                  : historyMode
                    ? blockedReason(ed.schema, ed.getJSON(), original)
                    : ""
          }
          seeChanges={() => showPanel("Cambios")}
          seeFields={() => showPanel("Campos")}
          close={() => setExporting(false)}
        />
      )}
      <div className="ed-body">
        {ed && outline && !frameless && !binary && (
          <div className="ed-side">
            <Outline
              entries={entries}
              current={current}
              hide={() => showOutline(false)}
              go={(at) => {
                settle();
                ed.commands.setTextSelection(at);
                ed.view.focus();
                const node = ed.view.nodeDOM(at - 1);
                if (node instanceof HTMLElement)
                  node.scrollIntoView({ block: "center", inline: "nearest" });
              }}
            />
          </div>
        )}
        <div className="ed-main">
          {ed && !binary && !outline && !frameless && (
            <ShowOutline
              show={() => {
                if (compact || innerWidth < 1200) panel("");
                showOutline(true);
              }}
            />
          )}
          {binary ? (
            <Viewer d={d} />
          ) : (
            ed && (
              <>
                {editing && !concentration && (
                  <FormatBar
                    ed={ed}
                    insertField={() => {
                      ed.view.focus();
                      pickField({ at: ed.state.selection.from });
                    }}
                  />
                )}
                {editing && field && (
                  <FieldPicker
                    ed={ed}
                    matter={matter}
                    key={
                      field.at +
                      ":" +
                      (field.query ?? field.edit?.name ?? "menu")
                    }
                    target={field}
                    exit={() => {
                      dismissedField.current =
                        field.query === undefined ? undefined : field.at;
                      pickField(undefined);
                    }}
                  />
                )}
                {shown === "Campos" && <FieldSteps ed={ed} />}
                {!pending && <style media="print">{printStyle(d.paper)}</style>}
                <div
                  className="canvas"
                  ref={canvas}
                  data-continuous={views.continuous}
                  data-paged={views.paged || undefined}
                  data-incomplete={pending}
                  onKeyDownCapture={(e) => {
                    if (
                      !e.nativeEvent.isComposing &&
                      e.altKey &&
                      (e.ctrlKey || e.metaKey) &&
                      e.key.toLowerCase() === "m" &&
                      ed.isEditable
                    ) {
                      e.preventDefault();
                      e.stopPropagation();
                      comments.begin();
                    }
                  }}
                  onClickCapture={(e) => {
                    const anchor = (e.target as Element).closest<HTMLElement>(
                      "[data-thread]",
                    );
                    if (anchor)
                      comments.activate(Number(anchor.dataset.thread));
                  }}
                >
                  <div className="sheet" data-theme="light" style={views.style}>
                    <EditorContent editor={ed} />
                    <BubbleMenu
                      editor={ed}
                      className="bubble selectionBar"
                      role="group"
                      aria-label="Formato de selección"
                      options={selectionPosition}
                    >
                      <Btn
                        disabled={!ed.isEditable}
                        onClick={() => comments.begin()}
                      >
                        <MessageSquare />
                        Comentar
                      </Btn>
                      <Btn disabled={!ed.isEditable} onClick={() => begin()}>
                        <MessageCircle />
                        Preguntar al agente
                      </Btn>
                      <Btn
                        disabled={!ed.isEditable || historyMode}
                        onClick={() => comments.begin(true)}
                      >
                        <PenLine />
                        Proponer redacción
                      </Btn>
                    </BubbleMenu>
                  </div>
                </div>
              </>
            )
          )}
        </div>
        {(outline || shown) && compact && (
          <button
            type="button"
            className="scrim"
            tabIndex={-1}
            aria-hidden="true"
            onClick={() => {
              panel("");
              showOutline(false);
            }}
          />
        )}
        <aside
          className="ed-panel"
          aria-label="Panel del documento"
          hidden={!shown || concentration}
          onKeyDown={(e) => {
            if (
              configuring &&
              e.key === "Escape" &&
              !e.nativeEvent.isComposing
            ) {
              e.stopPropagation();
              closeFormat();
            }
          }}
          data-view={shown}
        >
          <Panel
            tabs={tabNames.map((name) => ({
              name,
              count: name === "Comentarios" ? openComments : undefined,
            }))}
            active={shown}
            choose={panel}
            close={closeInspector}
          >
            <div
              className="ed-view stack pad scroll"
              role="tabpanel"
              hidden={shown === "Agente"}
            >
              {configuring && (
                <PaperSettings
                  doc={d}
                  enabled={canConfigure}
                  close={closeFormat}
                />
              )}
              {shown === "Campos" && ed && !binary && (
                <FieldsPanel
                  ed={ed}
                  title={
                    d.docType === "Contrato"
                      ? "Datos del contrato"
                      : "Datos del documento"
                  }
                  writable={editing && ed.isEditable}
                  suggest={(name) =>
                    suggestion(name, matter, get(matter?.client), p.firm)
                  }
                />
              )}
              {shown === "Buscar en el documento" && ed && !binary && (
                <DocumentMap
                  review={reviewClauses}
                  notes={d.notes || []}
                  activate={comments.activate}
                  comment={ed.isEditable ? () => comments.begin() : undefined}
                  ed={ed}
                  blocks={blocks}
                  close={settle}
                  hide={closeInspector}
                />
              )}
              {shown === "Insertar y formato" && ed && editing && (
                <>
                  <Toolbar
                    ed={ed}
                    insertField={() => {
                      ed.view.focus();
                      pickField({ at: ed.state.selection.from });
                    }}
                  />
                  <FormatDesk
                    blocks={blocks}
                    annotate={() => comments.begin()}
                    document={d}
                    ed={ed}
                    jumped={settle}
                  />
                </>
              )}
              {shown === "Vista" && ed && !binary && (
                <>
                  <small>
                    {ed.getText().trim().split(/\s+/).length} palabras
                  </small>
                  {views.options}
                </>
              )}
              {shown === "Atajos de escritura" && <Shortcuts />}
              {shown === "Fuentes" && (
                <SourcesPanel
                  doc={d}
                  others={others}
                  writable={p.role !== "Lector"}
                  consult={(id) => {
                    show(id);
                    panel("Consultar documento");
                  }}
                />
              )}
              {shown === "Consultar documento" &&
                (active ? (
                  <>
                    <b>{active.name}</b>
                    <DocumentReader key={active.id} doc={active} expand />
                  </>
                ) : (
                  <p>El documento ya no está disponible.</p>
                ))}
              {shown === "Versiones" && ed && !binary && (
                <Versions
                  ed={ed}
                  doc={d}
                  save={version}
                  tracking={historyMode}
                />
              )}
              {shown === "Versiones" && binary && (
                <p>
                  El historial solo está disponible en documentos editables.
                </p>
              )}
              {shown === "Cambios" && (
                <>
                  {ed && marked && (
                    <Changes
                      ed={ed}
                      oneByOne={oneByOne}
                      decide={decideOne}
                      acceptAll={() => endTracking(true)}
                      name={d.title || d.name.replace(/\.docx$/i, "")}
                      version={(d.versions?.length || 0) + 1}
                      clause={(at) => {
                        const c = entries.findLast((e) => e.at <= at + 1);
                        return c?.number
                          ? "Cláusula " + c.number
                          : (c?.label ?? "");
                      }}
                    />
                  )}
                  {!(historyMode || marked) && (
                    <p>No hay cambios pendientes.</p>
                  )}
                  {(historyMode || marked) && (
                    <article className="stack">
                      {!marked && (
                        <>
                          <b>Seguimiento de texto</b>
                          <p className="pre">
                            {tracked?.map((x, i) =>
                              x.added ? (
                                <ins key={i}>{x.value}</ins>
                              ) : x.removed ? (
                                <del key={i}>{x.value}</del>
                              ) : (
                                x.value
                              ),
                            ) ||
                              "Abre el comparador para revisar el documento."}
                          </p>
                          <Btn
                            className="outline"
                            disabled={!ed?.isEditable}
                            onClick={() => endTracking(true)}
                          >
                            Aceptar todos
                          </Btn>
                        </>
                      )}
                      <Btn
                        disabled={!ed?.isEditable}
                        onClick={() => endTracking(false)}
                      >
                        Rechazar todos
                      </Btn>
                      {baseline && (
                        <Btn
                          onClick={() =>
                            inspect("compare", undefined, [
                              d.id,
                              d.id,
                              String(d.baseline),
                            ])
                          }
                        >
                          Revisar uno a uno
                        </Btn>
                      )}
                    </article>
                  )}
                </>
              )}
              {shown === "Comentarios" && comments.rail}
            </div>
            <div className="ed-agent" hidden={shown !== "Agente"}>
              <Chat
                studio={{
                  passage:
                    // The agent never reads text somebody struck.
                    ed && !binary && !marked ? (
                      <AgentPassage
                        ed={ed}
                        blocks={blocks}
                        edit={ed.isEditable ? () => begin() : undefined}
                        comment={
                          ed.isEditable ? () => comments.begin() : undefined
                        }
                      />
                    ) : null,
                  revision,
                  begin: !binary && editing ? () => begin() : undefined,
                }}
                initial={d.matter}
                document={d}
                chat={list("chat").find(
                  (c) =>
                    c.parent === d.id &&
                    (c.matter || "") === (d.matter || "") &&
                    c.tag !== "Secundario",
                )}
                onQuote={(q) => {
                  if (binary) toast(q);
                  else if (ed) locate(ed, q);
                }}
              />
            </div>
          </Panel>
        </aside>
      </div>
      {views.preview}
      <CommandPalette
        commands={commands}
        open={palette}
        close={() => setPalette(false)}
      />
    </div>
  );
}
