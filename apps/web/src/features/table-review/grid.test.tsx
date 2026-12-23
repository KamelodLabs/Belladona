import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { failedColumn, leaseReview, running } from "./fixtures";
import { ReviewGrid, type GridProps } from "./grid";

const { review, docs } = leaseReview();
const props: GridProps = {
  table: review.table!,
  get: (id) => docs.find((d) => d.id === id),
  grouped: true,
  focus: [0, 1],
  expanded: [],
  selected: [],
  closed: [],
};
const html = (patch: Partial<GridProps> = {}) =>
  renderToStaticMarkup(<ReviewGrid {...props} {...patch} />);

test("is a grid with one tab stop and named cells", () => {
  const out = html();
  expect(out).toContain('role="grid"');
  expect(out).toContain('aria-rowcount="16"');
  expect(out).toContain('aria-colcount="9"');
  expect(out.match(/tabindex="0"/g)).toHaveLength(1);
  expect(out).toContain(
    'aria-label="Arrendamiento Bodega Vallejo.pdf, Incremento anual, INPC + 3 % anual, Verificada"',
  );
  expect(out).toContain("Reforma y Polanco");
  expect(out).toContain("Tope 8 %");
});

test("not found, failed and running never look alike", () => {
  const out = html({ table: failedColumn(review).table! });
  expect(out).toContain('data-run="not_found"');
  expect(out).toContain('data-run="failed"');
  expect(out).toContain("Reintentar");
  expect(html({ table: running(review).table! })).toContain(
    'data-run="running"',
  );
});

test("document text is never read as markup", () => {
  const evil = structuredClone(review.table!);
  const run = evil.cells[0]!.run;
  if (run.state === "answered") run.text = "<img src=x onerror=alert(1)>";
  expect(html({ table: evil })).not.toContain("<img");
});

test("renders 100 documents and 20 columns", () => {
  const t = review.table!;
  const columns = Array.from({ length: 20 }, (_, i) => ({
    ...t.columns[0]!,
    id: "c" + i,
  }));
  const ids = Array.from({ length: 100 }, (_, i) => "n" + i);
  const cells = ids.flatMap((docId) =>
    columns.map((c) => ({ ...t.cells[0]!, docId, columnId: c.id })),
  );
  const out = html({
    table: { ...t, columns, documentIds: ids, cells },
    grouped: false,
  });
  expect(out.match(/role="gridcell"/g)).toHaveLength(2000);
});

test("a locked cell shows the lock and keeps its human state", () => {
  const locked = structuredClone(review.table!);
  locked.cells = locked.cells.map((c) => ({
    ...c,
    locked: { by: "Mariana Solís", at: 0 },
    human: { state: "verified", by: "Mariana Solís", at: 0 },
  }));
  const out = html({ table: locked });
  expect(out).toContain("lucide-lock");
  expect(out).toContain('data-mark="verified"');
  expect(out).not.toContain("tr-chip");
});
