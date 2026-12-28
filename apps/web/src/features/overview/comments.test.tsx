import { getSchema } from "@tiptap/core";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { extensions } from "./extensions";
import { useComments } from "./comments";
import type { Item, Note } from "./model";

vi.mock("./store", () => ({
  useApp: () => ({ p: { name: "Mariana Solís", role: "Propietario" } }),
  canWriteDocument: () => true,
  toast: vi.fn(),
  update: vi.fn(),
}));

const doc = getSchema(extensions).nodeFromJSON({
  type: "doc",
  content: [
    { type: "paragraph", content: [{ type: "text", text: "Convenio" }] },
    {
      type: "heading",
      attrs: { level: 2 },
      content: [{ type: "text", text: "CUARTA. Garantías." }],
    },
    {
      type: "paragraph",
      content: [{ type: "text", text: "póliza de fianza" }],
    },
  ],
});
const from = doc.child(0).nodeSize + doc.child(1).nodeSize + 1;
const note: Note = {
  from,
  to: from + 16,
  quote: "póliza de fianza",
  author: "Diego Ibarra",
  at: Date.now(),
  body: "¿Basta con la póliza?",
};

function rail(notes: Note[], editable = true) {
  let out: React.ReactNode;
  const ed = { state: { doc }, isEditable: editable } as never;
  function Probe() {
    out = useComments(
      ed,
      { id: "d", kind: "doc", name: "d", at: 1, notes } as Item,
      true,
      vi.fn(),
      vi.fn(),
    ).rail;
    return <>{out}</>;
  }
  return renderToStaticMarkup(<Probe />);
}

test("a thread names its clause, its people and how to answer", () => {
  const html = rail([note, { ...note, body: "Otra", quote: "" }]);
  expect(html).toContain("Cl. 4 · «póliza de fianza»");
  expect(html).toContain("Cl. 4 · Garantías");
  expect(html).toContain(">DI</span>");
  expect(html).toContain('placeholder="Responder o mencionar"');
  // Only the open thread carries its actions.
  expect(html.match(/Resolver/g)).toHaveLength(1);
});

test("a reader gets the thread without a way to answer", () => {
  const html = rail([note], false);
  expect(html).toContain("¿Basta con la póliza?");
  expect(html).not.toContain("Responder o mencionar");
  expect(html).not.toContain("Resolver");
});
