import type { CellStatus, ReviewEvent, ReviewFlag } from "../../contracts";
import { columnTitle } from "./review-columns";

export const flagLabel: Record<ReviewFlag, string> = {
  green: "Conforme",
  yellow: "Revisar",
  red: "Riesgo",
  grey: "Sin dato",
};
const flagByRisk: Record<string, ReviewFlag> = {
  Aceptable: "green",
  Negociar: "yellow",
  "Requiere revisión": "yellow",
  Inaceptable: "red",
  Ausente: "grey",
};
/** Maps the verdict of `evaluate` onto the four-colour flag. */
export const flagOfRisk = (risk: string): ReviewFlag =>
  flagByRisk[risk] ?? "grey";
export const matchesFlag = (filter: string, flags: ReviewFlag[]) =>
  filter === "todas" || flags.includes(filter as ReviewFlag);

export type CellView = {
  status: CellStatus;
  answer?: string;
  flag?: ReviewFlag;
  reasoning?: string;
  quote?: string;
  message?: string;
};
export type RunState = {
  runId?: string;
  seq: number;
  running: boolean;
  cells: Record<string, CellView>;
};
export const idle: RunState = { seq: 0, running: false, cells: {} };
export const cellKey = (docId: string, column: number) => docId + ":" + column;

/** Folds the event stream into what the grid shows; stale events are ignored. */
export function reduce(state: RunState, event: ReviewEvent): RunState {
  if (event.type === "run_start")
    return {
      runId: event.runId,
      seq: event.seq,
      running: true,
      cells: Object.fromEntries(
        event.cells.map((c) => [
          cellKey(c.docId, c.column),
          { status: "pending" } as CellView,
        ]),
      ),
    };
  if (event.runId !== state.runId || event.seq <= state.seq) return state;
  if (event.type === "run_done")
    return {
      ...state,
      seq: event.seq,
      running: false,
      cells: Object.fromEntries(
        Object.entries(state.cells).map(([key, cell]) => [
          key,
          cell.status === "generating" ? { status: "pending" } : cell,
        ]),
      ),
    };
  const { status, answer, flag, reasoning, quote, message } = event;
  return {
    ...state,
    seq: event.seq,
    cells: {
      ...state.cells,
      [cellKey(event.docId, event.column)]: {
        status,
        answer,
        flag,
        reasoning,
        quote,
        message,
      },
    },
  };
}

export function csvRows(
  columns: string[],
  docs: { id: string; name: string }[],
  cell: (
    doc: { id: string; name: string },
    column: number,
  ) => {
    answer: string;
    flag: ReviewFlag;
  },
) {
  const titles = columns.map(columnTitle);
  return [
    ["Documento", ...titles.flatMap((t) => [t, t + " · Estado"])],
    ...docs.map((doc) => [
      doc.name,
      ...columns.flatMap((_, i) => {
        const { answer, flag } = cell(doc, i);
        return [answer, flagLabel[flag]];
      }),
    ]),
  ];
}

export type Correction = {
  at: number;
  by: string;
  before: string;
  after: string;
};
/** Corrections of one cell, newest first. Stored as JSON under `key-history`. */
export function readHistory(raw?: string): Correction[] {
  try {
    const list: unknown = JSON.parse(raw || "[]");
    return Array.isArray(list) ? (list as Correction[]) : [];
  } catch {
    return [];
  }
}
export const pushHistory = (raw: string | undefined, entry: Correction) =>
  JSON.stringify([entry, ...readHistory(raw)].slice(0, 20));

/** Splits `text` around the first occurrence of `quote`: [before, match, after]. */
export function splitQuote(
  text: string,
  quote: string,
): [string, string, string] {
  const at = quote && quote !== "Sin evidencia" ? text.indexOf(quote) : -1;
  return at < 0
    ? [text, "", ""]
    : [text.slice(0, at), quote, text.slice(at + quote.length)];
}
