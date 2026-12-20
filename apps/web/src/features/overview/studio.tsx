import { useView } from "./view";
import { inspect, askText, save } from "./store";
import { diffWordsWithSpace } from "diff";
import { useState, useEffect, useLayoutEffect, useRef } from "react";
import { EditorContent, useEditor, type Editor } from "@tiptap/react";
import { BubbleMenu } from "@tiptap/react/menus";
import {
  Maximize2,
  Minimize2,
  Keyboard,
  MessageSquarePlus,
  PanelLeft,
  Ellipsis,
  Plus,
  Upload,
  Share2,
  X,
  History,
  BookOpen,
  Check,
} from "lucide-react";
import { useApp, go, open, update, visit, toast } from "./store";
import { DeliveryMenu, isBinary } from "./delivery";
import { VersionHistory } from "./version-history";
import { fold, snapshot, row, type Note, type Item } from "./model";
import { plain, original, importFiles } from "./files";
import { A, Btn, Header, Rows, Empty, Find } from "./ui";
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
function Viewer({ d }: { d: Item }) {
  const [url, set] = useState("");
  useEffect(() => {
    let link = "",
      live = true;
    original(d.file!)
      .then((file) => {
        if (live) {
          link = URL.createObjectURL(file);
          set(link);
        }
      })
      .catch(() => toast("No se pudo abrir el archivo"));
    return () => {
      live = false;
      URL.revokeObjectURL(link);
    };
  }, [d.file]);
  return url ? (
    <iframe className="viewer" src={url} title={d.name} />
  ) : (
    <Empty>No se pudo cargar la vista previa. Descarga el original.</Empty>
  );
}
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
  const { current, list, get, editorRevision, p } = useApp();
  const [q, set] = useView<string>("search", "");
  const matches = (d: Item) =>
    fold([d.name, d.folio, get(d.matter)?.name, d.text].join(" ")).includes(
      fold(q.trim()),
    );
  const find = <Find hint="Buscar en Estudio" value={q} set={set} />;
  if (!current || current.trash)
    return (
      <>
        <Header title="Estudio">
          <A to="/templates">Usar plantilla</A>
          <Btn
            className="primary"
            onClick={() => open("edit", { kind: "doc" })}
          >
            Nuevo documento
          </Btn>
        </Header>
        <section className="stack">
          {find}
          <h2>Documentos</h2>
          <Rows onSelect={visit} items={list("doc").filter(matches)} />
          <h2>Abrir expediente</h2>
          <Rows
            items={list("case").filter(matches)}
            onSelect={(d) => go("/studio/" + d.id)}
          />
        </section>
      </>
    );
  if (current.kind === "case")
    return (
      <>
        <Header
          title={current.name}
          back={["/cases/" + current.id, "Expediente"]}
        >
          <Btn
            className="primary"
            onClick={() => open("edit", { kind: "doc", matter: current.id })}
          >
            Nuevo documento
          </Btn>
        </Header>
        <section className="stack">
          {find}
          <Rows
            onSelect={visit}
            items={list("doc").filter(
              (d) => d.matter === current.id && matches(d),
            )}
          />
          <label className="outline">
            Subir documentos
            <input
              type="file"
              multiple
              accept=".pdf,.docx,.txt,.md,.png,.jpg,.jpeg"
              onChange={(e) => {
                void importFiles(Array.from(e.target.files || []), current.id);
                e.target.value = "";
              }}
            />
          </label>
          <Btn onClick={() => inspect("ask", current.id)}>
            Consultar al asistente
          </Btn>
        </section>
      </>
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
function Desk({ d }: { d: Item }) {
  const { p, list, get } = useApp();
  const matter = get(d.matter),
    files = list("doc").filter((x) => x.matter === d.matter);
  const [concentration, focusMode] = useState(false);
  const [left, explore] = useState(false),
    [right, panel] = useState(""),
    [mode, setMode] = useState(p.role === "Lector" ? "Lectura" : "Edición"),
    [zoom, scale] = useView<number>("zoom", 100),
    [source, show] = useState("");
  const [historyMode, track] = useState(d.tag === "Seguimiento");
  const dismissedField = useRef<number | undefined>(undefined);
  const [field, pickField] = useState<FieldTarget>();
  const [pages, count] = useState(1);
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
  const editWithAgent = useRef<() => void>(() => {});
  const ed = useEditor(
    {
      extensions,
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
            view.state.selection.$from.parent.content.size === 0
          ) {
            editWithAgent.current();
            return true;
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
        const mapped = current.notes?.map((n) =>
          n.done
            ? n
            : {
                ...n,
                from: transaction.mapping.map(n.from, 1),
                to: transaction.mapping.map(n.to, -1),
              },
        );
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
    editWithAgent.current = () => {
      if (revision)
        ref.current
          ?.querySelector<HTMLTextAreaElement>(
            ".studioAgent .composer > textarea",
          )
          ?.focus();
      else begin();
    };
  }, [begin, revision]);
  useEffect(() => {
    if (!ed || binary) return;
    const measure = () =>
      count(Math.max(1, Math.ceil(ed.view.dom.scrollHeight / 960)));
    const observer = new ResizeObserver(measure);
    observer.observe(ed.view.dom);
    return () => observer.disconnect();
  }, [ed, binary]);
  const notes = d.notes || [];
  const baseline = d.versions?.at(-1);
  const tracked =
    historyMode && baseline && right === "Revisión"
      ? diffWordsWithSpace(baseline.text, d.text || "", {
          timeout: 100,
          maxEditLength: 5000,
        })
      : null;
  function tracking() {
    if (historyMode) {
      panel("Revisión");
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
    panel("Revisión");
  }
  function endTracking(accepted: boolean) {
    if (!baseline || !ed) return;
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
  async function annotate(change: boolean, value?: string) {
    if (!ed || binary) return;
    const { from, to } = ed.state.selection;
    const quote = ed.state.doc.textBetween(from, to, "\n");
    const body =
      value ||
      (await askText(
        change ? "Proponer reemplazo" : "Nuevo comentario",
        change ? quote : "",
      ));
    if (!body) return;
    update(
      d.id,
      { notes: [...notes, { from, to, quote, body, change }] },
      change ? "Cambio propuesto" : "Comentario añadido",
    );
    panel("Revisión");
  }
  function resolve(n: Note, result: string) {
    if (!ed) return;
    if (n.change && result === "Aceptado") {
      if (
        n.from > n.to ||
        n.from > ed.state.doc.content.size ||
        (n.quote &&
          ed.state.doc.textBetween(
            Math.min(n.from, ed.state.doc.content.size),
            Math.min(n.to, ed.state.doc.content.size),
            "\n",
          ) !== n.quote)
      )
        return toast("La selección cambió. Vuelve a proponer el cambio.");
      version("Antes de aceptar la propuesta");
      ed.view.dispatch(ed.state.tr.insertText(n.body, n.from, n.to));
    }
    update(
      d.id,
      { notes: notes.map((x) => (x === n ? { ...x, done: result } : x)) },
      result,
    );
  }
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
  const headings: { text: string; at: number; level: number }[] = [];
  if (left && !binary)
    ed?.state.doc.descendants((node, pos) => {
      if (node.type.name !== "heading") return;
      const text = node.textContent.trim();
      if (
        text &&
        (pos !== 0 || fold(text) !== fold(d.name.replace(/\.[^.]+$/, "")))
      )
        headings.push({ text, at: pos + 1, level: Number(node.attrs.level) });
    });
  function togglePanel(name: string) {
    explore(false);
    panel(right === name ? "" : name);
  }
  const pending = pendingFields(d);
  function concentrate(active: boolean) {
    focusMode(active);
    ed?.commands.focus();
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
              <Btn
                disabled={historyMode || p.role === "Lector" || !ed}
                onClick={async () => {
                  const name = await askText(
                    "Nombre de la plantilla. Se vaciarán los campos, pero se copiarán el texto fijo y las imágenes. Revisa que no contengan datos privados.",
                  );
                  if (!name || !ed) return;
                  const json = templateSource(ed.getJSON());
                  save(
                    row("template", name, { json, text: documentText(json) }),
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
                onChange={(e) => {
                  revision?.close();
                  setMode(e.target.value);
                  ed.setEditable(e.target.value === "Edición", false);
                  if (e.target.value === "Revisión") panel("Revisión");
                }}
              >
                <option>Lectura</option>
                <option>Edición</option>
                <option>Revisión</option>
              </select>
              <Btn
                disabled={p.role === "Lector"}
                aria-pressed={historyMode}
                onClick={tracking}
              >
                Control de cambios
              </Btn>
              <Btn
                disabled={p.role === "Lector"}
                onClick={() => annotate(true)}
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
              <Toolbar
                ed={ed}
                insertField={() => {
                  ed.view.focus();
                  pickField({ at: ed.state.selection.from });
                }}
              />
            )}
          </div>
        )}
        <div className="flex">
          <Btn
            label="Comentarios"
            aria-pressed={right === "Revisión"}
            onClick={() => togglePanel("Revisión")}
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
      <div
        className="desk"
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
              : document.querySelector(".studioHeader .toolbar");
            group?.querySelector<HTMLElement>("button:not(:disabled)")?.focus();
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
                    Aplica un estilo de título a cada sección para verla aquí.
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
                <div className="canvas" data-incomplete={pending}>
                  <div
                    className="sheet"
                    style={{
                      fontFamily: p.font || "Georgia",
                      fontSize: (Number(p.size || 16) * zoom) / 100 + "px",
                    }}
                  >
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
                        disabled={p.role === "Lector"}
                        label="Comentar"
                        onClick={() => {
                          concentrate(false);
                          void annotate(false);
                        }}
                      >
                        <MessageSquarePlus />
                      </Btn>
                      {mode === "Edición" && (
                        <Btn
                          label="Editar con el agente"
                          className="selectionAgent"
                          onClick={begin}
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
              revision,
              begin:
                !binary && mode === "Edición" && p.role !== "Lector"
                  ? begin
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
                    Ir a herramientas <kbd>Alt F10</kbd>
                  </div>
                </div>
              </EditorMenu>
              <small>
                {historyMode ? "Seguimiento activo" : "≈ " + pages + " pág."} ·{" "}
                {ed.getText().trim().split(/\s+/).length} palabras · v
                {(d.versions?.length || 0) + 1}
              </small>
              <label>
                <span>Zoom</span>
                <input
                  aria-label="Zoom"
                  type="range"
                  min="70"
                  max="160"
                  value={zoom}
                  onChange={(e) => scale(+e.target.value)}
                />
                {zoom}%
              </label>
            </div>
          )}
        </div>
        {right && (
          <aside className="inspector">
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
              <b>{right === "Revisión" ? "Comentarios" : right}</b>
              <Btn label="Cerrar panel" onClick={() => panel("")}>
                <X />
              </Btn>
            </div>
            <div className="stack pad scroll">
              {right === "Consultar documento" &&
                (active ? (
                  <>
                    <b>{active.name}</b>
                    {isBinary(active) ? (
                      <Viewer key={active.id} d={active} />
                    ) : (
                      <p className="pre">{active.text}</p>
                    )}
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
              {right === "Revisión" && (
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
                        disabled={p.role === "Lector"}
                        onClick={() => endTracking(true)}
                      >
                        Aceptar todos
                      </Btn>
                      <Btn
                        disabled={p.role === "Lector"}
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
                  <Btn
                    disabled={p.role === "Lector"}
                    className="outline"
                    onClick={() => annotate(false)}
                  >
                    Añadir comentario
                  </Btn>
                  {notes.map((n, i) => (
                    <article key={i} className="stack">
                      <small>
                        {n.change ? "Sugerencia" : "Comentario"} ·{" "}
                        {n.done || "Pendiente"}
                      </small>
                      {n.quote && (
                        <Btn
                          className="start"
                          onClick={() => ed && locate(ed, n.quote)}
                        >
                          {n.quote}
                        </Btn>
                      )}
                      <p>{n.body}</p>
                      {n.replies?.map((r, j) => (
                        <blockquote key={j}>{r}</blockquote>
                      ))}
                      {!n.done && p.role !== "Lector" && (
                        <div className="flex">
                          <Btn
                            onClick={async () => {
                              const r = await askText("Respuesta");
                              if (r)
                                update(d.id, {
                                  notes: notes.map((x) =>
                                    x === n
                                      ? {
                                          ...x,
                                          replies: [...(x.replies || []), r],
                                        }
                                      : x,
                                  ),
                                });
                            }}
                          >
                            Responder
                          </Btn>
                          <Btn
                            onClick={() =>
                              resolve(n, n.change ? "Aceptado" : "Resuelto")
                            }
                          >
                            <Check />
                            {n.change ? "Aceptar" : "Resolver"}
                          </Btn>
                          {n.change && (
                            <Btn onClick={() => resolve(n, "Rechazado")}>
                              Rechazar
                            </Btn>
                          )}
                        </div>
                      )}
                    </article>
                  ))}
                </>
              )}
            </div>
          </aside>
        )}
      </div>
    </>
  );
}
