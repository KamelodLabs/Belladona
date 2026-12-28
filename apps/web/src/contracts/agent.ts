// The agent turn as an ordered event stream (SSE). The UI renders only these
// events, so the local engine and the Go backend are interchangeable producers.
import type { ApiError } from "./api";
import type { Citation } from "./verification";

export const actionTypes = [
  "send",
  "share",
  "export",
  "create_deadlines",
  "apply_changes",
  "publish_playbook",
  "buy_reset",
  "transfer_ownership",
  "trash_document",
  "archive_matter",
] as const;
export type ActionType = (typeof actionTypes)[number];
/** `Confirma`, `Pide aprobación`, `No puede`. */
export type Authority = "confirm" | "request" | "denied";
export type OutboundCheck = {
  recipients: { name: string; address: string }[];
  leaves: string;
  stays: string;
  warnings: { text: string; blocking: boolean }[];
};
export type Confirmation = {
  id: string;
  action: ActionType;
  title: string;
  /** Text of the primary button. */
  verb: string;
  will: string[];
  wont: string[];
  /** Deadlines the person can correct before confirming. */
  items?: {
    id: string;
    name: string;
    date: string;
    owner: string;
    source: string;
  }[];
  /** An optional outbound part the person can leave out. */
  option?: string;
  outbound?: OutboundCheck;
  authority: Authority;
  /** Why it needs someone else, and who. */
  approval?: {
    approver: string;
    title: string;
    reason: string;
    state: "needed" | "pending" | "withdrawn";
    sent?: string;
    effects?: [string, string][];
  };
  state: "pending" | "working" | "done" | "cancelled" | "failed";
  /** Shown as a record once done. */
  result?: { summary: string; note: string; undo?: string };
};
export type ReceiptItem = { docId: string; name: string; reason?: string };
export type Choice = { label: string; detail?: string };
export type PauseReason = "weekly_limit" | "own_ceiling" | "agent_read_only";

export const stepKinds = ["search", "read", "tool", "reasoning"] as const;
export type StepKind = (typeof stepKinds)[number];

type Body =
  | { type: "turn_start"; chatId: string; question: string }
  | { type: "step_start"; stepId: string; kind: StepKind; label: string }
  | { type: "step_done"; stepId: string; ok: boolean; detail?: string }
  /** The current action in words, never a tool name. */
  | {
      type: "progress";
      label: string;
      /** Seconds since the turn started. */
      elapsed?: number;
      read?: number;
      total?: number;
      running?: number;
      queued?: number;
      failed?: number;
      /** Documents still waiting, by name. */
      next?: string[];
      /** What the run has gathered so far. */
      found?: string;
    }
  | {
      type: "source_read";
      docId: string;
      name: string;
      percent: number;
      error?: string;
      terms?: string[];
    }
  | { type: "to_verify"; items: string[] }
  | {
      type: "scope_receipt";
      read: ReceiptItem[];
      skipped: ReceiptItem[];
      failed: ReceiptItem[];
      /** Terms searched when nothing was found. */
      searched?: string[];
    }
  | { type: "applied_law"; text: string }
  | { type: "no_coverage"; jurisdiction: string; detail: string }
  | { type: "confirmation"; confirmation: Confirmation }
  /** A document the agent is writing beside the conversation. */
  | {
      type: "draft";
      docId: string;
      title: string;
      version: string;
      sources: string[];
      paragraphs: string[];
      pending: string[];
    }
  | {
      type: "paused";
      reason: PauseReason;
      done: string[];
      pending: string[];
    }
  | { type: "resumed"; cause: "person" | "paid_reset" | "ceiling_raised" }
  /** Append `text` to the answer. */
  | { type: "content_delta"; text: string }
  /** A source for the answer so far. Its `human` state is always `unverified`. */
  | { type: "cited"; citation: Citation }
  /** A statement the agent could not support, as answer offsets. */
  | { type: "unsourced"; from: number; to: number }
  /** A change the user must accept. `before` is the exact text to replace. */
  | {
      type: "edit_proposal";
      proposalId: string;
      docId: string;
      before: string;
      after: string;
      rationale: string;
    }
  /** The turn pauses until the user answers. Free text when `choices` is absent. */
  | {
      type: "ask_input";
      inputId: string;
      prompt: string;
      choices?: string[];
      /** A line under the question, a line per choice and the button's verb. */
      context?: string;
      details?: string[];
      verb?: string;
    }
  | { type: "error"; error: ApiError }
  /** Always the last event of a turn. */
  | {
      type: "turn_done";
      reason:
        | "complete"
        | "stopped"
        | "error"
        | "awaiting_input"
        | "awaiting_confirmation"
        | "awaiting_approval"
        | "paused";
    };

/** `seq` starts at 1 and increases by one within a turn; it is the SSE event id. */
export type AgentEvent = { seq: number; turnId: string } & Body;
