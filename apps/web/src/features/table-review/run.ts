// The local producer of a review run, on the same engine as before. It lives
// outside React so cells keep arriving after the person leaves the screen.
import type {
  Document,
  Review,
  ReviewCell,
  ReviewColumn,
  StoredCitation,
  TableReview,
} from "../../contracts";
import { verifyQuote } from "../overview/citations";
import { analyze } from "../overview/review-engine";
import { find, update } from "../overview/store";
import { cellKey } from "./model";

const timers = new Map<string, ReturnType<typeof setInterval>>();

/** One answer of the local engine. It never claims to have checked support. */
export function answer(
  doc: Document | undefined,
  column: ReviewColumn,
  cell: ReviewCell,
): { cell: ReviewCell; citation?: StoredCitation } {
  const base = {
    ...cell,
    revision: column.revision,
    human: { state: "unverified" } as const,
  };
  // A line labelled with the column name is the answer as written.
  const line = doc?.text
    ?.split(/\n|\f/)
    .find((l) => l.startsWith(column.name + ": "));
  const result = line
    ? {
        ok: true as const,
        quote: line,
        answer: line.slice(column.name.length + 2),
      }
    : doc
      ? analyze(doc, column.name)
      : { ok: false as const, message: "El documento ya no existe." };
  if (!result.ok)
    return {
      cell: { ...base, run: { state: "failed", reason: result.message } },
    };
  const pages = doc!.text!.split("\f").length;
  if (result.quote === "Sin evidencia")
    return {
      cell: {
        ...base,
        run: {
          state: "not_found",
          terms: [column.name],
          pagesRead: pages,
          pagesTotal: pages,
        },
      },
    };
  const id = `${cell.docId}-${column.id}-${column.revision}`;
  const at = doc!.at;
  const citation: StoredCitation = {
    id,
    number: 1,
    source: { type: "document", docId: cell.docId, version: at },
    quote: result.quote,
    language: "es",
    location: verifyQuote(doc!.text, result.quote).verified
      ? "located"
      : "not_located",
    checks: {
      origin: { result: "passed" },
      verbatim: {
        result: verifyQuote(doc!.text, result.quote).verified
          ? "passed"
          : "failed",
      },
      support: { result: "not_checked" },
      currency: { result: "not_checked" },
      at,
    },
    human: { state: "unverified" },
    at: 0,
  };
  return {
    citation,
    cell: {
      ...base,
      run: {
        state: "answered",
        answer: { type: "text", value: result.answer },
        text: result.answer,
        citationIds: [id],
      },
      history: [...cell.history, { change: "answered", by: "agent", at }],
    },
  };
}

/** Fills the cells of one document, leaving manual and locked ones alone. */
export function fill(
  table: TableReview,
  docId: string,
  keys: string[],
  doc: Document | undefined,
): TableReview {
  const made: StoredCitation[] = [];
  const cells = table.cells.map((cell) => {
    if (cell.docId !== docId || !keys.includes(cellKey(cell))) return cell;
    const column = table.columns.find((c) => c.id === cell.columnId);
    if (!column || cell.locked) return cell;
    if (cell.edited) return cell;
    const next = answer(doc, column, cell);
    if (next.citation) made.push(next.citation);
    return next.cell;
  });
  const ids = new Set(made.map((c) => c.id));
  return {
    ...table,
    cells,
    citations: [...table.citations.filter((c) => !ids.has(c.id)), ...made],
  };
}

const tableOf = (id: string) => (find(id) as Review | undefined)?.table;

export function stopRun(id: string) {
  clearInterval(timers.get(id));
  timers.delete(id);
  const table = tableOf(id);
  if (table?.state !== "running") return;
  update(
    id,
    {
      table: {
        ...table,
        state: "stopped",
        cells: table.cells.map((c) =>
          c.run.state === "running" ? { ...c, run: { state: "not_run" } } : c,
        ),
      },
    },
    "",
    true,
  );
}

/** Marks the cells as running and fills one document at a time. */
export function startRun(id: string, keys: string[]) {
  const table = tableOf(id);
  if (!table || !keys.length) return;
  clearInterval(timers.get(id));
  const targets = table.cells.filter(
    (c) => keys.includes(cellKey(c)) && !c.locked && !c.edited,
  );
  const running = new Set(targets.map(cellKey));
  update(
    id,
    {
      table: {
        ...table,
        state: "running",
        startedAt: Date.now(),
        finishedAt: undefined,
        cells: table.cells.map((c) =>
          running.has(cellKey(c))
            ? {
                ...c,
                run: { state: "running" },
                human: { state: "unverified" },
              }
            : c,
        ),
      },
    },
    "",
    true,
  );
  const queue = [...new Set(targets.map((c) => c.docId))];
  timers.set(
    id,
    setInterval(() => {
      const now = tableOf(id);
      const docId = queue.shift();
      if (!now || !docId) return stopRun(id);
      const next = fill(
        now,
        docId,
        [...running],
        find(docId) as Document | undefined,
      );
      update(
        id,
        {
          table: queue.length
            ? next
            : { ...next, state: "finished", finishedAt: Date.now() },
        },
        "",
        true,
      );
      if (!queue.length) {
        clearInterval(timers.get(id));
        timers.delete(id);
      }
    }, 300),
  );
}
