// The agent turn as an ordered event stream (SSE). The UI renders only these
// events, so the local engine and the Go backend are interchangeable producers.
import type { ApiError } from "./api";

export const stepKinds = ["search", "read", "tool", "reasoning"] as const;
export type StepKind = (typeof stepKinds)[number];

type Body =
  | { type: "turn_start"; chatId: string; question: string }
  | { type: "step_start"; stepId: string; kind: StepKind; label: string }
  | { type: "step_done"; stepId: string; ok: boolean; detail?: string }
  /** Append `text` to the answer. */
  | { type: "content_delta"; text: string }
  /**
   * `version` is the `at` of the cited document. `verified` means the server found
   * `quote` verbatim in that version; `range` then holds its character offsets.
   */
  | {
      type: "citation";
      citationId: string;
      docId: string;
      version: number;
      quote: string;
      verified: boolean;
      range?: { from: number; to: number };
    }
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
  | { type: "ask_input"; inputId: string; prompt: string; choices?: string[] }
  | { type: "error"; error: ApiError }
  /** Always the last event of a turn. */
  | {
      type: "turn_done";
      reason: "complete" | "stopped" | "error" | "awaiting_input";
    };

/** `seq` starts at 1 and increases by one within a turn; it is the SSE event id. */
export type AgentEvent = { seq: number; turnId: string } & Body;
