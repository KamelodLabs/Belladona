import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { ExportDialog } from "./export";

vi.mock("../overview/store", () => ({ download: vi.fn() }));

test("names the document as the bar does and counts its revisions", () => {
  const out = renderToStaticMarkup(
    <ExportDialog
      doc={{ id: "d", kind: "doc", name: "Addendum 2026.docx", at: 1 }}
      version={4}
      changes={11}
      fields={0}
      blocked=""
      seeChanges={() => {}}
      seeFields={() => {}}
      close={() => {}}
    />,
  );
  expect(out).toContain("Exportar Addendum 2026 · v4");
  expect(out).toContain("Los 11 cambios salen como revisiones de Word");
});
