import { getSchema } from "@tiptap/core";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { extensions } from "../overview/extensions";
import { ExportDialog } from "./export";
import { blockedReason } from "./tracked";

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

const paragraph = (...content: object[]) => ({
  type: "doc",
  content: [{ type: "paragraph", content }],
});
const word = (text: string) => ({ type: "text", text });
const base = paragraph(word("Renta de un mes"));
const inserted = {
  ...word(" y medio"),
  marks: [{ type: "insertion", attrs: { author: "Ana", at: 1 } }],
};

test.each([
  ["an edit no mark records", paragraph(word("Renta de dos meses")), base],
  [
    "marks over a baseline that does not match",
    paragraph(word("Renta de un mes"), inserted),
    paragraph(word("Renta de un año")),
  ],
  ["no stored baseline", paragraph(word("Renta de un mes")), undefined],
])("blocks the export with %s", (_, current, baseline) => {
  const blocked = blockedReason(getSchema(extensions), current, baseline);
  expect(blocked).toContain("Resuelve los cambios en seguimiento");
  const out = renderToStaticMarkup(
    <ExportDialog
      doc={{ id: "d", kind: "doc", name: "A.docx", at: 1 }}
      version={1}
      changes={1}
      fields={0}
      blocked={blocked}
      seeChanges={() => {}}
      seeFields={() => {}}
      close={() => {}}
    />,
  );
  expect(out).toMatch(/<button[^>]*disabled=""[^>]*>(<[^>]*>)*Exportar DOCX/);
});
