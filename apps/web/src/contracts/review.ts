// A tabular review run as an ordered event stream (SSE `cell_update`). The grid

// renders only these events, so the local engine and the Go backend are
// interchangeable producers.

type Stamp = { by: string; at: number };
import type { StoredCitation } from "./entities";
import type { HumanState } from "./verification";

/** green conforme · yellow revisar · red riesgo · grey sin dato. */
export const reviewFlags = ["green", "yellow", "red", "grey"] as const;
export type ReviewFlag = (typeof reviewFlags)[number];

export type CellStatus = "pending" | "generating" | "done" | "error";

type Body =
  /** The cells the run will fill; they all become `pending`. */
  | { type: "run_start"; cells: { docId: string; column: number }[] }
  | {
      type: "cell_update";
      docId: string;
      column: number;
      status: Exclude<CellStatus, "pending">;
      answer?: string;
      flag?: ReviewFlag;
      reasoning?: string;
      /** Verbatim passage of the document that supports `answer`. */
      quote?: string;
      /** Why the cell failed; set with `status: "error"`. */
      message?: string;
    }
  /** Always the last event of a run. */
  | { type: "run_done"; reason: "complete" | "cancelled" };

/** `seq` starts at 1 and increases by one within a run; it is the SSE event id. */
export type ReviewEvent = { seq: number; runId: string } & Body;

// Table review (`data-contract-delta.md` §5).

export type AnswerType =
  "text" | "date" | "amount" | "number" | "yes_no" | "verdict" | "option";
export type Verdict =
  "complies" | "deviation" | "unacceptable" | "missing_data";

export type ReviewColumn = {
  id: string;
  name: string;
  instruction: string;
  type: AnswerType;
  /** Rises with every change of the instruction; older cells become stale. */
  revision: number;
  /** When the instruction last changed. */
  changedAt?: number;
  /** The playbook threshold shown in `Se compara contra`. */
  compare?: string;
  /** Column width in pixels. */
  width?: number;
  hidden?: boolean;
};

export type Answer =
  | { type: "text" | "option" | "date"; value: string }
  | { type: "amount" | "number"; value: number }
  | { type: "yes_no"; value: boolean }
  | { type: "verdict"; value: Verdict };

export type CellRun =
  | { state: "not_run" }
  | { state: "running" }
  | {
      state: "answered";
      answer: Answer;
      text: string;
      citationIds: string[];
      why?: string;
    }
  | {
      state: "not_found";
      terms: string[];
      pagesRead: number;
      pagesTotal: number;
    }
  | { state: "failed"; reason: string };

export type CellChange = {
  change: "answered" | "edited" | "verified" | "needs_review" | "problem";
  by: string;
  at: number;
  detail?: string;
};

export type ReviewCell = {
  docId: string;
  columnId: string;
  revision: number;
  run: CellRun;
  /** Set when a person wrote the answer. A rerun never overwrites it. */
  edited?: Stamp;
  human: HumanState;
  locked?: Stamp;
  history: CellChange[];
};

/** A stored agent answer about the table. */
export type TableAnswer = {
  question: string;
  trace: string;
  intro: string;
  points: {
    title: string;
    text: string;
    link: string;
    cells: { docId: string; columnId: string }[];
  }[];
  caveats: string[];
  /** Columns the answer did not need; hidden while it is open. */
  hidden?: string[];
};

export type TableReview = {
  documentIds: string[];
  columns: ReviewColumn[];
  cells: ReviewCell[];
  /** `text` of a citation is never trusted: the stored document is read. */
  citations: StoredCitation[];
  /** Group of each document, shown when `groupBy` names it. */
  groups?: Record<string, string>;
  groupBy?: string;
  /** The playbook version is copied, so later changes do not alter the review. */
  playbook?: { id: string; version: number; name: string; party?: string };
  law?: string;
  currency?: string;
  /** Said in the footer, such as that the texts are samples. */
  note?: string;
  state: "draft" | "running" | "stopped" | "finished" | "closed";
  startedAt?: number;
  finishedAt?: number;
  by?: string;
  asked?: TableAnswer;
};
