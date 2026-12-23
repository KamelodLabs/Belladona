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
    applyRenumber(EditorState.create({ doc: node }).tr, renumber(node, to))!
      .doc,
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

const t = (text: string, mark?: "insertion" | "deletion") => ({
  type: "text",
  text,
  ...(mark && { marks: [{ type: mark }] }),
});
const paragraph = (...content: object[]) =>
  schema.nodeFromJSON({
    type: "doc",
    content: [{ type: "paragraph", content }],
  });
const variable = {
  type: "templateVariable",
  attrs: { field: null, label: "Constructora del Norte" },
};
const rewritten = (node: ReturnType<typeof doc>) =>
  applyRenumber(
    EditorState.create({ doc: node }).tr,
    renumber(node, "decimal"),
  )!.doc;

test("a field before a mention does not shift what is replaced", () => {
  const out = rewritten(
    paragraph(t("Para "), variable, t(" rige la cláusula Segunda hoy.")),
  );
  expect(out.textBetween(0, out.content.size, "", "*")).toBe(
    "Para * rige la cláusula 2 hoy.",
  );
});

test("replaces every mention of one paragraph", () => {
  expect(
    text(rewritten(paragraph(t("La cláusula Segunda y la cláusula Tercera.")))),
  ).toEqual(["La cláusula 2 y la cláusula 3."]);
});

test("renumbers an inserted mention and leaves a struck one alone", () => {
  const out = rewritten(
    paragraph(
      t("Ver "),
      t("la cláusula Segunda; ", "deletion"),
      t("la cláusula Tercera.", "insertion"),
    ),
  );
  expect(out.textContent).toBe("Ver la cláusula Segunda; la cláusula 3.");
});

test("a list that no longer fits the text changes nothing", () => {
  const before = doc(["La cláusula Segunda y la cláusula Tercera."]);
  const list = renumber(before, "decimal");
  const moved = EditorState.create({ doc: before }).tr.insertText("X ", 20);
  const now = moved.doc;
  expect(applyRenumber(EditorState.create({ doc: now }).tr, list)).toBeNull();
});
