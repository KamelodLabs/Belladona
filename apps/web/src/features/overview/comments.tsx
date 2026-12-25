import { stamp } from "../editor/tracked";
import type { Transaction } from "@tiptap/pm/state";
import { useState, useLayoutEffect, useEffect, useRef } from "react";
import type { Editor } from "@tiptap/react";
import { Decoration } from "@tiptap/pm/view";
import { closeHistory } from "@tiptap/pm/history";
import { Check } from "lucide-react";
import { Avatar, Button } from "../../shared/ui";
import { clauseAt, structure } from "../editor/outline";

import { type Item, type Note, type Reply, snapshot } from "./model";
import { anchors, attached, mapNote, replaceable } from "./comment-anchors";
import { canWriteDocument, toast, update, useApp } from "./store";
import { Btn } from "./ui";

const empty: Note[] = [];
type Draft = Note & { reply?: number };
/** When a message was written, as short as the day allows. */
function ago(at: Date) {
  const day = (d: Date) => new Date(d).setHours(0, 0, 0, 0);
  const days = Math.round((day(new Date()) - day(at)) / 864e5);
  if (days === 1) return "ayer";
  return at.toLocaleString(
    "es-MX",
    days === 0
      ? { hour: "numeric", minute: "2-digit", hourCycle: "h23" }
      : { day: "numeric", month: "short" },
  );
}
function Message({ entry }: { entry: Reply }) {
  const author = entry.author || "Autor no registrado";
  return (
    <div className="threadEntry">
      <div className="threadWho">
        <Avatar name={author} decorative />
        <b>{author}</b>
        {entry.at && (
          <time dateTime={stamp(entry.at).toISOString()}>
            {ago(stamp(entry.at))}
          </time>
        )}
      </div>
      <p>{entry.body}</p>
    </div>
  );
}

