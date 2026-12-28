import { getSchema } from "@tiptap/core";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { extensions } from "../overview/extensions";
import { fieldNode } from "../overview/legal-fields";
import { documentFields, FieldsPanel, suggestion } from "./fields";

const field = (name: string, value = "") =>
  fieldNode({ name, kind: "text", value });
const doc = getSchema(extensions).nodeFromJSON({
  type: "doc",
  content: [
    {
      type: "paragraph",
      content: [
        field("Local", "L-310"),
        field("Cliente"),
        field("Local", "L-310"),
      ],
    },
  ],
});
const matter = {
  id: "m",
  kind: "case" as const,
  name: "Plaza",
  at: 1,
  client: "c",
};
const client = {
  id: "c",
  kind: "client" as const,
  name: "Grupo Altavista",
  at: 1,
};

test("lists each field once, in the order of the text", () => {
  expect(documentFields(doc).map((f) => [f.field.name, f.value])).toEqual([
    ["Local", "L-310"],
    ["Cliente", ""],
  ]);
});

test("an empty field offers what the matter knows", () => {
  expect(suggestion("Cliente", matter, client)).toBe("Grupo Altavista");
  expect(suggestion("Superficie", matter, client)).toBe("");
});

test("counts what is complete and never writes for a reader", () => {
  const render = (writable: boolean) =>
    renderToStaticMarkup(
      <FieldsPanel
        ed={{ state: { doc, selection: { from: 0 } } } as never}
        title="Datos del contrato"
        writable={writable}
        suggest={() => "Grupo Altavista"}
      />,
    );
  expect(render(true)).toContain("1 de 2 completos");
  expect(render(true)).toContain("del expediente: Grupo Altavista");
  expect(render(true)).toContain(">Usar<");
  expect(render(false)).not.toContain(">Usar<");
});
