// The one place where agent events become UI state. The local engine and the
// Go backend both feed `reduceTurn`; the interface renders only its result.
import type {
  AgentEvent,
  ApiError,
  Message,
  StepKind,
  StoredCitation,
  StoredProposal,
} from "../../contracts";
import { unverified } from "../verification";
import { stepKind } from "./turn-stream";

export type TurnStep = {
  id: string;
  kind: StepKind;
  label: string;
  state: "running" | "done" | "failed";
  detail?: string;
};
export type TurnProposal = Omit<StoredProposal, "state"> & {
  state: "pending" | "accepted" | "rejected";
};
export type Turn = {
  id: string;
  chatId: string;
  question: string;
  steps: TurnStep[];
  text: string;
  citations: StoredCitation[];
  unsourced: { from: number; to: number }[];
  proposals: TurnProposal[];
  ask?: { inputId: string; prompt: string; choices?: string[] };
  error?: ApiError;
  phase: "running" | "complete" | "stopped" | "error" | "awaiting_input";
  /** Last applied `seq`; an event at or below it is a replay. */
  seq: number;
};

export const newTurn = (question = ""): Turn => ({
  id: "",
  chatId: "",
  question,
  steps: [],
  text: "",
  citations: [],
  unsourced: [],
  proposals: [],
  phase: "running",
  seq: 0,
});

export function reduceTurn(turn: Turn, event: AgentEvent): Turn {
  if (turn.phase !== "running" || event.seq <= turn.seq) return turn;
  const next = { ...turn, seq: event.seq };
  switch (event.type) {
    case "turn_start":
      return {
        ...next,
        id: event.turnId,
        chatId: event.chatId,
        question: event.question,
      };
    case "step_start":
      return turn.steps.some((s) => s.id === event.stepId)
        ? next
        : {
            ...next,
            steps: [
              ...turn.steps,
              {
                id: event.stepId,
                kind: event.kind,
                label: event.label,
                state: "running",
              },
            ],
          };
    case "step_done":
      return {
        ...next,
        steps: turn.steps.map((s) =>
          s.id === event.stepId
            ? {
                ...s,
                state: event.ok ? "done" : "failed",
                detail: event.detail,
              }
            : s,
        ),
      };
    case "content_delta":
      return { ...next, text: turn.text + event.text };
    case "cited":
      return turn.citations.some((c) => c.id === event.citation.id)
        ? next
        : {
            ...next,
            citations: [
              ...turn.citations,
              // Whatever the event says: only a person verifies.
              { ...event.citation, human: unverified, at: turn.text.length },
            ],
          };
    case "unsourced":
      return {
        ...next,
        unsourced: [...turn.unsourced, { from: event.from, to: event.to }],
      };
    case "edit_proposal":
      return {
        ...next,
        proposals: [
          ...turn.proposals,
          {
            proposalId: event.proposalId,
            docId: event.docId,
            before: event.before,
            after: event.after,
            rationale: event.rationale,
            state: "pending",
          },
        ],
      };
    case "ask_input":
      return {
        ...next,
        ask: {
          inputId: event.inputId,
          prompt: event.prompt,
          choices: event.choices,
        },
      };
    case "error":
      return { ...next, error: event.error };
    case "turn_done":
      return { ...next, phase: event.reason };
  }
}

export type Status = {
  key:
    | "thinking"
    | "reading"
    | "writing"
    | "done"
    | "stopped"
    | "error"
    | "waiting";
  label: string;
};
/** `revealed` is whether the smoothed text has caught up with the stream. */
export function statusOf(turn: Turn, revealed: boolean): Status {
  switch (turn.phase) {
    case "stopped":
      return { key: "stopped", label: "Detenido" };
    case "error":
      return { key: "error", label: "No se pudo completar" };
    case "awaiting_input":
      return { key: "waiting", label: "Esperando tu respuesta" };
    case "complete":
      return revealed
        ? { key: "done", label: "Listo" }
        : { key: "writing", label: "Escribiendo" };
  }
  if (turn.text) return { key: "writing", label: "Escribiendo" };
  const reading = turn.steps.filter((s) => s.kind === "read");
  if (reading.some((s) => s.state === "running"))
    return {
      key: "reading",
      label:
        "Leyendo " +
        reading.length +
        (reading.length === 1 ? " documento" : " documentos"),
    };
  return { key: "thinking", label: "Pensando" };
}

/** A stored message as a finished turn, so one view renders live and saved answers. */
export function turnOf(msg: Message, fallback: StoredCitation[] = []): Turn {
  return {
    ...newTurn(msg.q),
    steps: (msg.steps ?? []).map((label, i) => ({
      id: "s" + i,
      kind: stepKind(label),
      label,
      state: "done",
    })),
    text: msg.a,
    citations: msg.citations ?? fallback,
    unsourced: msg.unsourced ?? [],
    proposals: (msg.proposals ?? []).map((p) => ({
      ...p,
      state: p.state ?? "pending",
    })),
    phase: msg.stopped ? "stopped" : "complete",
  };
}
