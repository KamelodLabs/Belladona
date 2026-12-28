import { describe, expect, test } from "vitest";
import type {
  CheckResult,
  Document,
  ReviewCell,
  StoredCitation,
  TableReview,
} from "../../contracts";
import {
  bulkPreview,
  bulkVerify,
  cellGate,
  columnFilter,
  columnValues,
  counters,
  exportRows,
  highlight,
  isStale,
  setHuman,
  sortedDocuments,
  withInstruction,
  xlsx,
} from "./model";
import { isTableReview } from "../../contracts/review-guard";
import { failedColumn, laborReview, leaseReview, running } from "./fixtures";

const doc = (id: string, text: string): Document => ({
  id,
  kind: "doc",
  name: id + ".pdf",
  at: 1,
  text,
});
const cite = (
  id: string,
  docId: string,
  quote: string,
  checks: Partial<Record<string, CheckResult>> = {},
): StoredCitation => ({
  id,
  number: 1,
  source: { type: "document", docId, version: 1 },
  quote,
  language: "es",
  location: "located",
  checks: {
    origin: { result: checks.origin ?? "passed" },
    verbatim: { result: checks.verbatim ?? "passed" },
    support: { result: checks.support ?? "passed" },
    currency: { result: checks.currency ?? "not_checked" },
    at: 1,
  },
  human: { state: "unverified" },
  at: 0,
});
const cell = (
  docId: string,
  text: string,
  ids: string[],
  patch: Partial<ReviewCell> = {},
): ReviewCell => ({
  docId,
  columnId: "c",
  revision: 1,
  run: {
    state: "answered",
    answer: { type: "text", value: text },
    text,
    citationIds: ids,
  },
  human: { state: "unverified" },
  history: [],
  ...patch,
});
const ids = ["ok", "gone", "partial", "nocite", "review", "stale", "missing"];
const docs = ids.map((id) => doc(id, "La renta es de 100 pesos."));
const review: TableReview = {
  documentIds: ids,
  columns: [
    { id: "c", name: "Renta", instruction: "i", type: "text", revision: 1 },
  ],
  citations: [
    cite("ok", "ok", "La renta es de 100"),
    cite("gone", "gone", "La renta es de 900"),
    cite("partial", "partial", "La renta", { support: "partial" }),
    cite("review", "review", "La renta"),
    cite("stale", "stale", "La renta"),
  ],
  cells: [
    cell("ok", "100", ["ok"]),
    cell("gone", "900", ["gone"]),
    cell("partial", "100", ["partial"]),
    cell("nocite", "100", []),
    cell("review", "100", ["review"], {
      human: { state: "needs_review", by: "a", at: 1 },
    }),
    cell("stale", "100", ["stale"], { revision: 0 }),
    cell("missing", "", [], {
      run: { state: "not_found", terms: ["x"], pagesRead: 1, pagesTotal: 1 },
    }),
  ],
  state: "finished",
};
const at = (docId: string) => review.cells.find((c) => c.docId === docId)!;
const get = (id: string) => docs.find((d) => d.id === id);
const person = { type: "member", id: "m" } as const;

describe("verification gate", () => {
  test("a person verifies only a cell whose quote is in the stored text", () => {
    expect(
      setHuman(review, at("ok"), "verified", person, get, 5)?.human,
    ).toEqual({ state: "verified", by: "m", at: 5 });
    for (const id of ["gone", "nocite", "stale", "missing"])
      expect(
        setHuman(review, at(id), "verified", person, get, 5),
      ).toBeUndefined();
  });
  test("a citation of another document does not count", () => {
    const borrowed = cell("nocite", "100", ["ok"]);
    expect(cellGate(review, borrowed, get)).toBe("no_source");
  });
  test("no agent verifies", () => {
    const agent = { type: "agent", onBehalfOf: "m" } as const;
    expect(
      setHuman(review, at("ok"), "verified", agent, get, 5),
    ).toBeUndefined();
  });
  test("a cell without source can still be marked for review", () => {
    expect(
      setHuman(review, at("nocite"), "needs_review", person, get, 5)?.human
        .state,
    ).toBe("needs_review");
  });
  test("bulk keeps only cells with every check passed and reports the rest", () => {
    const preview = bulkPreview(review, ids, get);
    expect(preview.eligible.map((c) => c.docId)).toEqual(["ok"]);
    expect(preview.unverified).toBe(6);
    expect(preview.excluded.map((c) => [c.docId, c.reason])).toEqual([
      ["gone", "no_source"],
      ["partial", "check_not_passed"],
      ["nocite", "no_source"],
      ["review", "needs_review"],
      ["stale", "stale"],
      ["missing", "no_source"],
    ]);
  });
  test("bulk verification gates each cell again and writes one entry each", () => {
    const changed = { ...review, documentIds: ids };
    const result = bulkVerify(changed, ids, person, get, 9);
    expect(result.verified).toBe(1);
    expect(result.refused).toHaveLength(6);
    const done = result.review.cells.filter(
      (c) => c.human.state === "verified",
    );
    expect(done.map((c) => c.docId)).toEqual(["ok"]);
    expect(done[0]!.history).toEqual([
      { change: "verified", by: "m", at: 9, detail: "Verificada en grupo" },
    ]);
  });
});

