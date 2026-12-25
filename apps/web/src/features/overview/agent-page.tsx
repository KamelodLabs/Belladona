// The Agente screens of the design around the engine in `Chat`: home, the
// thread and the draft beside it. It draws; `Chat` decides.
import { useState, type ReactNode, type Ref } from "react";
import type { Confirmation, Message } from "../../contracts";
import { DraftPanel, Home, rows } from "../agent";
import { Toast } from "@/shared/ui";
import { jobs } from "./agent-records";
import { memberOf } from "./member";
import { confirmAction } from "./confirm";
import { day, mayWrite } from "./model";
import { download, go, toast, update, useApp, visit } from "./store";

export type DraftView = { docId: string; title: string; text: string };

export function useConfirmations(current?: { id: string }) {
  const { p } = useApp();
  const [done, setDone] = useState<{ text: string; tasks: string[] }>();
  /** The card the person is looking at, as the port names it. */
  const card = (m: Message | undefined, c: Confirmation) =>
    current && m?.events
      ? {
          chatId: current.id,
          turnId: m.events[0]!.turnId,
          confirmationId: c.id,
        }
      : undefined;
  return {
    done,
    dismiss: () => setDone(undefined),
    handlers: (m?: Message) => ({
      external: p.external === "Sí",
      readOnly: !mayWrite(p),
      // Success is said only once the decision is stored.
      async onConfirm(c: Confirmation, out: boolean) {
        const on = card(m, c);
        if (!on) return false;
        const result = await confirmAction({
          ...on,
          type: "confirm",
          send: out,
          items: c.items,
        });
        if (!result) return false;
        const count = result.tasks.length;
        const sent = !!c.outbound && (!c.option || out);
        setDone({
          text:
            "Hecho: " +
            (count
              ? count + " plazos creados" + (sent ? " y resumen enviado" : "")
              : "envío registrado"),
          tasks: result.tasks,
        });
        return true;
      },
      async onRequest(c: Confirmation, out = true) {
        const on = card(m, c);
        return (
          !!on && !!(await confirmAction({ ...on, type: "request", send: out }))
        );
      },
      onCancel(c: Confirmation) {
        const on = card(m, c);
        if (on) void confirmAction({ ...on, type: "cancel" });
      },
      onResume() {
        if (current && m?.events)
          void confirmAction({ chatId: current.id, type: "resume" });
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
  const { list, get, db } = useApp();
  const [now] = useState(() => Date.now());
  const next = jobs(db.items, memberOf(db)).find((j) => !j.paused && j.next);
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
