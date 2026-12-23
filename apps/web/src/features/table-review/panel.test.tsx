import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { leaseReview } from "./fixtures";
import {
  bulkPreview,
  canEdit,
  cellAt,
  cellKey,
  citationsOf,
  editAnswer,
  setHuman,
  withInstruction,
} from "./model";
import { EvidencePanel } from "./panel";
import { PhoneReview } from "./phone";
import { fill } from "./run";

const { review, docs } = leaseReview();
const table = review.table!;
const get = (id: string) => docs.find((d) => d.id === id);
const nothing = () => {};

const panel = (docId: string, columnId: string, readOnly = false) =>
  renderToStaticMarkup(
    <EvidencePanel
      table={table}
      cell={cellAt(table, docId, columnId)!}
      doc={get(docId)}
      position={1}
      total={112}
      person={(by) => by}
      readOnly={readOnly}
      onStep={nothing}
      onClose={nothing}
      onState={nothing}
      onAnswer={nothing}
      onRetry={nothing}
      onOpen={nothing}
      onCopy={nothing}
    />,
  );

test("the panel shows the answer, its source and its history", () => {
  const out = panel("lease-5", "incremento");
  expect(out).toContain(get("lease-5")!.name);
  expect(out).toContain("<mark>");
  expect(out).toContain("Comprobaciones automáticas");
  expect(out).toContain("Historial");
});

test("a reader of the table cannot change a cell", () => {
  expect(panel("lease-5", "incremento", true)).not.toContain(
    "data-state-button",
  );
});

test("the phone lists documents and offers no editing", () => {
  const out = renderToStaticMarkup(
    <PhoneReview
      title="Portafolio"
      table={table}
      get={get}
      person={() => "Mariana Solís"}
    />,
  );
  expect(out).toContain("14 documentos · toca uno para ver sus celdas");
  expect(out).not.toMatch(/<input|<textarea/);
});

test("a manual answer survives a new run", () => {
  const cell = cellAt(table, "lease-1", "renta")!;
  const manual = { ...cell, edited: { by: "u", at: 1 } };
  const start = {
    ...table,
    cells: table.cells.map((c) => (c === cell ? manual : c)),
  };
  const out = fill(start, "lease-1", ["lease-1:renta"], get("lease-1"));
  expect(cellAt(out, "lease-1", "renta")).toEqual(manual);
});

test("a locally run cell can never be verified in bulk", () => {
  const doc = { ...get("lease-1")!, text: "Renta mensual: $5.00" };
  const out = fill(table, "lease-1", ["lease-1:renta"], doc);
  const cell = cellAt(out, "lease-1", "renta")!;
  expect(cell.human.state).toBe("unverified");
  expect(
    out.citations.find((c) => c.id.startsWith("lease-1-renta"))!.checks.support
      .result,
  ).toBe("not_checked");
  expect(
    setHuman(
      out,
      cell,
      "verified",
      { type: "agent", onBehalfOf: "a" },
      () => doc,
      1,
    ),
  ).toBeUndefined();
});

test("only an insider who is not a reader may change a review", () => {
  expect(canEdit("Editor", undefined)).toBe(true);
  expect(canEdit("Lector", undefined)).toBe(false);
  expect(canEdit("Editor", "Sí")).toBe(false);
});

test("a locked cell cannot be edited, and the panel offers no way", () => {
  const cell = cellAt(table, "lease-1", "renta")!;
  const locked = { ...cell, locked: { by: "u", at: 1 } };
  const start = {
    ...table,
    cells: table.cells.map((c) => (c === cell ? locked : c)),
  };
  expect(editAnswer(start, locked, "$1", "u", 1, true)).toBeUndefined();
  expect(editAnswer(table, cell, "$1", "u", 1, false)).toBeUndefined();
  const out = renderToStaticMarkup(
    <EvidencePanel
      table={start}
      cell={locked}
      doc={get("lease-1")}
      position={1}
      total={112}
      person={(by) => by}
      readOnly={false}
      onStep={nothing}
      onClose={nothing}
      onState={nothing}
      onAnswer={nothing}
      onRetry={nothing}
      onOpen={nothing}
      onCopy={nothing}
    />,
  );
  expect(out).not.toContain("Editar respuesta");
  expect(out).not.toContain("data-state-button");
});

test("an edited answer loses the support check of the old text", () => {
  const cell = bulkPreview(table, table.documentIds, get).eligible[0]!;
  const next = editAnswer(table, cell, "otra cosa", "u", 1, true)!;
  const edited = cellAt(next, cell.docId, cell.columnId)!;
  expect(edited.edited).toEqual({ by: "u", at: 1 });
  expect(citationsOf(next, edited)[0]!.checks.support.result).toBe(
    "not_checked",
  );
  // The citations other cells use keep their checks.
  expect(citationsOf(next, cell)[0]!.checks.support.result).toBe("passed");
  const member = { type: "member", id: "u" } as const;
  expect(setHuman(next, edited, "verified", member, get, 2)).toBeUndefined();
  expect(
    bulkPreview(next, table.documentIds, get).eligible.map(cellKey),
  ).not.toContain(cellKey(cell));
});

test("an edited cell is verified one by one, never in bulk", () => {
  const cell = bulkPreview(table, table.documentIds, get).eligible[0]!;
  const edited = { ...cell, edited: { by: "u", at: 1 } };
  const start = {
    ...table,
    cells: table.cells.map((c) => (c === cell ? edited : c)),
  };
  expect(
    bulkPreview(start, table.documentIds, get).eligible.map(cellKey),
  ).not.toContain(cellKey(cell));
});

test("a new instruction leaves locked cells as they are", () => {
  const cell = table.cells.find((c) => c.human.state === "verified")!;
  const start = {
    ...table,
    cells: table.cells.map((c) =>
      c === cell ? { ...c, locked: { by: "u", at: 1 } } : c,
    ),
  };
  const next = withInstruction(start, cell.columnId, { instruction: "z" }, 1);
  expect(cellAt(next, cell.docId, cell.columnId)!.human.state).toBe("verified");
});
