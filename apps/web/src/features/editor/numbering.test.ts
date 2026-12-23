import { expect, test } from "vitest";
import { getSchema } from "@tiptap/core";
import { EditorState } from "@tiptap/pm/state";
import { extensions } from "../overview/extensions";
import { applyRenumber, renumber } from "./numbering";

const schema = getSchema(extensions);
const doc = (...lines: [string, number?][]) =>
  schema.nodeFromJSON({
    type: "doc",
    content: lines.map(([text, level]) => ({
      type: level ? "heading" : "paragraph",
      ...(level && { attrs: { level } }),
      content: [{ type: "text", text }],
    })),
  });
const text = (node: ReturnType<typeof doc>) => {
  const out: string[] = [];
  node.forEach((n) => out.push(n.textContent));
  return out;
};
const after = (
  node: ReturnType<typeof doc>,
  to: Parameters<typeof renumber>[1],
) =>
  text(
    applyRenumber(EditorState.create({ doc: node }).tr, renumber(node, to)).doc,
  );

const base = doc(
  ["PRIMERA. Objeto.", 2],
  ["El plazo de la cláusula Segunda rige."],
  ["SEGUNDA. Vigencia.", 2],
  ["Se modifica la cláusula Tercera del contrato original."],
  ["DÉCIMA PRIMERA. Aviso.", 2],
);

test("renumbers clause titles and the references to them", () => {
  expect(after(base, "decimal")).toEqual([
    "1. Objeto.",
    "El plazo de la cláusula 2 rige.",
    "2. Vigencia.",
    // Another instrument keeps its own numbers.
    "Se modifica la cláusula Tercera del contrato original.",
    "11. Aviso.",
  ]);
  expect(after(base, "article")[0]).toBe("Artículo 1. Objeto.");
  expect(after(base, "article")[1]).toBe("El plazo del artículo 2 rige.");
});

test("goes back to ordinals and leaves a matching document alone", () => {
  const decimal = doc(["1. Objeto.", 2], ["Ver cláusula 1."]);
  expect(after(decimal, "ordinal")).toEqual([
    "PRIMERA. Objeto.",
    "Ver cláusula Primera.",
  ]);
  expect(renumber(base, "ordinal")).toEqual([]);
});