test("not found, failed and not run are counted apart from the states", () => {
  const mixed: TableReview = {
    ...review,
    cells: [
      at("ok"),
      at("missing"),
      cell("a", "", [], { run: { state: "failed", reason: "x" } }),
      cell("b", "", [], { run: { state: "not_run" } }),
    ],
  };
  expect(counters(mixed)).toEqual({
    unverified: 2,
    verified: 0,
    needs_review: 0,
    problem: 0,
    not_found: 1,
    failed: 1,
    not_run: 1,
    deviation: 0,
  });
  expect(highlight(mixed, "not_found").map((c) => c.docId)).toEqual([
    "missing",
  ]);
});

test("changing a question makes its cells stale, verified ones unverified", () => {
  const verified = {
    ...review,
    cells: [
      { ...at("ok"), human: { state: "verified", by: "m", at: 1 } as const },
    ],
  };
  const next = withInstruction(verified, "c", { instruction: "otra" }, 7);
  expect(isStale(next, next.cells[0]!)).toBe(true);
  expect(next.cells[0]!.human.state).toBe("unverified");
});

test("exports keep the state and neutralize formulas", () => {
  const evil: TableReview = {
    ...review,
    documentIds: ["ok"],
    cells: [cell("ok", "=HYPERLINK(1)", ["ok"])],
  };
  const rows = exportRows(evil, () => doc("ok", "x"));
  expect(rows[1]).toEqual([
    "ok.pdf",
    "'=HYPERLINK(1)",
    "Sin verificar",
    "La renta es de 100",
  ]);
  for (const start of ["+", "-", "@", "\t", "\r"])
    expect(
      exportRows({ ...evil, cells: [cell("ok", start + "1", [])] }, () =>
        doc("ok", "x"),
      )[1]![1],
    ).toBe("'" + start + "1");
  const file = new TextDecoder().decode(xlsx(rows, { level: 0 }));
  expect(file).toContain("xl/worksheets/sheet1.xml");
  expect(file).toContain('t="inlineStr"');
  expect(file).not.toContain("<f>");
});

test("the sample reviews pass the guard and match the counts of the frames", () => {
  const { review: lease, docs: files } = leaseReview();
  const t = lease.table!;
  expect(isTableReview(t)).toBe(true);
  expect(counters(t)).toMatchObject({
    unverified: 77,
    verified: 25,
    needs_review: 7,
    problem: 3,
    not_found: 6,
    deviation: 5,
  });
  const read = (id: string) => files.find((d) => d.id === id);
  const failed = failedColumn(lease).table!;
  expect(counters(failed)).toMatchObject({
    unverified: 73,
    needs_review: 6,
    problem: 2,
    failed: 6,
    not_found: 5,
  });
  const preview = bulkPreview(failed, ["lease-6", "lease-7", "lease-8"], read);
  expect(preview.unverified).toBe(23);
  expect(preview.eligible).toHaveLength(21);
  expect(preview.excluded.map((c) => c.reason).sort()).toEqual([
    "needs_review",
    "no_source",
    "no_source",
  ]);
  expect(counters(running(lease).table!)).toMatchObject({
    unverified: 22,
    verified: 16,
  });
  expect(counters(laborReview().review.table!)).toMatchObject({
    unverified: 76,
    verified: 16,
    needs_review: 3,
    problem: 1,
  });
});

test("a column filter lights only that column", () => {
  const t = leaseReview().review.table!;
  const id = t.columns[4]!.id;
  const values = columnValues(t, id);
  const total = t.cells.filter((c) => c.columnId === id).length;
  expect(values.reduce((n, [, count]) => n + count, 0)).toBe(total);
  const [text, count] = values.find(([text]) => text === "No encontrado")!;
  const lit = highlight(t, columnFilter(id, text));
  expect(lit).toHaveLength(count);
  expect(lit.every((c) => c.columnId === id)).toBe(true);
  expect(count).toBeLessThan(highlight(t, "not_found").length);
});

test("A → Z sorts dates and amounts by value and leaves the unanswered last", () => {
  const t = leaseReview().review.table!;
  const value = (docId: string, columnId: string) => {
    const run = t.cells.find(
      (c) => c.docId === docId && c.columnId === columnId,
    )!.run;
    return run.state === "answered" ? run.answer.value : undefined;
  };
  for (const column of t.columns.filter((c) => c.type === "date")) {
    const dates = sortedDocuments(t, column.id)
      .map((d) => value(d, column.id))
      .filter(Boolean) as string[];
    expect(dates).toEqual(dates.toSorted());
  }
  const id = t.columns[4]!.id;
  const last = sortedDocuments(t, id).at(-1)!;
  expect(value(last, id)).toBeUndefined();
});
