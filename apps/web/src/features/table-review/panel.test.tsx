import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { leaseReview } from "./fixtures";
import { cellAt, setHuman } from "./model";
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
    setHuman(out, cell, "verified", { type: "agent", id: "a" }, () => doc, 1),
  ).toBeUndefined();
});
