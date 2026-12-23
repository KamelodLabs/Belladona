import { stamp } from "../editor/tracked";
import type { Transaction } from "@tiptap/pm/state";
import { useState, useLayoutEffect, useEffect, useRef } from "react";
import type { Editor } from "@tiptap/react";
import { Decoration } from "@tiptap/pm/view";
import { closeHistory } from "@tiptap/pm/history";
import { MessageSquarePlus, Check, Reply as ReplyIcon } from "lucide-react";
import { type Item, type Note, type Reply, snapshot } from "./model";
import { anchors, attached, mapNote, replaceable } from "./comment-anchors";
import { canWriteDocument, toast, update, useApp } from "./store";
import { Btn } from "./ui";

const empty: Note[] = [];
type Draft = Note & { reply?: number };
function Message({ entry }: { entry: Reply }) {
  return (
    <div className="threadEntry">
      <div className="between">
        <b>{entry.author || "Autor no registrado"}</b>
        {entry.at && (
          <time dateTime={stamp(entry.at).toISOString()}>
            {stamp(entry.at).toLocaleString("es-MX", {
              month: "short",
              day: "numeric",
              hour: "2-digit",
              minute: "2-digit",
            })}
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

  function begin(change = false, reply?: number) {
    if (!ed || !writable) return;
    open();
    if (draft) {
      editor.current?.focus();
      return;
    }
    const { from, to } = ed.state.selection;
    const quote = ed.state.doc.textBetween(from, to, "\n");
    const next = { from, to, quote, change, reply, body: change ? quote : "" };
    if (change && (!canPropose || !replaceable(ed.state.doc, next)))
      return toast(
        "Selecciona texto con un solo formato y sin campos para proponer un cambio.",
      );
    filter(false);
    select(reply);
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
  const composer = draft && writable && (
    <form
      className="threadDraft"
      onSubmit={(e) => {
        e.preventDefault();
        post();
      }}
    >
      {draft.reply === undefined && draft.quote && (
        <div className="threadQuote">{draft.quote}</div>
      )}
      {detached && (
        <small role="alert">
          Texto modificado. Copia tu borrador y vuelve a seleccionar el
          fragmento.
        </small>
      )}
      <textarea
        ref={editor}
        rows={3}
        aria-label={
          draft.reply !== undefined
            ? "Tu respuesta"
            : draft.change
              ? "Texto propuesto"
              : "Nuevo comentario"
        }
        value={draft.body}
        placeholder={
          draft.reply !== undefined
            ? "Escribe una respuesta…"
            : draft.change
              ? "Escribe el reemplazo…"
              : "Escribe un comentario…"
        }
        onChange={(e) => edit({ ...draft, body: e.target.value })}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return;
          if (e.key === "Escape") cancel();
          if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            post();
          }
        }}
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
  const rail = (
    <div className="threadRail">
      <div className="between">
        <div className="flex">
          {[false, true].map((done) => (
            <Btn
              key={String(done)}
              disabled={!!draft}
              aria-pressed={done === resolved}
              onClick={() => {
                filter(done);
                select(undefined);
              }}
            >
              {done ? "Resueltos" : "Activos"} ·{" "}
              {notes.filter((n) => !!n.done === done).length}
            </Btn>
          ))}
        </div>
        {writable && !draft && (
          <Btn label="Añadir comentario" onClick={() => begin()}>
            <MessageSquarePlus />
          </Btn>
        )}
      </div>
      {draft?.reply === undefined && composer}
      {!threads.length && !draft && (
        <p className="threadEmpty">
          {resolved
            ? "No hay conversaciones resueltas."
            : writable
              ? "Selecciona texto y presiona Ctrl o ⌘ + Alt + M para comentarlo."
              : "No hay comentarios activos."}
        </p>
      )}
      {threads.map(({ note: n, i }) => (
        <article
          key={i}
          ref={active === i ? current : null}
          className="thread"
          data-active={active === i}
        >
          {n.quote &&
            (ed && attached(ed.state.doc, n) ? (
              <Btn
                className="threadQuote"
                label={"Ir al texto: " + n.quote}
                onClick={() => {
                  select(i);
                  if (window.matchMedia("(max-width:900px)").matches) close();
                  ed.chain()
                    .focus()
                    .setTextSelection({ from: n.from, to: n.to })
                    .scrollIntoView()
                    .run();
                }}
              >
                {n.quote}
              </Btn>
            ) : (
              <div className="threadQuote">
                <b>Texto modificado</b> · {n.quote}
              </div>
            ))}
          {n.change && <strong>Cambio propuesto</strong>}
          {n.done && <small>{n.done}</small>}
          <Message entry={n} />
          {n.replies?.map((r, j) => (
            <Message key={j} entry={typeof r === "string" ? { body: r } : r} />
          ))}
          {draft?.reply === i && composer}
          {writable &&
            !draft &&
            (n.done ? (
              !n.change && <Btn onClick={() => resolve(i)}>Reabrir</Btn>
            ) : (
              <div className="threadActions">
                <Btn onClick={() => begin(false, i)}>
                  <ReplyIcon />
                  Responder
                </Btn>
                {n.change ? (
                  <>
                    <Btn
                      disabled={
                        !canPropose || !ed || !replaceable(ed.state.doc, n)
                      }
                      onClick={() => resolve(i, "Aceptado")}
                    >
                      Aceptar
                    </Btn>
                    <Btn onClick={() => resolve(i, "Rechazado")}>Rechazar</Btn>
                  </>
                ) : (
                  <Btn onClick={() => resolve(i, "Resuelto")}>
                    <Check />
                    Resolver
                  </Btn>
                )}
              </div>
            ))}
        </article>
      ))}
    </div>
  );
  return { begin, activate, rail, hasDraft };
}
