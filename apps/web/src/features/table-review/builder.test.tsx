import { describe, expect, test } from "vitest";
import { columnsOf, complete, estimate, playbooks } from "./playbooks";
import { answer } from "./run";

test("a playbook gives its columns, each with a question", () => {
  const [lease] = playbooks;
  expect(columnsOf(lease!)).toHaveLength(8);
  expect(
    columnsOf(lease!).every((c) => c.instruction && c.revision === 1),
  ).toBe(true);
  expect(playbooks.map((p) => p.columns.length)).toEqual([8, 7, 6]);
});

describe("estimate", () => {
  test("says nothing about usage without usage data", () => {
    expect(estimate(112)).toEqual({ minutes: 4 });
  });
  test("takes the share of the weekly limit from the usage data", () => {
    const usage = { used: 62, percentPerCell: 18 / 112, own: 18, cap: 50 };
    expect(estimate(112, JSON.stringify(usage))).toMatchObject({
      minutes: 4,
      percent: 18,
      left: 20,
      fits: true,
    });
    expect(estimate(400, JSON.stringify(usage)).fits).toBe(false);
  });
});

test("the local engine reads a labelled line and cites it", () => {
  const doc = {
    id: "d",
    kind: "doc" as const,
    name: "a.pdf",
    at: 5,
    text: "Renta mensual: $1,000.00",
  };
  const column = columnsOf(playbooks[0]!)[2]!;
  const out = answer(doc, column, {
    docId: "d",
    columnId: column.id,
    revision: 1,
    run: { state: "running" },
    human: { state: "unverified" },
    history: [],
  });
  expect(out.cell.run).toMatchObject({ state: "answered", text: "$1,000.00" });
  expect(out.citation).toMatchObject({
    quote: "Renta mensual: $1,000.00",
    location: "located",
    checks: { support: { result: "not_checked" } },
  });
});

test("a column without a name or a question cannot be run", () => {
  const columns = columnsOf(playbooks[0]!);
  expect(complete(columns)).toBe(true);
  expect(complete([])).toBe(false);
  expect(complete([{ ...columns[0]!, instruction: "  " }])).toBe(false);
  expect(complete([{ ...columns[0]!, name: "" }])).toBe(false);
});