export function useComments(
  ed: Editor | null,
  d: Item,
  visible: boolean,
  open: () => void,
  close: () => void,
) {
  const { p } = useApp();
  const notes = d.notes || empty;
  const [draft, edit] = useState<Draft>();
  const [resolved, filter] = useState(false);
  const [active, select] = useState<number>();
  const editor = useRef<HTMLTextAreaElement>(null);
  const current = useRef<HTMLElement>(null);
  const writable = !!ed?.isEditable && p.role !== "Lector";
  const canPropose = writable && d.tag !== "Seguimiento";
  const hasDraft = !!draft;
  useEffect(() => {
    if (!ed || !hasDraft) return;
    const map = ({ transaction }: { transaction: Transaction }) => {
      if (transaction.docChanged)
        edit((prev) =>
          prev && prev.reply === undefined ? mapNote(prev, transaction) : prev,
        );
    };
    ed.on("transaction", map);
    return () => {
      ed.off("transaction", map);
    };
  }, [ed, hasDraft]);

  const draftFrom =
    draft?.reply === undefined && draft?.quote && !draft.detached
      ? draft.from
      : undefined;
  const draftTo = draft?.to;
  useLayoutEffect(() => {
    if (!ed || ed.isDestroyed) return;
    const marks: Decoration[] = [];
    notes.forEach((n, i) => {
      if ((!n.done || (visible && resolved)) && attached(ed.state.doc, n)) {
        marks.push(
          Decoration.inline(n.from, n.to, {
            "data-thread": String(i),
            class: visible && i === active ? "threadActive" : "threadAnchor",
          }),
        );
      }
    });
    if (
      draftFrom !== undefined &&
      draftTo !== undefined &&
      draftTo <= ed.state.doc.content.size
    )
      marks.push(
        Decoration.inline(draftFrom, draftTo, { class: "threadActive" }),
      );
    ed.view.dispatch(ed.state.tr.setMeta(anchors, marks));
  }, [ed, notes, active, visible, resolved, draftFrom, draftTo]);
  useLayoutEffect(() => {
    if (!visible) return;
    if (hasDraft && writable) editor.current?.focus();
    else current.current?.scrollIntoView({ block: "nearest" });
  }, [visible, active, hasDraft, writable]);

  function begin(change = false) {
    if (!ed || !writable) return;
    open();
    if (draft) {
      editor.current?.focus();
      return;
    }
    const { from, to } = ed.state.selection;
    const quote = ed.state.doc.textBetween(from, to, "\n");
    const next = { from, to, quote, change, body: change ? quote : "" };
    if (change && (!canPropose || !replaceable(ed.state.doc, next)))
      return toast(
        "Selecciona texto con un solo formato y sin campos para proponer un cambio.",
      );
    filter(false);
    select(undefined);
    edit(next);
  }
  function activate(index: number) {
    if (!notes[index]) return;
    open();
    if (draft) return;
    filter(!!notes[index].done);
    select(index);
  }
  const detached =
    !!draft?.quote &&
    draft.reply === undefined &&
    (!ed || !attached(ed.state.doc, draft));
  const blocked =
    detached ||
    !draft?.body.trim() ||
    !writable ||
    (draft.change &&
      (!canPropose ||
        !ed ||
        !replaceable(ed.state.doc, draft) ||
        draft.body === draft.quote));
  function post() {
    if (!draft || blocked) return;
    if (!canWriteDocument(d))
      return toast(
        "El documento cambió. Verifica la versión antes de publicar.",
      );
    const { reply, ...note } = draft;
    const message = {
      author: p.name,
      at: Date.now(),
      body: note.change ? note.body : note.body.trim(),
    };
    const next =
      reply === undefined
        ? [...notes, { ...note, ...message }]
        : notes.map((n, i) =>
            i === reply
              ? { ...n, replies: [...(n.replies || []), message] }
              : n,
          );
    update(
      d.id,
      { notes: next },
      reply !== undefined
        ? "Respuesta publicada"
        : note.change
          ? "Cambio propuesto"
          : "Comentario publicado",
      true,
    );
    edit(undefined);
    select(reply ?? notes.length);
    filter(false);
  }
  function resolve(index: number, result?: string) {
    if (!ed || !writable || draft) return;
    const n = notes[index];
    if (!canWriteDocument(d))
      return toast("El documento cambió. Verifica la versión actual.");
    let next = notes;
    if (result === "Aceptado") {
      if (!canPropose || !replaceable(ed.state.doc, n))
        return toast("La selección cambió. Vuelve a proponer el cambio.");
      const marks = ed.state.doc.resolve(n.from).nodeAfter?.marks;
      const tr = closeHistory(ed.state.tr).replaceWith(
        n.from,
        n.to,
        ed.schema.text(n.body, marks),
      );
      next = notes.map((note) => mapNote(note, tr));
      ed.view.dispatch(tr);
      ed.view.dispatch(closeHistory(ed.state.tr));
    }
    update(
      d.id,
      {
        ...(result === "Aceptado"
          ? {
              versions: [
                ...(d.versions || []),
                snapshot(d, p.name, "Antes de aceptar la propuesta"),
              ],
            }
          : {}),
        notes: next.map((note, i) =>
          i === index ? { ...note, done: result } : note,
        ),
      },
      result || "Comentario reabierto",
      true,
    );
    filter(false);
    select(result ? undefined : index);
  }
  function cancel() {
    edit(undefined);
    if (!window.matchMedia("(max-width:900px)").matches) ed?.commands.focus();
  }
  function keys(e: React.KeyboardEvent) {
    if (e.nativeEvent.isComposing) return;
    if (e.key === "Escape" && draft) {
      e.preventDefault();
      e.stopPropagation();
      cancel();
      close();
    }
    // A reply is one line; a new comment keeps Enter for itself.
    const send =
      draft?.reply !== undefined ? !e.shiftKey : e.ctrlKey || e.metaKey;
    if (e.key === "Enter" && send) {
      e.preventDefault();
      post();
    }
  }
  const composer = draft && draft.reply === undefined && writable && (
    <form
      className="threadDraft"
      onSubmit={(e) => {
        e.preventDefault();
        post();
      }}
    >
      {draft.quote && <div className="threadQuote">{draft.quote}</div>}
      {detached && (
        <small role="alert">
          Texto modificado. Copia tu borrador y vuelve a seleccionar el
          fragmento.
        </small>
      )}
      <textarea
        ref={editor}
        rows={3}
        aria-label={draft.change ? "Texto propuesto" : "Nuevo comentario"}
        value={draft.body}
        placeholder={
          draft.change ? "Escribe el reemplazo…" : "Escribe un comentario…"
        }
        onChange={(e) => edit({ ...draft, body: e.target.value })}
        onKeyDown={keys}
      />
      <div className="flex end">
        <Btn onClick={cancel}>Cancelar</Btn>
        <button
          className="primary"
          disabled={blocked}
          title="Ctrl o ⌘ + Enter"
          type="submit"
        >
          Publicar
        </button>
      </div>
    </form>
  );
  const threads = notes
    .map((note, i) => ({ note, i }))
    .filter(({ note }) => !!note.done === resolved);
  // Nothing chosen yet: the first thread is the open one.
  const shown = draft ? draft.reply : (active ?? threads[0]?.i);
  const clauses =
    ed && visible
      ? structure(ed.state.doc, d.name).filter((b, i) => i > 0 || b.level !== 1)
      : [];
  const place = (n: Note) => {
    const clause = n.detached ? undefined : clauseAt(clauses, n.from + 1);
    const where = clause?.number ? "Cl. " + clause.number : clause?.label;
    const about = n.quote
      ? "«" + n.quote + "»"
      : clause?.number && clause.label;
    return [where, about].filter(Boolean).join(" · ") || "Documento";
  };
  const done = notes.filter((n) => n.done).length;
  const rail = (
    <div className="threadRail">
      {composer}
      {!threads.length && !draft && (
        <p className="threadEmpty">
          {resolved
            ? "No hay conversaciones resueltas."
            : writable
              ? "Selecciona texto y presiona Ctrl o ⌘ + Alt + M para comentarlo."
              : "No hay comentarios activos."}
        </p>
      )}
      {threads.map(({ note: n, i }) => {
        const here = !!ed && attached(ed.state.doc, n);
        const open = shown === i;
        const reply = draft?.reply === i ? draft.body : "";
        return (
          <article
            key={i}
            ref={open ? current : null}
            className="thread"
            data-active={open}
            onClick={() => !draft && select(i)}
          >
            <button
              type="button"
              className="threadPlace"
              title={here ? "Ir al texto: " + n.quote : undefined}
              aria-label={here ? "Ir al texto: " + n.quote : undefined}
              onClick={() => {
                if (!draft) select(i);
                if (!here) return;
                if (window.matchMedia("(max-width:900px)").matches) close();
                ed.chain()
                  .focus()
                  .setTextSelection({ from: n.from, to: n.to })
                  .scrollIntoView()
                  .run();
              }}
            >
              {place(n)}
            </button>
            {n.quote && !here && <small>Texto modificado</small>}
            {n.done && <small>{n.done}</small>}
            <Message entry={n.change ? { ...n, body: "" } : n} />
            {n.change && (
              <div className="threadChange">
                <b>Cambio propuesto</b>
                <p>
                  <span>Ahora</span>
                  {n.body}
                </p>
                {writable && !draft && !n.done && (
                  <div className="threadButtons">
                    <Button onClick={() => resolve(i, "Rechazado")}>
                      Rechazar
                    </Button>
                    <Button
                      variant="primary"
                      disabled={
                        !canPropose || !ed || !replaceable(ed.state.doc, n)
                      }
                      onClick={() => resolve(i, "Aceptado")}
                    >
                      Aceptar
                    </Button>
                  </div>
                )}
              </div>
            )}
            {n.replies?.map((r, j) => (
              <Message
                key={j}
                entry={typeof r === "string" ? { body: r } : r}
              />
            ))}
            {writable &&
              open &&
              (n.done ? (
                !n.change && (
                  <div className="threadButtons">
                    <Button onClick={() => resolve(i)}>Reabrir</Button>
                  </div>
                )
              ) : (
                <div className="threadFoot">
                  <textarea
                    rows={1}
                    aria-label="Tu respuesta"
                    placeholder="Responder o mencionar"
                    value={reply}
                    disabled={!!draft && draft.reply !== i}
                    onChange={(e) => {
                      const { from, to, quote } = n;
                      const body = e.target.value;
                      edit(
                        body ? { from, to, quote, body, reply: i } : undefined,
                      );
                    }}
                    onKeyDown={keys}
                  />
                  {reply ? (
                    <Button disabled={blocked} onClick={post}>
                      Publicar
                    </Button>
                  ) : (
                    !n.change && (
                      <Button
                        icon={Check}
                        disabled={!!draft}
                        onClick={() => resolve(i, "Resuelto")}
                      >
                        Resolver
                      </Button>
                    )
                  )}
                </div>
              ))}
          </article>
        );
      })}
      {(done > 0 || resolved) && (
        <button
          type="button"
          className="threadResolved"
          disabled={!!draft}
          onClick={() => {
            filter(!resolved);
            select(undefined);
          }}
        >
          {resolved
            ? "Activos · " + (notes.length - done)
            : "Resueltos · " + done}
        </button>
      )}
    </div>
  );
  return { begin, activate, rail, hasDraft, discard: () => edit(undefined) };
}
