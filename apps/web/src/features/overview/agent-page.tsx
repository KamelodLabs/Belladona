// The Agente screens of the design around the engine in `Chat`: home, the
// thread and the draft beside it. It draws; `Chat` decides.
import { useState, type ReactNode, type Ref } from "react";
import type { Confirmation, Message } from "../../contracts";
import { DraftPanel, Home, isBlocked, rows, settle, turnFrom } from "../agent";
import { Toast } from "@/shared/ui";
import { jobs } from "./actions";
import { day, row } from "./model";
import { download, go, save, toast, update, useApp, visit } from "./store";

export type DraftView = { docId: string; title: string; text: string };

export function useConfirmations(current?: {
  id: string;
  kind: "chat";
  messages?: Message[];
}) {
  const { get, p } = useApp();
  const [done, setDone] = useState<{ text: string; tasks: string[] }>();
  const store = (m: Message, events: NonNullable<Message["events"]>) => {
    const chat = current && get(current.id);
    if (chat?.kind !== "chat") return;
    void save(
      {
        ...chat,
        messages: (chat.messages ?? []).map((x, i) =>
          current!.messages![i] === m ? { ...x, events } : x,
        ),
      },
      "",
      true,
    );
  };
  const change = (m: Message, c: Confirmation) =>
    store(m, settle(m.events!, c));
  return {
    done,
    dismiss: () => setDone(undefined),
    handlers: (m?: Message) => ({
      external: p.external === "Sí",
      onConfirm(c: Confirmation, out: boolean) {
        if (!m?.events) return;
        const stored = turnFrom(m).confirmation;
        if (stored?.state !== "pending" || c.authority === "denied") return;
        // What was stored is what was approved: a caller's copy cannot drop it.
        if (isBlocked(c, out) || isBlocked(stored, out)) return;
        const tasks = (c.items ?? []).map((item) => {
          const task = row("task", item.name, {
            matter: get(current?.id)?.matter,
            date: item.date + "T12:00",
            owner: item.owner,
            status: "Pendiente",
            tag: "Plazo",
            // A proposed deadline sends no reminders until a person confirms it.
            confirmed: false,
          });
          void save(task, "Plazo creado", true);
          return task.id;
        });
        const sent = !!c.outbound && (!c.option || out);
        const to = c.outbound?.recipients[0]?.name;
        const summary = tasks.length
          ? tasks.length + " plazos creados en la Agenda"
          : "Envío registrado para " + to;
        change(m, {
          ...c,
          state: "done",
          result: c.result ?? {
            summary,
            note: tasks.length
              ? (sent ? "Envié el resumen a " + to + ". " : "") +
                "Los plazos los revisas y marcas como verificados desde la Agenda del expediente."
              : "Nada más salió del despacho.",
            undo: tasks.length ? "Deshacer plazos" : undefined,
          },
        });
        setDone({
          text:
            "Hecho: " +
            (tasks.length
              ? tasks.length +
                " plazos creados" +
                (sent ? " y resumen enviado" : "")
              : "envío registrado"),
          tasks,
        });
      },
      onRequest(c: Confirmation, out = true) {
        if (isBlocked(c, out)) return;
        if (!m?.events || !c.approval) return;
        const approval = { ...c.approval, state: "pending" as const };
        // What was left out stays out of what gets approved and later run.
        change(
          m,
          c.option && !out
            ? {
                ...c,
                verb: "Crear plazos",
                option: undefined,
                outbound: undefined,
                approval: { ...approval, effects: undefined },
              }
            : { ...c, approval },
        );
      },
      onCancel(c: Confirmation) {
        if (!m?.events) return;
        change(
          m,
          c.approval?.state === "pending"
            ? { ...c, approval: { ...c.approval, state: "needed" } }
            : { ...c, state: "cancelled" },
        );
      },
      onResume() {
        if (!m?.events) return;
        store(m, [
          ...m.events.filter((e) => e.type !== "turn_done"),
          {
            type: "turn_done",
            reason: "paused",
            seq: m.events.length,
            turnId: m.events[0]!.turnId,
          },
          {
            type: "resumed",
            cause: "person",
            seq: m.events.length + 1,
            turnId: m.events[0]!.turnId,
          },
        ]);
      },
    }),
    undo() {
      done?.tasks.forEach((id) => void update(id, { trash: true }, ""));
      setDone(undefined);
    },
  };
}

export function AgentPage({
  fresh,
  composer,
  thread,
  scroller,
  above,
  onExample,
  draft,
  closeDraft,
  confirmations,
}: {
  fresh: boolean;
  composer: ReactNode;
  thread: ReactNode;
  scroller: Ref<HTMLDivElement>;
  /** Controls over the composer, such as the way back to the end. */
  above?: ReactNode;
  onExample: (text: string) => void;
  draft?: DraftView & {
    version: string;
    paragraphs: string[];
    pending?: string[];
    writing?: boolean;
  };
  closeDraft: () => void;
  confirmations: ReturnType<typeof useConfirmations>;
}) {
  const { list, get, p } = useApp();
  const [now] = useState(() => Date.now());
  const next = jobs(p).find((j) => !j.paused && j.next);
  const toastCard = confirmations.done && (
    <Toast
      text={confirmations.done.text}
      tone="success"
      action={
        confirmations.done.tasks.length
          ? { label: "Deshacer plazos", run: confirmations.undo }
          : undefined
      }
      onClose={confirmations.dismiss}
    />
  );
  if (fresh)
    return (
      <div className="agPage">
        <Home
          composer={composer}
          recent={rows(
            list("chat").filter((c) => c.messages?.length),
            (id) => get(id)?.name ?? "Sin expediente",
            now,
          )}
          background={
            next && {
              name: next.goal,
              next: day(0, new Date(next.next)) + " " + next.next.slice(11, 16),
            }
          }
          onExample={onExample}
        />
      </div>
    );
  return (
    <div className="agPage" data-draft={draft ? true : undefined}>
      <div className="agColumn">
        <div className="agThread" ref={scroller}>
          {thread}
        </div>
        <div className="agDock">
          {above}
          {toastCard}
          {composer}
        </div>
      </div>
      {draft && (
        <DraftPanel
          title={draft.title}
          version={draft.version}
          paragraphs={draft.paragraphs}
          pending={draft.pending}
          writing={draft.writing}
          onClose={closeDraft}
          onExport={() => download(draft.title + ".txt", draft.text)}
          onOpen={() => {
            const doc = get(draft.docId);
            if (doc) visit(doc);
            else {
              toast("El borrador aún no está guardado.");
              go("/library");
            }
          }}
        />
      )}
    </div>
  );
}
