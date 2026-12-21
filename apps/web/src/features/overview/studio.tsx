import { Workbench, stageNames, type Stage } from "./workbench";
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
import { useView } from "./view";
import { useStateDB, inspect, askText, save } from "./store";
import { diffWordsWithSpace } from "diff";
import { useState, useMemo, useEffect, useLayoutEffect, useRef } from "react";
import { EditorContent, useEditor, type Editor } from "@tiptap/react";
import { Selection } from "@tiptap/pm/state";
import { BubbleMenu } from "@tiptap/react/menus";
import {
  Maximize2,
  SlidersHorizontal,
  PencilLine,
  BookOpenCheck,
  GitCompare,
  ScanText,
  MessageSquareText,
  FilePenLine,
  Minimize2,
  Keyboard,
  MessageSquarePlus,
  PanelLeft,
  ListTree,
  FileCog,
  Ellipsis,
  Plus,
  Upload,
  Share2,
  X,
  History,
  BookOpen,
} from "lucide-react";
import { useApp, go, open, update, visit, toast } from "./store";
import { DeliveryMenu } from "./delivery";
import { VersionHistory } from "./version-history";
import { snapshot, row, type EntityOf } from "./model";
import { plain, importFiles } from "./files";
import { A, Btn } from "./ui";
import { extensions } from "./extensions";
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
  const [concentration, focusMode] = useState(false);
  const [left, explore] = useState(false),
    [right, panel] = useState(""),
    [mode, setMode] = useState(p.role === "Lector" ? "Lectura" : "Edición"),
    [source, show] = useState("");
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
  const editWithAgent = useRef<(slash?: boolean) => boolean>(() => false);
  const ed = useEditor(
    {
      extensions: [...extensions, commentAnchors, revisionMarks],
      content: d.json || plain(d.text || d.name),
      editable: mode === "Edición",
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
          text: editor.getText({ blockSeparator: "\n" }),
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
    fontFamily: p.font || "Georgia",
    fontSize: Number(p.size || 16) + "px",
  });
  function showComments() {
    focusMode(false);
    explore(false);
    panel("Comentarios");
  }
  const comments = useComments(
    binary ? null : ed,
    d,
    right === "Comentarios",
    showComments,
    () => panel(""),
  );

  const baseline = d.versions?.at(-1);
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
  function endTracking(accepted: boolean) {
    if (!baseline || !ed?.isEditable) return;
    if (!accepted)
      ed.commands.setContent(baseline.json || plain(baseline.text));
    update(
      d.id,
      {
        tag: "",
        versions: [
          ...(d.versions || []),
          snapshot(
            d,
            p.name,
            accepted ? "Cambios aceptados" : "Antes de rechazar cambios",
          ),
        ],
      },
      accepted ? "Cambios aceptados" : "Original restaurado",
    );
    track(false);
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
            size + (e.clientX - start) * (side === "explorer" ? 1 : -1),
          ),
        ) + "px",
      );
    const stop = () => {
      window.removeEventListener("pointermove", move);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", stop, { once: true });
  }
  const newDoc = () => open("edit", { kind: "doc", matter: d.matter });
  const others = files.filter((f) => f.id !== d.id);
  const active = others.find((f) => f.id === source);

  const reviewDialog = useRef<HTMLDialogElement>(null);
  const tree = ed?.state.doc;
  const blocks = useMemo(
    () => (tree && !binary ? structure(tree, d.name) : []),
    [tree, binary, d.name],
  );
  const headings = blocks.filter((b) => b.level);
  const [format, setFormat] = useView<boolean>("formatDesk", true);
  const [compactFormat, setCompactFormat] = useState(false);
  const [map, setMap] = useView<boolean>("map", true);
  const [stage, setStage] = useView<Stage>("stage", "Escribir");
  const [compactNav, setCompactNav] = useState(false);
  const [mobileTools, setMobileTools] = useState(false);
  useEffect(() => {
    const media = window.matchMedia(
      "(max-width: 900px) and (min-height: 540px)",
    );
    const mobile = window.matchMedia("(max-width: 900px)");
    const sync = () => {
      setCompactNav(media.matches);
      setMobileTools(mobile.matches);
    };
    sync();
    media.addEventListener("change", sync);
    mobile.addEventListener("change", sync);
    return () => {
      media.removeEventListener("change", sync);
      mobile.removeEventListener("change", sync);
    };
  }, []);
  const [drawer, openDrawer] = useState(false);
  const mapVisible = !left && !right && !concentration && !binary;
  function togglePanel(name: string) {
    explore(false);
    panel(right === name ? "" : name);
  }
  const configuring = right === "Configurar página";
  const canConfigure = !!ed?.isEditable && !historyMode && p.role !== "Lector";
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
    !binary && !concentration && mode === "Edición" && p.role !== "Lector"
      ? ed
      : null,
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
  function switchMode(value: string) {
    if (!ed || p.role === "Lector") return;
    revision?.close();
    setMode(value);
    ed.setEditable(value === "Edición", false);
  }
  function concentrate(active: boolean) {
    focusMode(active);
    ed?.commands.focus();
  }
  let documentMenu = null;
  if (ed) {
    const actions = [
      { label: "Ver comentarios", run: showComments },
      {
        label: "Historial de versiones",
        run: () => {
          explore(false);
          panel("Versiones");
        },
      },
      {
        label: "Explorar documentos del expediente",
        run: () => {
          panel("");
          explore(true);
        },
      },
      { label: "Concentración", run: () => concentrate(true) },
      {
        label: "Consultar al agente",
        run: () =>
          document
            .querySelector<HTMLTextAreaElement>(".studioAgent textarea")
            ?.focus(),
      },
    ];
    const editing = [
      ...(ed.isEditable
        ? [
            {
              label: "Comentar selección",
              run: () => comments.begin(),
            },
            { label: "Editar con el agente", run: () => begin() },
            ...(!ed.state.selection.empty &&
            d.matter &&
            others.some((f) => f.text?.trim())
              ? [
                  {
                    label: "Comparar selección con anexo u otro documento",
                    run: () => begin(false, true),
                  },
                ]
              : []),
          ]
        : []),
    ];
    const stages = [
      ...(mapVisible
        ? stageNames.map((name) => ({
            label: "Ir a etapa · " + name,
            run: () => {
              setCompactFormat(false);
              setMap(true);
              setStage(name);
              openDrawer(window.innerWidth < 1200);
            },
          }))
        : []),
    ];
    const sections = headings.map((h) => ({
      label: h.text,
      run: () => {
        openDrawer(false);
        setCompactFormat(false);
        ed.commands.setTextSelection(h.at);
        ed.view.focus();
        ed.commands.scrollIntoView();
      },
    }));
    const entries = (items: { label: string; run: () => void }[]) =>
      items.map((item, index) => (
        <Btn key={index} onClick={item.run}>
          {item.label}
        </Btn>
      ));
    documentMenu = (
      <EditorMenu
        title="Herramientas del documento"
        triggerClass={mobileTools ? "mobileTools" : "documentTools"}
        icon={<FileCog />}
      >
        {entries(editing)}
        {sections.length > 0 && (
          <details className="documentGroup">
            <summary>Ir a una cláusula</summary>
            {entries(sections)}
          </details>
        )}
        {stages.length > 0 && (
          <details className="documentGroup">
            <summary>Cambiar de etapa</summary>
            {entries(stages)}
          </details>
        )}
        <details className="documentGroup">
          <summary>Documento y versiones</summary>
          <Btn onClick={() => reviewDialog.current?.showModal()}>
            Revisión por cláusulas
          </Btn>
          {entries(actions)}
        </details>
      </EditorMenu>
    );
  }
  return (
    <>
      <header className="studioHeader">
        <div className="documentStart">
          <Btn
            label="Explorador"
            aria-pressed={left}
            onClick={() => {
              panel("");
              explore(!left);
            }}
          >
            <PanelLeft />
          </Btn>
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
                onClick={() => togglePanel("Configurar página")}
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
                  const json = templateSource(ed.getJSON());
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
              <select
                aria-label="Modo de edición"
                value={mode}
                disabled={p.role === "Lector"}
                onChange={(e) => switchMode(e.target.value)}
              >
                <option>Lectura</option>
                <option>Edición</option>
              </select>
              <Btn
                disabled={!ed.isEditable}
                aria-pressed={historyMode}
                onClick={tracking}
              >
                Control de cambios
              </Btn>
              <Btn
                disabled={!ed.isEditable || historyMode}
                onClick={() => comments.begin(true)}
              >
                Proponer cambio
              </Btn>
              <Btn onClick={() => inspect("compare", undefined, [d.id])}>
                Comparar con otro documento
              </Btn>
            </EditorMenu>
          )}
        </div>
        {!binary && ed && (
          <div className="writingBar">
            {mode !== "Edición" && <small>{mode}</small>}
            {mode === "Edición" && p.role !== "Lector" && (
              <>
                {!ribbon.tab && tools}
                {ribbon.nav}
              </>
            )}
          </div>
        )}
        {ed && !binary && (
          <>
            <ClauseReview
              dialog={reviewDialog}
              blocks={blocks}
              editable={ed.isEditable}
              go={(b, comment) => {
                openDrawer(false);
                setCompactFormat(false);
                ed.commands.setTextSelection({ from: b.at, to: b.end });
                ed.view.focus();
                ed.commands.scrollIntoView();
                if (comment) comments.begin();
              }}
            />
            {!mobileTools && documentMenu}
          </>
        )}
        <div className="flex">
          <Btn
            label="Comentarios"
            className={comments.hasDraft ? "hasDraft" : undefined}
            aria-pressed={right === "Comentarios"}
            onClick={() => togglePanel("Comentarios")}
          >
            <MessageSquarePlus />
          </Btn>
          {!binary && (
            <Btn
              label="Historial de versiones"
              aria-pressed={right === "Versiones"}
              onClick={() => togglePanel("Versiones")}
            >
              <History />
            </Btn>
          )}
          <DeliveryMenu d={d} studio />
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
            <Btn label="Concentración" onClick={() => concentrate(true)}>
              <Maximize2 />
            </Btn>
          )}
        </div>
      </header>
      {ribbon.tab && (
        <RibbonPanel tab={ribbon.tab} key={ribbon.tab}>
          {ribbon.tab === "Disposición" ? (
            <LayoutInfo
              paper={d.paper}
              configure={() => togglePanel("Configurar página")}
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
        data-format={format}
        data-format-drawer={compactFormat}
        data-reading={mode === "Lectura"}
        ref={ref}
        data-concentration={concentration}
        data-revision={!!revision}
        onKeyDown={(e) => {
          if (
            e.nativeEvent.isComposing ||
            document.querySelector("dialog[open],:popover-open")
          )
            return;
          if (e.key === "Escape" && concentration && !field && !revision) {
            e.preventDefault();
            concentrate(false);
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
        {left && (
          <aside className="explorer stack">
            <div className="between">
              <b>Documentos</b>
              <Btn label="Ocultar explorador" onClick={() => explore(false)}>
                <X />
              </Btn>
            </div>
            {matter && (
              <div style={{ overflowWrap: "anywhere" }}>
                <small>{matter.folio} · </small>
                <A to={"/cases/" + matter.id}>{matter.name}</A>
              </div>
            )}
            {p.role !== "Lector" && (
              <>
                <Btn className="start" onClick={newDoc}>
                  <Plus /> Nuevo documento
                </Btn>
                <label className="outline upload">
                  <Upload />
                  Importar documentos
                  <input
                    type="file"
                    multiple
                    accept=".pdf,.docx,.txt,.md,.png,.jpg,.jpeg"
                    onChange={(e) => {
                      void importFiles(
                        Array.from(e.target.files || []),
                        d.matter,
                      );
                      e.target.value = "";
                    }}
                  />
                </label>
                <small>
                  PDF, Word (.docx), texto, Markdown o imágenes JPG y PNG · 20
                  MB por archivo
                </small>
              </>
            )}
            <strong>
              {matter ? "Otros documentos del expediente" : "Sin expediente"}
            </strong>
            {!others.length && <small>No hay otros documentos.</small>}
            {others.map((f) => (
              <div className="explorerRow" key={f.id}>
                <button
                  draggable
                  onDragStart={(e) => e.dataTransfer.setData("doc", f.id)}
                  onClick={() => visit(f)}
                >
                  {f.name}
                </button>
                <Btn
                  label={"Consultar documento: " + f.name}
                  onClick={() => {
                    show(f.id);
                    panel("Consultar documento");
                    explore(false);
                  }}
                >
                  <BookOpen />
                </Btn>
              </div>
            ))}
            {!binary && (
              <>
                <strong>Índice del documento</strong>
                {!headings.length && (
                  <small>
                    Usa títulos o encabezados como «PRIMERA. Objeto» para
                    navegar por cláusula.
                  </small>
                )}
                {headings.map((h) => (
                  <Btn
                    key={h.at}
                    className="outlineTarget"
                    style={{ paddingLeft: 8 + 8 * (h.level - 1) }}
                    onClick={() => {
                      if (window.matchMedia("(max-width:1150px)").matches)
                        explore(false);
                      ed?.chain()
                        .focus()
                        .setTextSelection(h.at)
                        .scrollIntoView()
                        .run();
                    }}
                  >
                    {h.text}
                  </Btn>
                ))}
              </>
            )}
            <div
              className="handle"
              onPointerDown={(e) =>
                resize(
                  "explorer",
                  e.clientX,
                  e.currentTarget.parentElement!.offsetWidth,
                )
              }
            />
          </aside>
        )}
        {ed && mapVisible && (
          <div
            className="mapDock"
            data-stage={stage}
            data-open={map}
            data-drawer={drawer}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                openDrawer(false);
                ed.view.focus();
              }
            }}
          >
            <Btn
              className="mapSwitch"
              label={map ? "Ocultar índice" : "Mostrar índice"}
              aria-expanded={map}
              onClick={() => setMap(!map)}
            >
              <ListTree />
            </Btn>
            <Btn
              className="mapMobile"
              label={
                stage === "Escribir"
                  ? "Índice del texto y etapas"
                  : stage + " · Etapas del documento"
              }
              aria-expanded={drawer}
              onClick={() => {
                setCompactFormat(false);
                openDrawer(!drawer);
              }}
            >
              <ListTree />{" "}
              {compactNav
                ? stage === "Escribir"
                  ? "Índice"
                  : stage
                : stage === "Escribir"
                  ? "Índice del texto y etapas"
                  : stage + " · Etapas"}{" "}
              {drawer && !compactNav && <X />}
            </Btn>
            {ed.isEditable && (
              <Btn
                className="mobileFormat"
                aria-expanded={compactFormat}
                onClick={() => {
                  openDrawer(false);
                  setCompactFormat(!compactFormat);
                }}
              >
                <SlidersHorizontal />
                Formato
              </Btn>
            )}
            {mobileTools && documentMenu}
            {compactNav && !revision && headings.length > 0 && (
              <SectionBar
                ed={ed}
                headings={headings}
                close={() => openDrawer(false)}
              />
            )}
            <Workbench
              activate={comments.activate}
              preview={views.openPreview}
              stage={stage}
              set={setStage}
              doc={d}
              ed={ed}
              others={others}
              close={() => openDrawer(false)}
              source={(id) => {
                show(id);
                panel("Consultar documento");
              }}
              panel={(name) => {
                openDrawer(false);
                panel(name);
              }}
              edit={(at, edit) => pickField({ at, edit })}
              insert={() => {
                ed.view.focus();
                pickField({ at: ed.state.selection.from });
              }}
              read={
                p.role === "Lector"
                  ? undefined
                  : () => switchMode(ed.isEditable ? "Lectura" : "Edición")
              }
              review={() => reviewDialog.current?.showModal()}
              save={() => {
                openDrawer(false);
                panel("Versiones");
                requestAnimationFrame(() =>
                  document
                    .querySelector<HTMLInputElement>(".versionHistory input")
                    ?.focus(),
                );
              }}
              blocked={
                error
                  ? "Reintenta el guardado antes de continuar."
                  : historyMode
                    ? "Finaliza el seguimiento."
                    : revision
                      ? "Termina la propuesta pendiente."
                      : ""
              }
            >
              <DocumentMap
                review={() => reviewDialog.current?.showModal()}
                notes={d.notes || []}
                activate={comments.activate}
                comment={ed.isEditable ? () => comments.begin() : undefined}
                ed={ed}
                blocks={blocks}
                close={() => openDrawer(false)}
              />
            </Workbench>
          </div>
        )}
        <div className="editing">
          {!compactNav &&
            mapVisible &&
            ed &&
            headings.length > 0 &&
            !revision && <SectionBar ed={ed} headings={headings} />}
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
                {mode === "Edición" && p.role !== "Lector" && (
                  <>
                    {field && (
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
                  </>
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
                  <div className="sheet" style={views.style}>
                    <EditorContent editor={ed} />
                    <BubbleMenu
                      editor={ed}
                      className="bubble"
                      role="group"
                      aria-label="Formato de selección"
                      options={selectionPosition}
                    >
                      {mode === "Edición" && <Format ed={ed} />}
                      <Btn
                        disabled={!ed.isEditable}
                        label="Comentar"
                        onClick={() => comments.begin()}
                      >
                        <MessageSquarePlus />
                      </Btn>
                      {mode === "Edición" && (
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
                ed && !binary ? (
                  <AgentPassage
                    ed={ed}
                    blocks={blocks}
                    edit={ed.isEditable ? () => begin() : undefined}
                    comment={ed.isEditable ? () => comments.begin() : undefined}
                  />
                ) : null,
              revision,
              begin:
                !binary && mode === "Edición" && p.role !== "Lector"
                  ? () => begin()
                  : undefined,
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
        {mapVisible && ed?.isEditable && !ribbon.tab && (
          <FormatDesk
            blocks={blocks}
            annotate={() => comments.begin()}
            document={d}
            headings={headings}
            ed={ed}
            close={() => {
              setFormat(false);
              ed.view.focus();
            }}
            closeSmall={() => {
              setCompactFormat(false);
              ed.view.focus();
            }}
          />
        )}
        {ed && !binary && !concentration && !ribbon.tab && (
          <div
            className="documentActions"
            role="group"
            aria-label="Trabajo con el documento"
          >
            {mapVisible && ed.isEditable && (
              <Btn
                className="formatToggle"
                label="Panel de formato"
                aria-pressed={format}
                onClick={() => setFormat(!format)}
              >
                <SlidersHorizontal />
                Formato
              </Btn>
            )}
            <div className="modePair">
              {p.role !== "Lector" && (
                <Btn
                  aria-pressed={mode === "Edición"}
                  onClick={() => switchMode("Edición")}
                >
                  <PencilLine />
                  Redactar
                </Btn>
              )}
              <Btn
                aria-pressed={mode === "Lectura"}
                disabled={p.role === "Lector"}
                onClick={() => switchMode("Lectura")}
              >
                <BookOpenCheck />
                Leer
              </Btn>
            </div>
            {ed.isEditable && (
              <>
                <Btn onClick={() => comments.begin()}>
                  <MessageSquareText />
                  Anotar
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
              </>
            )}
            <Btn onClick={() => inspect("compare", undefined, [d.id])}>
              <GitCompare />
              Cotejar
            </Btn>
          </div>
        )}
        {right && (
          <aside
            className="inspector"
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
              <b>{right}</b>
              <Btn label="Cerrar panel" onClick={closeInspector}>
                <X />
              </Btn>
            </div>
            <div className="stack pad scroll">
              {configuring && (
                <PaperSettings
                  doc={d}
                  enabled={canConfigure}
                  close={closeInspector}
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
                  {historyMode && (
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
                      <Btn
                        onClick={() =>
                          inspect("compare", undefined, [
                            d.id,
                            d.id,
                            String((d.versions?.length || 1) - 1),
                          ])
                        }
                      >
                        Revisar uno a uno
                      </Btn>
                    </article>
                  )}
                  {comments.rail}
                </>
              )}
            </div>
          </aside>
        )}
      </div>
    </>
  );
}

function SectionBar({
  close,
  ed,
  headings,
}: {
  ed: Editor;
  headings: ReturnType<typeof structure>;
  close?: () => void;
}) {
  const index = headings.findLastIndex((h) => h.at <= ed.state.selection.from);
  function move(i: number) {
    close?.();
    const item = headings[i];
    if (item)
      ed.chain().focus().setTextSelection(item.at).scrollIntoView().run();
  }
  return (
    <div className="sectionBar">
      <span>
        {index < 0 ? "Inicio" : String(index + 1).padStart(2, "0")} /{" "}
        {headings.length}
      </span>
      <select
        aria-label="Ir a apartado"
        value={index}
        onChange={(e) => move(Number(e.target.value))}
      >
        <option value={-1} disabled>
          Ir a una cláusula
        </option>
        {headings.map((h, i) => (
          <option key={h.at} value={i}>
            {h.text}
          </option>
        ))}
      </select>
      <Btn
        label="Retroceder un apartado"
        disabled={index < 1}
        onClick={() => move(index - 1)}
      >
        ↑
      </Btn>
      <Btn
        label="Avanzar un apartado"
        disabled={index === headings.length - 1}
        onClick={() => move(index + 1)}
      >
        ↓
      </Btn>
    </div>
  );
}
