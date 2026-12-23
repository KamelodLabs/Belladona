import { DataPanel, SourcesPanel, DeliveryPanel } from "./workbench";
import { StudioHome } from "./studio-home";
import { revisionMarks } from "./review-choices";
import { AgentPassage } from "./agent-passage";
import { ClauseReview } from "./clause-review";
import { FormatDesk } from "./format-desk";
import { DocumentMap, structure } from "./document-map";
import { useRibbon, LayoutInfo, RibbonPanel } from "./ribbon";
import { usePageViews } from "./page-views";
import { printStyle, templatePaper } from "./paper";
import { PaperSettings } from "./paper-settings";
import { DocumentReader, Viewer, isBinary } from "./reader";
import { commentAnchors, mapNote } from "./comment-anchors";
import { useComments } from "./comments";
import { CommandPalette, type Command } from "./command-palette";
import {
  ModeSwitch,
  inspectorTabs,
  useKeyboardInset,
  useMedia,
  type Mode,
} from "./studio-chrome";
import { useStateDB, inspect, askText, save } from "./store";
import { diffWordsWithSpace } from "diff";
import { useState, useMemo, useEffect, useLayoutEffect, useRef } from "react";
import { EditorContent, useEditor, type Editor } from "@tiptap/react";
import { Selection } from "@tiptap/pm/state";
import { redo, undo } from "@tiptap/pm/history";
import { BubbleMenu } from "@tiptap/react/menus";
import {
  Maximize2,
  GitCompare,
  ScanText,
  MessageSquareText,
  FilePenLine,
  Minimize2,
  Keyboard,
  MessageSquarePlus,
  PanelLeft,
  PanelRight,
  Command as CommandIcon,
  Ellipsis,
  Share2,
  X,
} from "lucide-react";
import { useApp, go, open, update, toast } from "./store";
import { VersionHistory } from "./version-history";
import { snapshot, row, type EntityOf } from "./model";
import { plain, documentJson } from "./files";
import { A, Btn } from "./ui";
import { extensions } from "./extensions";
import {
  baselineOf,
  decide,
  liveText,
  resolve,
  tracks,
} from "../editor/tracked";
import { Toolbar, Format, EditorMenu } from "./toolbar";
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
    [right, panel] = useState(""),
    [mode, setMode] = useState<Mode>(
      p.role === "Lector"
        ? "Leer"
        : d.tag === "Seguimiento"
          ? "Revisar"
          : "Redactar",
    ),
    [source, show] = useState("");
  const [palette, setPalette] = useState(false);
  const [historyMode, track] = useState(d.tag === "Seguimiento");
  const dismissedField = useRef<number | undefined>(undefined);
  const [field, pickField] = useState<FieldTarget>();
  const [tabs, setTabs] = useState<string[]>(() => {
    try {
      return Array.from(
        new Set([
          ...(JSON.parse(
            sessionStorage.getItem("open:" + d.matter) || "[]",
          ) as string[]),
          d.id,
        ]),
      );
    } catch {
      return [d.id];
    }
  });
  useEffect(() => {
    sessionStorage.setItem("open:" + d.matter, JSON.stringify(tabs));
  }, [tabs, d.matter]);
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
  useEffect(() => {
    document
      .querySelector('.inspectorTabs [aria-selected="true"]')
      ?.scrollIntoView({ inline: "nearest", block: "nearest" });
  }, [right]);
  const comments = useComments(
    binary ? null : ed,
    d,
    right === "Comentarios",
    showComments,
    () => panel(""),
  );

  const baseline = baselineOf(d);
  const tracked =
    historyMode && baseline && right === "Comentarios"
      ? diffWordsWithSpace(baseline.text, d.text || "", {
          timeout: 100,
          maxEditLength: 5000,
        })
      : null;
  function tracking() {
    if (historyMode) {
      showComments();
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
    showComments();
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
  function resize(side: string, start: number, size: number) {
    const el = ref.current!;
    const move = (e: PointerEvent) =>
      el.style.setProperty(
        "--" + side,
        Math.max(
          170,
          Math.min(
            580,
            size + (e.clientX - start) * (side === "outline" ? 1 : -1),
          ),
        ) + "px",
      );
    const stop = () => {
      window.removeEventListener("pointermove", move);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", stop, { once: true });
  }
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
  const configuring = right === "Configurar página";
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
    if (configuring)
      document
        .querySelector<HTMLButtonElement>(
          '.studioHeader [aria-label="Archivo"]',
        )
        ?.focus();
  }
  const error = useStateDB()?.error;
  const ribbon = useRibbon(
    !binary && !concentration && mode === "Redactar" && editing ? ed : null,
    p.pinRibbon === "yes",
  );
  const tools = ed && (
    <Toolbar
      ed={ed}
      section={ribbon.tab}
      insertField={() => {
        ed.view.focus();
        pickField({ at: ed.state.selection.from });
      }}
    />
  );
  const pending = pendingFields(d);
  function switchMode(value: Mode) {
    if (!ed || p.role === "Lector") return;
    revision?.close();
    setMode(value);
    ed.setEditable(value !== "Leer", false);
    if (value === "Revisar") showComments();
    else if (right === "Formato" && value === "Leer") panel("");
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
      : showPanel(editing && !binary ? "Formato" : "Datos");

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
    add("Modo", "Redactar", () => switchMode("Redactar"), {
      disabled: p.role === "Lector",
    });
    add("Modo", "Revisar", () => switchMode("Revisar"), {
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
    add("Formato", "Panel de formato", () => showPanel("Formato"), {
      disabled: !write,
      keywords: "fuente párrafo estilos contrato cifras plazos",
    });
    add(
      "Formato",
      ribbon.tab ? "Ocultar cinta de opciones" : "Mostrar cinta de opciones",
      () =>
        document
          .querySelector<HTMLElement>(".ribbonNav button:last-child")
          ?.click(),
      {
        disabled: !write,
        keywords: "herramientas insertar tabla disposición vista",
        shortcut: "Ctrl F1",
      },
    );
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
    add("Documento", "Datos del documento", () => showPanel("Datos"), {
      keywords: "campos",
    });
    add("Documento", "Fuentes del expediente", () => showPanel("Fuentes"), {
      keywords: "documentos anexos explorar importar",
    });
    add("Documento", "Historial de versiones", () => showPanel("Versiones"));
    add("Documento", "Entrega", () => showPanel("Entrega"), {
      keywords: "descargar word pdf imprimir exportar",
    });
    add("Documento", "Vista previa de impresión", () => views.openPreview(), {
      keywords: "pdf páginas",
    });
    add(
      "Documento",
      "Configurar página",
      () => showPanel("Configurar página"),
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
  return (
    <>
      <header className="studioHeader">
        <div className="documentStart">
          {!binary && (
            <Btn
              label={outline ? "Ocultar esquema" : "Mostrar esquema"}
              aria-pressed={outline}
              onClick={() => {
                if (!outline && (compact || innerWidth < 1200)) panel("");
                showOutline(!outline);
              }}
            >
              <PanelLeft />
            </Btn>
          )}
          <div className="documentTitle">
            <A to={matter ? "/cases/" + matter.id : "/library"}>
              {matter ? matter.folio || "Expediente" : "Biblioteca"}
            </A>
            <h1 title={d.name}>{d.name}</h1>
          </div>
          {!binary && ed && (
            <EditorMenu title="Archivo" icon={<Ellipsis />}>
              <A to="/studio">Volver a Estudio</A>
              <Btn
                disabled={!canConfigure}
                onClick={() => showPanel("Configurar página")}
              >
                Configurar página
              </Btn>
              <Btn
                disabled={historyMode || p.role === "Lector" || !ed}
                onClick={async () => {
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
                }}
              >
                Guardar como plantilla
              </Btn>
              <A to="/templates">Usar plantilla</A>
            </EditorMenu>
          )}
        </div>
        {!binary && (
          <ModeSwitch
            mode={mode}
            set={switchMode}
            locked={p.role === "Lector"}
          />
        )}
        {!binary && ed && editing && mode === "Redactar" && (
          <div className="writingBar">
            {!ribbon.tab && tools}
            {ribbon.nav}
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
        <div className="flex">
          {ed && !binary && (
            <Btn
              label="Buscar una acción"
              title="Buscar una acción (Ctrl/⌘ K)"
              aria-keyshortcuts="Control+K Meta+K"
              onClick={() => setPalette(true)}
            >
              <CommandIcon />
            </Btn>
          )}
          <Btn
            label="Panel del documento"
            aria-pressed={!!right}
            className={comments.hasDraft ? "hasDraft" : undefined}
            onClick={toggleInspector}
          >
            <PanelRight />
          </Btn>
          {matter && (
            <Btn
              label="Compartir"
              disabled={historyMode || pending || p.role === "Lector"}
              onClick={() => open("share", { matter: d.matter, parent: d.id })}
            >
              <Share2 />
            </Btn>
          )}
          {!binary && (
            <Btn
              className="focusToggle"
              label="Concentración"
              onClick={() => concentrate(true)}
            >
              <Maximize2 />
            </Btn>
          )}
        </div>
      </header>
      {ed && !binary && mode === "Revisar" && (
        <div
          className="reviewBar"
          role="group"
          aria-label="Herramientas de revisión"
        >
          <Btn onClick={() => comments.begin()}>
            <MessageSquareText />
            Comentar
          </Btn>
          <Btn
            title="Selecciona un fragmento con un solo formato para sugerir un cambio"
            disabled={historyMode || ed.state.selection.empty}
            onClick={() => comments.begin(true)}
          >
            <FilePenLine />
            Sugerir
          </Btn>
          <Btn onClick={tracking} aria-pressed={historyMode}>
            <ScanText />
            {historyMode ? "Ver seguimiento" : "Registrar cambios"}
          </Btn>
          <Btn onClick={() => inspect("compare", undefined, [d.id])}>
            <GitCompare />
            Cotejar
          </Btn>
        </div>
      )}
      {ribbon.tab && (
        <RibbonPanel tab={ribbon.tab} key={ribbon.tab}>
          {ribbon.tab === "Disposición" ? (
            <LayoutInfo
              paper={d.paper}
              configure={() => showPanel("Configurar página")}
              disabled={!canConfigure}
            />
          ) : ribbon.tab === "Vista" ? (
            views.options
          ) : (
            tools
          )}
        </RibbonPanel>
      )}
      <div
        className="desk"
        data-workspace={!binary && !concentration}
        data-reading={mode === "Leer"}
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
            target.closest(".dock") &&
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
              : document.querySelector(".studioHeader .toolbar, .ribbonTabs");
            group
              ?.querySelector<HTMLElement>(
                "button:not(:disabled):not([tabindex='-1'])",
              )
              ?.focus();
          }
        }}
      >
        {ed && outline && !concentration && !binary && (
          <div className="outline dock" data-edge="start">
            <div className="dockGrip" aria-hidden="true" />
            <DocumentMap
              review={reviewClauses}
              notes={d.notes || []}
              activate={comments.activate}
              comment={ed.isEditable ? () => comments.begin() : undefined}
              ed={ed}
              blocks={blocks}
              close={settle}
              hide={() => showOutline(false)}
            />
            <div
              className="handle"
              onPointerDown={(e) =>
                resize(
                  "outline",
                  e.clientX,
                  e.currentTarget.parentElement!.offsetWidth,
                )
              }
            />
          </div>
        )}
        <div className="editing">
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

          <div className="tabs">
            {tabs.map(
              (t) =>
                files.some((file) => file.id === t) && (
                  <div key={t} className="start">
                    <A
                      className={t === d.id ? "active" : ""}
                      to={"/studio/" + t}
                    >
                      {get(t)?.name}
                    </A>
                    <Btn
                      label="Cerrar pestaña"
                      onClick={() => {
                        const next = tabs.filter(
                          (i) => i !== t && files.some((file) => file.id === i),
                        );
                        setTabs(next);
                        sessionStorage.setItem(
                          "open:" + d.matter,
                          JSON.stringify(next),
                        );
                        if (t === d.id)
                          go(
                            next.length ? "/studio/" + next.at(-1) : "/studio",
                          );
                      }}
                    >
                      <X />
                    </Btn>
                  </div>
                ),
            )}
          </div>
          {binary ? (
            <Viewer d={d} />
          ) : (
            ed && (
              <>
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
                {!pending && <style media="print">{printStyle(d.paper)}</style>}
                <div
                  className="canvas"
                  onInputCapture={ribbon.dismiss}
                  ref={canvas}
                  data-continuous={views.continuous}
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
                    ribbon.dismiss();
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
                      {mode === "Redactar" && <Format ed={ed} />}
                      <Btn
                        disabled={!ed.isEditable}
                        label="Comentar"
                        onClick={() => comments.begin()}
                      >
                        <MessageSquarePlus />
                      </Btn>
                      {mode === "Revisar" && (
                        <Btn
                          label="Proponer cambio"
                          disabled={historyMode}
                          onClick={() => comments.begin(true)}
                        >
                          <FilePenLine />
                        </Btn>
                      )}
                      {editing && (
                        <Btn
                          label="Editar con el agente"
                          className="selectionAgent"
                          onClick={() => begin()}
                        >
                          Agente
                        </Btn>
                      )}
                    </BubbleMenu>
                  </div>
                </div>
              </>
            )
          )}

          <Chat
            studio={{
              passage:
                // The agent never reads text somebody struck.
                ed && !binary && !marked ? (
                  <AgentPassage
                    ed={ed}
                    blocks={blocks}
                    edit={ed.isEditable ? () => begin() : undefined}
                    comment={ed.isEditable ? () => comments.begin() : undefined}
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
          {ed && !binary && (
            <div className="between status">
              <EditorMenu title="Atajos de escritura" icon={<Keyboard />}>
                <div className="stack shortcutList">
                  <b>Atajos de escritura</b>
                  <div className="between">
                    Buscar una acción <kbd>Ctrl/⌘ K</kbd>
                  </div>
                  <div className="between">
                    Insertar campo <kbd>@</kbd>
                  </div>
                  <div className="between">
                    Agente en línea vacía <kbd>/</kbd>
                  </div>
                  <div className="between">
                    Editar con el agente <kbd>Ctrl/⌘ J</kbd>
                  </div>
                  <div className="between">
                    Comentar selección <kbd>Ctrl/⌘ Alt M</kbd>
                  </div>
                  <div className="between">
                    Ir a herramientas <kbd>Alt F10</kbd>
                  </div>
                  <div className="between">
                    Alternar cinta <kbd>Ctrl F1</kbd>
                  </div>
                </div>
              </EditorMenu>
              <small>
                {historyMode && "Seguimiento activo · "}
                {ed.getText().trim().split(/\s+/).length} palabras · v
                {(d.versions?.length || 0) + 1}
              </small>
              <small
                className="saveState"
                role="status"
                aria-label="Estado de guardado"
                data-error={!!error}
              >
                {error
                  ? "Sin guardar"
                  : p.role === "Lector"
                    ? "Solo lectura"
                    : "Guardado local"}
              </small>
              {views.controls}
            </div>
          )}
        </div>
        {(outline || right) && compact && (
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
        {right && (
          <aside
            className="inspector dock"
            aria-label="Panel del documento"
            data-edge="end"
            data-paper={configuring}
            onKeyDown={(e) => {
              if (
                configuring &&
                e.key === "Escape" &&
                !e.nativeEvent.isComposing
              ) {
                e.stopPropagation();
                closeInspector();
              }
            }}
            data-comments={right === "Comentarios"}
            data-reference-panel={right === "Consultar documento"}
          >
            <div className="dockGrip" aria-hidden="true" />
            <div
              className="handle"
              onPointerDown={(e) =>
                resize(
                  "inspector",
                  e.clientX,
                  e.currentTarget.parentElement!.offsetWidth,
                )
              }
            />
            <div className="between modes">
              <div
                className="segmented inspectorTabs"
                role="tablist"
                aria-label="Secciones del panel"
                onKeyDown={(e) => {
                  const visible = inspectorTabs.filter(
                    (t) =>
                      (t !== "Formato" || (editing && !binary)) &&
                      (!binary ||
                        ["Comentarios", "Fuentes", "Versiones"].includes(t)),
                  );
                  const step = (
                    { ArrowLeft: -1, ArrowRight: 1 } as Record<string, number>
                  )[e.key];
                  if (!step) return;
                  e.preventDefault();
                  const at = visible.indexOf(right as never);
                  const next =
                    visible[
                      (Math.max(at, 0) + step + visible.length) % visible.length
                    ];
                  panel(next);
                  requestAnimationFrame(() =>
                    document
                      .querySelector<HTMLElement>(
                        '.inspectorTabs [aria-selected="true"]',
                      )
                      ?.focus(),
                  );
                }}
              >
                {inspectorTabs
                  .filter(
                    (t) =>
                      (t !== "Formato" || (editing && !binary)) &&
                      (!binary ||
                        ["Comentarios", "Fuentes", "Versiones"].includes(t)),
                  )
                  .map((t) => (
                    <Btn
                      key={t}
                      role="tab"
                      aria-selected={right === t}
                      data-count={
                        t === "Comentarios"
                          ? d.notes?.filter((n) => !n.done).length || undefined
                          : undefined
                      }
                      onClick={() => panel(t)}
                    >
                      {t}
                    </Btn>
                  ))}
              </div>
              <Btn label="Cerrar panel" onClick={closeInspector}>
                <X />
              </Btn>
            </div>
            <div className="stack pad scroll" role="tabpanel">
              {configuring && (
                <PaperSettings
                  doc={d}
                  enabled={canConfigure}
                  close={closeInspector}
                />
              )}
              {right === "Formato" && ed && !binary && (
                <FormatDesk
                  blocks={blocks}
                  annotate={() => comments.begin()}
                  document={d}
                  ed={ed}
                  jumped={settle}
                />
              )}
              {right === "Datos" && ed && !binary && (
                <DataPanel
                  ed={ed}
                  edit={(at, f) => {
                    settle();
                    pickField({ at, edit: f });
                  }}
                  insert={() => {
                    settle();
                    ed.view.focus();
                    pickField({ at: ed.state.selection.from });
                  }}
                />
              )}
              {right === "Fuentes" && (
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
              {right === "Entrega" && ed && !binary && (
                <DeliveryPanel
                  doc={d}
                  ed={ed}
                  blocked={
                    error
                      ? "Reintenta el guardado antes de continuar."
                      : historyMode
                        ? "Finaliza el seguimiento."
                        : revision
                          ? "Termina la propuesta pendiente."
                          : ""
                  }
                  show={showPanel}
                  preview={() => {
                    settle();
                    views.openPreview();
                  }}
                  read={
                    p.role === "Lector"
                      ? undefined
                      : () => {
                          settle();
                          switchMode(ed.isEditable ? "Leer" : "Redactar");
                        }
                  }
                />
              )}
              {right === "Consultar documento" &&
                (active ? (
                  <>
                    <b>{active.name}</b>
                    <DocumentReader key={active.id} doc={active} expand />
                  </>
                ) : (
                  <p>El documento ya no está disponible.</p>
                ))}
              {right === "Versiones" && ed && !binary && (
                <VersionHistory
                  ed={ed}
                  doc={d}
                  save={version}
                  tracking={historyMode}
                />
              )}
              {right === "Versiones" && binary && (
                <p>
                  El historial solo está disponible en documentos editables.
                </p>
              )}
              {right === "Comentarios" && (
                <>
                  {(historyMode || marked) && (
                    <article className="stack">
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
                        ) || "Abre el comparador para revisar el documento."}
                      </p>
                      <Btn
                        className="outline"
                        disabled={!ed?.isEditable}
                        onClick={() => endTracking(true)}
                      >
                        Aceptar todos
                      </Btn>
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
                  {comments.rail}
                </>
              )}
            </div>
          </aside>
        )}
      </div>
      <CommandPalette
        commands={commands}
        open={palette}
        close={() => setPalette(false)}
      />
    </>
  );
}
