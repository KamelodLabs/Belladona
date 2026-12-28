import { describe, expect, test } from "vitest";
import { isTableReview } from "./review-guard";

const cell = {
  docId: "d",
  columnId: "c",
  revision: 1,
  run: {
    state: "answered",
    answer: { type: "text", value: "x" },
    text: "x",
    citationIds: ["q"],
  },
  human: { state: "unverified" },
  history: [],
};
const citation = {
  id: "q",
  number: 1,
  source: { type: "document", docId: "d", version: 1 },
  quote: "x",
  language: "es",
  location: "located",
  checks: {
    origin: { result: "passed" },
    verbatim: { result: "passed" },
    support: { result: "passed" },
    currency: { result: "not_checked" },
    at: 1,
  },
  human: { state: "unverified" },
  at: 0,
};
const table = {
  documentIds: ["d"],
  columns: [
    { id: "c", name: "C", instruction: "i", type: "text", revision: 1 },
  ],
  cells: [cell],
  citations: [citation],
  state: "finished",
};
const change = (patch: object) => ({
  ...table,
  cells: [{ ...cell, ...patch }],
});

describe("table review guard", () => {
  test("accepts a well formed review", () => {
    expect(isTableReview(table)).toBe(true);
  });
  test.each([
    ["an unknown key", { ...table, extra: 1 }],
    [
      "an unknown column key",
      { ...table, columns: [{ ...table.columns[0], x: 1 }] },
    ],
    ["an unknown cell key", change({ verified: true })],
    [
      "a verification without a person",
      change({ human: { state: "verified" } }),
    ],
    [
      "an unknown key in a human state",
      change({ human: { state: "unverified", by: "agent" } }),
    ],
    ["an unknown run state", change({ run: { state: "done" } })],
    [
      "an answer of another shape",
      change({ run: { ...cell.run, answer: { type: "amount", value: "1" } } }),
    ],
    [
      "a key inside a check",
      {
        ...table,
        citations: [
          {
            ...citation,
            checks: { ...citation.checks, origin: { result: "passed", ok: 1 } },
          },
        ],
      },
    ],
  ])("rejects %s", (_, value) => {
    expect(isTableReview(value)).toBe(false);
  });
});
