// The one place where agent events become UI state. The local engine and the
// Go backend both feed `reduceTurn`; the interface renders only its result.
import type {
  AgentEvent,
  Confirmation,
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
  ask?: Body<"ask_input">;
  error?: ApiError;
  progress?: Body<"progress">;
  sources?: Body<"source_read">[];
  toVerify?: string[];
  receipt?: Body<"scope_receipt">;
  law?: string;
  coverage?: Body<"no_coverage">;
  confirmation?: Confirmation;
  draft?: Body<"draft">;
  pause?: Body<"paused">;
  resumed?: "person" | "paid_reset" | "ceiling_raised";
  phase:
    | "running"
    | "complete"
    | "stopped"
    | "error"
    | "awaiting_input"
    | "awaiting_confirmation"
    | "awaiting_approval"
    | "paused";
  /** Last applied `seq`; an event at or below it is a replay. */
  seq: number;
};

type Body<T extends AgentEvent["type"]> = Omit<
  Extract<AgentEvent, { type: T }>,
  "seq" | "turnId" | "type"
>;
function body<E extends AgentEvent>(event: E) {
  const rest: Partial<E> = { ...event };
  delete rest.seq;
  delete rest.turnId;
  delete rest.type;
  return rest as Omit<E, "seq" | "turnId" | "type">;
}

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
  // A paused turn takes one thing: somebody resuming it.
  const resumes = turn.phase === "paused" && event.type === "resumed";
  if ((turn.phase !== "running" && !resumes) || event.seq <= turn.seq)
    return turn;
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
      return { ...next, ask: body(event) };
    case "progress":
      return { ...next, progress: body(event) };
    case "source_read":
      return {
        ...next,
        sources: [
          ...(turn.sources ?? []).filter((s) => s.docId !== event.docId),
          body(event),
        ],
      };
    case "to_verify":
      return { ...next, toVerify: event.items };
    case "scope_receipt":
      return { ...next, receipt: body(event) };
    case "applied_law":
      return { ...next, law: event.text };
    case "no_coverage":
      return { ...next, coverage: body(event) };
    case "confirmation":
      return { ...next, confirmation: event.confirmation };
    case "draft":
      return { ...next, draft: body(event) };
    case "paused":
      return { ...next, pause: body(event) };
    case "resumed":
      return { ...next, phase: "running", resumed: event.cause };
    case "error":
      return { ...next, error: event.error };
    case "turn_done":
      return { ...next, phase: event.reason };
  }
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
