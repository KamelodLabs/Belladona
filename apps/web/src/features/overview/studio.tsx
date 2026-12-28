import { FieldSteps, FieldsPanel, suggestion } from "../editor/fields";
import { firmOf, sessionOf } from "../firm/data";
import { actorOf } from "../firm/model";
import { defaultPaper, printStyle } from "./paper";
import { conventionOf, FormatDialog } from "../editor/format";
import { applyRenumber, renumber } from "../editor/numbering";
import { closeHistory } from "@tiptap/pm/history";
import { Viewer, isBinary } from "./reader";
import { commentAnchors, mapNote } from "./comment-anchors";
import { useComments } from "./comments";
import { useKeyboardInset, useMedia } from "./studio-chrome";
import {
  EditorBar,
  FormatBar,
  Outline,
  Panel,
  SaveNotice,
  ShowOutline,
  type Mode,
  type SaveState,
} from "../editor/frame";
import {
  ConflictDialog,
  firstName,
  shortClause,
  useRival,
} from "../editor/conflict";
import { resolveConflict } from "../editor/sync";
import { Columns, PairChanges } from "../editor/bilingual";
import { decideClause, type Pair } from "../editor/parallel";
import { Avatar, Button } from "../../shared/ui";
import { outlineEntries, structure } from "../editor/outline";
import { ExportDialog } from "../editor/export";
import { changeCount, emptyFields, hasFields } from "../editor/counts";
import { useStateDB, currentWorkspace } from "./store";
import { diffWordsWithSpace } from "diff";
import { useState, useMemo, useEffect, useLayoutEffect, useRef } from "react";
import { EditorContent, useEditor, type Editor } from "@tiptap/react";
import { Selection } from "@tiptap/pm/state";
import { BubbleMenu } from "@tiptap/react/menus";
import { MessageCircle, MessageSquare, PenLine } from "lucide-react";
import { useApp, go, update, toast, retry, amend } from "./store";
import { Versions } from "../editor/versions";
import { seesInternal, snapshot, type EntityOf } from "./model";
import { plain, documentJson } from "./files";
import { A, Btn } from "./ui";
import { extensions } from "./extensions";
import type { Matter, Parallel, RichText } from "../../contracts";
import { Changes, Pending } from "../editor/changes";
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
  clipText,
  changes as pendingChanges,
  paster,
} from "../editor/tracked";
import { FieldPicker, mentionAtCaret, type FieldTarget } from "./field-picker";
import {
  fieldFrom,
  fieldNode,
  pendingFields,
  withConvention,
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
// A pasted change is the signed-in member's, found by id and never by a name
// the clipboard or a preference brings.
paster.current = () => {
  const { items, prefs } = currentWorkspace();
  const firm = firmOf(items, prefs);
  const me = actorOf(firm, sessionOf(firm, prefs));
  return { by: me?.id ?? "", author: me?.name ?? "" };
};
/** A document without the ids of its blocks. */
const unnamed = (doc: Editor["state"]["doc"]) =>
  JSON.stringify(doc.toJSON(), (key, value) =>
    key === "id" ? undefined : value,
  );
export default function Studio() {
  const { current, editorRevision, p } = useApp();
  const phone = useMedia("(max-width: 768px)");
  if (!current || current.trash || current.kind !== "doc") return <Nowhere />;
  // Comments, versions and change authors live here: outsiders read elsewhere.
  if (!seesInternal(p))
    return <Reading to={"/read/" + encodeURIComponent(current.id)} />;
  if (phone)
    return <Reading to={"/library?doc=" + encodeURIComponent(current.id)} />;
  return (
    <Desk
      key={JSON.stringify([current.id, editorRevision, p.role])}
      d={current}
    />
  );
}
/** Where there is only reading, the document opens as that page, in place. */
function Reading({ to }: { to: string }) {
  useEffect(() => amend(to), [to]);
  return null;
}
/** The editor writes one document: without one there is nothing to show. */
function Nowhere() {
  useEffect(() => go("/library"), []);
  return null;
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
  const matter = get(d.matter);
  const compact = useMedia("(max-width: 900px)");
  const [quoted, setQuoted] = useState<{ text: string }>();
  const [outline, showOutline] = useState(() => innerWidth >= 1200),
    [right, panel] = useState(() =>
      innerWidth < 1280 || p.role === "Lector"
        ? ""
        : d.tag === "Seguimiento"
          ? "Cambios"
          : "Agente",
    ),
    [reading, read] = useState(p.role === "Lector");
  const [formatting, setFormatting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [historyMode, track] = useState(d.tag === "Seguimiento");
  // One source of truth: Sugerir is shown exactly while tracking runs.
  const mode: Mode = reading ? "Leer" : historyMode ? "Sugerir" : "Editar";
  const dismissedField = useRef<number | undefined>(undefined);
  const [field, pickField] = useState<FieldTarget>();
  const binary = isBinary(d);
  const ref = useRef<HTMLDivElement>(null);
  useKeyboardInset(ref);
  const ed = useEditor(
    {
      extensions: [...extensions, commentAnchors],
      content: documentJson(d),
      // Two columns are only typed in once no change waits for a decision.
      editable: d.parallel ? mode === "Editar" : mode !== "Leer",
      immediatelyRender: false,
      shouldRerenderOnTransaction: true,
      editorProps: {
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
          const { selection } = view.state;
          // Frame P203S: Esc drops the selection, ahead of the node selection
          // the default keymap would make.
          if (e.key === "Escape" && !selection.empty) {
            view.dispatch(
              view.state.tr.setSelection(Selection.near(selection.$to)),
            );
            return true;
          }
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
        // Opening a document only names its blocks: nothing was written.
        if (
          transaction.getMeta("addToHistory") === false &&
          unnamed(transaction.before) === unnamed(transaction.doc)
        )
          return update(d.id, { json: editor.getJSON() });
        const current = get(d.id) || d;
        const mapped = current.notes?.map((n) => mapNote(n, transaction));
        const changes = {
          json: editor.getJSON(),
          text: liveText(editor.schema, editor.getJSON()),
          status: "Borrador",
          savedBy: p.name,
          ...(current.kind === "doc" && behind(current.parallel, 0)),
          notes: mapped,
        };
        update(d.id, changes);
      },
    },
    [d.id],
  );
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
  // Only one panel at a time on phones; wide screens may dock both.
  function showPanel(name: string) {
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
  function tracking() {
    if (historyMode) {
      showPanel("Cambios");
      return;
    }
    const before = snapshot(d, p.name, "Inicio del seguimiento");
    if (ed && tracks(ed.getJSON())) {
      before.json = resolve(ed.getJSON(), "reject");
      before.text = liveText(ed.schema, before.json);
    }
    update(
      d.id,
      {
        tag: "Seguimiento",
        baseline: d.versions?.length ?? 0,
        versions: [...(d.versions || []), before],
      },
      "Seguimiento activado",
    );
    track(true);
    showPanel("Cambios");
  }
  const marked = !!ed && tracks(ed.getJSON());
  function endTracking() {
    if (!ed?.isEditable) return;
    const result = decide(
      ed.getJSON(),
      baseline && (baseline.json || plain(baseline.text)),
      historyMode,
      "accept",
    );
    if (!result) return toast("No hay un original que restaurar.");
    ed.commands.setContent(result.json);
    update(
      d.id,
      {
        ...(result.finished && { tag: "", baseline: undefined }),
        versions: [
          ...(d.versions || []),
          snapshot(d, p.name, "Cambios aceptados"),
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
  /** The other column is left to check; editing that one settles it. */
  function behind(parallel: Parallel | undefined, column: number) {
    return (
      parallel && {
        parallel: {
          ...parallel,
          review: parallel.review === column ? undefined : 1 - column,
        },
      }
    );
  }
  function decidePair({ clause }: Pair, decision: "accept" | "reject") {
    if (!ed || mode === "Leer" || p.role === "Lector" || !d.parallel) return;
    const first = decideClause(ed.schema, ed.getJSON(), clause, decision);
    const second = decideClause(ed.schema, d.parallel.json, clause, decision);
    const done = !tracks(first) && !tracks(second);
    const label =
      decision === "accept" ? "Cambio aceptado" : "Cambio rechazado";
    // Nothing was typed while these waited: what is left is the baseline.
    const moved = resolve(first, "reject");
    ed.commands.setContent(first, { emitUpdate: false });
    if (done) {
      track(false);
      ed.setEditable(true, false);
    }
    update(
      d.id,
      {
        json: ed.getJSON(),
        text: liveText(ed.schema, ed.getJSON()),
        parallel: { ...d.parallel, json: second },
        savedBy: p.name,
        ...(done
          ? { tag: "", baseline: undefined }
          : { baseline: d.versions?.length ?? 0 }),
        versions: [
          ...(d.versions || []),
          {
            ...snapshot(d, p.name, label),
            json: moved,
            text: liveText(ed.schema, moved),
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
  const tree = ed?.state.doc;
  const blocks = useMemo(
    () => (tree && !binary ? structure(tree, d.name) : []),
    [tree, binary, d.name],
  );
  const editing = mode !== "Leer" && p.role !== "Lector";
  const canConfigure = !!ed?.isEditable && !historyMode && p.role !== "Lector";
  // Sheets close after an action so the page is visible again.
  const settle = () => {
    if (compact) {
      panel("");
      showOutline(false);
    }
  };
  function closeInspector() {
    panel("");
  }
  const live = useStateDB();
  const error = live?.error;
  const conflict = d.conflicts?.[0];
  // The dialog asks at once; closing it leaves the question in the text.
  const [deciding, decideLater] = useState(true);
  useRival(ed, deciding ? undefined : conflict);
  const save: SaveState = error
    ? "failed"
    : p.role === "Lector"
      ? "readonly"
      : live?.offline
        ? "offline"
        : live?.saving
          ? "saving"
          : live?.synced
            ? "synced"
            : "saved";
  function choose(keep: "mine" | "theirs") {
    if (!ed?.isEditable || !conflict) return;
    const json = resolveConflict(ed.getJSON(), conflict, keep);
    const before = snapshot(d, p.name, "Tu texto antes del conflicto");
    if (keep === "theirs") ed.commands.setContent(json, { emitUpdate: false });
    update(
      d.id,
      {
        conflicts: d.conflicts!.slice(1),
        ...(keep === "theirs" && {
          json: ed.getJSON(),
          text: liveText(ed.schema, ed.getJSON()),
          savedBy: p.name,
          versions: [...(d.versions || []), before],
        }),
      },
      "Conflicto resuelto",
    );
    decideLater(true);
  }
  const pending = pendingFields(d);
  function switchMode(value: Mode) {
    if (!ed || p.role === "Lector") return;
    read(value === "Leer");
    // Reading starts with nothing but the text; views open on request.
    if (value === "Leer") panel("");
    ed.setEditable(
      d.parallel ? value === "Editar" && !historyMode : value !== "Leer",
      false,
    );
    if (value === "Editar" && historyMode) {
      toast("Resuelve los cambios en seguimiento antes de volver a Editar.");
      showPanel("Cambios");
    }
    // Suggesting records every change from where the text stands now.
    if (value === "Sugerir" && !historyMode) tracking();
    else if (value === "Sugerir") showPanel("Cambios");
  }
  const toggleInspector = () =>
    right
      ? closeInspector()
      : showPanel(editing && !binary ? "Agente" : "Comentarios");

  // Asking opens the agent beside the text, with its field ready.
  function askAgent() {
    showPanel("Agente");
    if (!ed) return;
    const { from, to } = ed.state.selection;
    // Struck words are not part of the document.
    const text = clipText(ed.state.doc.slice(from, to).content).trim();
    if (text) setQuoted({ text: text.slice(0, 2000) });
  }
  const fields = !!ed && !binary && hasFields(ed.state.doc);
  const tabNames = binary
    ? ["Comentarios"]
    : [...(fields ? ["Campos"] : []), "Cambios", "Comentarios", "Agente"];
  const shown = right;
  const entries = outlineEntries(
    blocks.filter((b, i) => i > 0 || b.level !== 1),
    d.outline,
  );
  const caret = ed?.state.selection.from ?? 0;
  const current = entries.findLastIndex((e) => e.at <= caret + 1);
  const frameless = reading;
  return (
    <div
      className="ed"
      data-workspace={!binary}
      data-reading={reading}
      data-mode={mode}
      ref={ref}
      onKeyDown={(e) => {
        if (
          e.key !== "Escape" ||
          e.defaultPrevented ||
          e.nativeEvent.isComposing ||
          document.querySelector("dialog[open],:popover-open")
        )
          return;
        const target = e.target as Element;
        // Frame P203S: Esc closes the panel, or drops the selection in the text.
        if (
          target.closest(compact ? ".ed-side,.ed-panel" : ".ed-panel") &&
          !target.closest("input,textarea,select")
        ) {
          e.preventDefault();
          panel("");
          comments.discard();
          if (compact) showOutline(false);
          ed?.view.focus();
        }
      }}
    >
      {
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
          save={save}
          presence={
            conflict && (
              <span className="ed-presence">
                <Avatar name={conflict.theirsBy} />
                {firstName(conflict.theirsBy)} edita{" "}
                {shortClause(conflict.clause)}
              </span>
            )
          }
          mode={mode}
          setMode={switchMode}
          locked={p.role === "Lector" || binary}
          format={binary || !ed ? undefined : () => setFormatting(true)}
          panel={{
            open: !!shown,
            toggle: toggleInspector,
            draft: comments.hasDraft,
          }}
          share={
            matter && {
              disabled: p.role === "Lector",
              // Only a finished text can be published to a client.
              run: () =>
                historyMode || pending || conflict
                  ? toast(
                      "Antes de compartir, resuelve los cambios pendientes y los campos vacíos.",
                    )
                  : go("/cases/" + d.matter + "/requests/new"),
            }
          }
          exportDocument={!binary && ed ? () => setExporting(true) : undefined}
        />
      }
      {ed && !binary && formatting && (
        <FormatDialog
          size={(d.paper ?? defaultPaper).size}
          convention={conventionOf(d.convention, matter as Matter | undefined)}
          matter={matter as Matter | undefined}
          writable={canConfigure}
          preview={(numbering) => renumber(ed.state.doc, numbering)}
          close={() => setFormatting(false)}
          apply={(size, convention, rewrites) => {
            setFormatting(false);
            if (!canConfigure) return;
            const tr = closeHistory(ed.state.tr);
            if (!applyRenumber(tr, rewrites))
              return toast(
                "El texto cambió desde la vista previa: no se aplicó nada.",
              );
            tr.doc.descendants((node, pos) => {
              if (node.type.name !== "templateVariable") return;
              const field = withConvention(fieldFrom(node.attrs), convention);
              tr.setNodeMarkup(
                pos,
                undefined,
                { ...node.attrs, ...fieldNode(field).attrs },
                node.marks,
              );
            });
            if (tr.docChanged) ed.view.dispatch(tr);
            update(
              d.id,
              {
                paper: { ...(d.paper ?? defaultPaper), size },
                convention,
                language: convention.language,
                versions: tr.docChanged
                  ? [
                      ...(d.versions || []),
                      snapshot(d, p.name, "Antes de cambiar el formato"),
                    ]
                  : d.versions,
              },
              "Formato actualizado",
            );
          }}
        />
      )}
      {ed && !binary && exporting && (
        <ExportDialog
          // Both languages leave together, the prevailing one first.
          doc={
            d.parallel
              ? {
                  ...d,
                  json: {
                    type: "doc",
                    content: [
                      ...(ed.getJSON().content ?? []),
                      ...(d.parallel.json.content ?? []),
                    ],
                  },
                }
              : d
          }
          version={(d.versions?.length || 0) + 1}
          changes={
            changeCount(ed.getJSON()) +
            (d.parallel ? changeCount(d.parallel.json) : 0)
          }
          fields={emptyFields(ed.state.doc)}
          blocked={
            error
              ? "Reintenta el guardado antes de continuar."
              : conflict
                ? "Elige entre los dos textos de la cláusula antes de continuar."
                : pending
                  ? "Completa o unifica los campos pendientes."
                  : historyMode
                    ? blockedReason(ed.schema, ed.getJSON(), original)
                    : ""
          }
          seeChanges={() => showPanel("Cambios")}
          seeFields={() => showPanel("Campos")}
          close={() => setExporting(false)}
        />
      )}
      {ed && conflict && deciding && (
        <ConflictDialog
          conflict={conflict}
          writable={ed.isEditable}
          choose={choose}
          see={() => decideLater(false)}
          close={() => decideLater(false)}
        />
      )}
      <div className="ed-body">
        {ed && outline && !frameless && !binary && !d.parallel && (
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
          <SaveNotice
            save={save}
            sent={live?.synced}
            retry={() => void retry()}
          />
          {conflict && !deciding && (
            <div className="ed-notice" data-state="offline">
              <p>Dos textos para {shortClause(conflict.clause)}.</p>
              <Button onClick={() => decideLater(true)}>Elegir texto</Button>
            </div>
          )}
          {ed && !binary && !outline && !frameless && !d.parallel && (
            <ShowOutline
              show={() => {
                if (compact || innerWidth < 1280) panel("");
                showOutline(true);
              }}
            />
          )}
          {binary ? (
            <Viewer d={d} />
          ) : d.parallel ? (
            ed && (
              <Columns
                ed={ed}
                parallel={d.parallel}
                editable={mode === "Editar" && p.role !== "Lector"}
                write={(json) => {
                  const current = get(d.id);
                  if (current?.kind !== "doc" || !current.parallel) return;
                  update(d.id, {
                    parallel: {
                      ...behind(current.parallel, 1)!.parallel,
                      json,
                    },
                    savedBy: p.name,
                  });
                }}
              />
            )
          ) : (
            ed && (
              <>
                {editing && (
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
                    convention={d.convention}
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
                  data-incomplete={pending}
                  onClickCapture={(e) => {
                    const anchor = (e.target as Element).closest<HTMLElement>(
                      "[data-thread]",
                    );
                    if (anchor)
                      comments.activate(Number(anchor.dataset.thread));
                  }}
                >
                  <div
                    className="sheet"
                    data-theme="light"
                    lang={d.language}
                    style={{
                      fontFamily: p.font || "var(--font-doc)",
                      fontSize: Number(p.size || 16) + "px",
                    }}
                  >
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
                      <Btn disabled={!ed.isEditable} onClick={askAgent}>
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
          hidden={!shown && !d.parallel}
          data-view={d.parallel && shown !== "Versiones" ? "Idiomas" : shown}
        >
          {d.parallel && shown !== "Versiones" ? (
            ed && (
              <PairChanges
                ed={ed}
                parallel={d.parallel}
                writable={mode !== "Leer" && p.role !== "Lector"}
                decide={decidePair}
              />
            )
          ) : (
            <Panel
              tabs={tabNames}
              active={shown}
              choose={panel}
              close={closeInspector}
            >
              <div
                className="ed-view stack pad scroll"
                role="tabpanel"
                hidden={shown === "Agente"}
              >
                {shown === "Campos" && ed && !binary && (
                  <FieldsPanel
                    ed={ed}
                    title={
                      d.docType === "Contrato"
                        ? "Datos del contrato"
                        : "Datos del documento"
                    }
                    writable={editing && ed.isEditable}
                    convention={d.convention}
                    suggest={(name) =>
                      suggestion(name, matter, get(matter?.client), p.firm)
                    }
                  />
                )}
                {shown === "Versiones" && ed && !binary && (
                  <Versions
                    ed={ed}
                    doc={d}
                    save={version}
                    tracking={historyMode}
                    stopTracking={() => track(false)}
                  />
                )}
                {shown === "Versiones" && binary && (
                  <p>
                    El historial solo está disponible en documentos editables.
                  </p>
                )}
                {shown === "Cambios" && (
                  <>
                    {ed && marked && !historyMode && (
                      <Pending list={pendingChanges(ed.state.doc)} />
                    )}
                    {ed && marked && historyMode && (
                      <Changes
                        ed={ed}
                        oneByOne={oneByOne}
                        decide={decideOne}
                        acceptAll={() => endTracking()}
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
                    {historyMode && !marked && (
                      <article className="stack">
                        <b>Ediciones sin marca</b>
                        <p className="pre">
                          {baseline &&
                            diffWordsWithSpace(baseline.text, d.text || "", {
                              timeout: 100,
                              maxEditLength: 5000,
                            })?.map((x, i) =>
                              x.added ? (
                                <ins key={i}>{x.value}</ins>
                              ) : x.removed ? (
                                <del key={i}>{x.value}</del>
                              ) : (
                                x.value
                              ),
                            )}
                        </p>
                        <p>
                          Acéptalas, o restaura la versión de partida en
                          Versiones para descartarlas.
                        </p>
                        <div className="end">
                          <Btn
                            className="outline"
                            disabled={!ed?.isEditable}
                            onClick={() => endTracking()}
                          >
                            Aceptar todos
                          </Btn>
                        </div>
                      </article>
                    )}
                  </>
                )}
                {shown === "Comentarios" && comments.rail}
              </div>
              <div className="ed-agent" hidden={shown !== "Agente"}>
                <Chat
                  studio
                  initial={d.matter}
                  document={d}
                  quoted={quoted}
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
          )}
        </aside>
      </div>
    </div>
  );
}
