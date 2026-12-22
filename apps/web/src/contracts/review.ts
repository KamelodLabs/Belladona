// A tabular review run as an ordered event stream (SSE `cell_update`). The grid
// renders only these events, so the local engine and the Go backend are
// interchangeable producers.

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
