import { expect, test } from "vitest";
import type { RichText } from "../../contracts";
import { applyEdit, contextOf, diffWords } from "./edits";

const json: RichText = {
  type: "doc",
  content: [
    { type: "paragraph", content: [{ type: "text", text: "Cláusula 4." }] },
    {
      type: "paragraph",
      content: [
        { type: "text", text: "Aviso con " },
        { type: "text", text: "30 días", marks: [{ type: "bold" }] },
        { type: "text", text: " de anticipación." },
      ],
    },
  ],
};
const text = "Cláusula 4.\nAviso con 30 días de anticipación.";

test("aplica el cambio al texto y al documento enriquecido", () => {
  const result = applyEdit({ text, json }, "30 días", "60 días")!;
  expect(result.text).toBe("Cláusula 4.\nAviso con 60 días de anticipación.");
  const block = result.json!.content![1];
  expect(block.content!.map((n) => n.text).join("")).toBe(
    "Aviso con 60 días de anticipación.",
  );
  expect(block.content![1].marks).toEqual([{ type: "bold" }]);
});

test("un cambio que cruza formatos conserva el primero", () => {
  const result = applyEdit({ text, json }, "con 30 días de", "con 45 días de")!;
  expect(result.json!.content![1].content!.map((n) => n.text).join("")).toBe(
    "Aviso con 45 días de anticipación.",
  );
});

test("no aplica si el texto cambió o la frase es ambigua", () => {
  expect(applyEdit({ text, json }, "90 días", "60 días")).toBeUndefined();
  expect(applyEdit({ text: "a a", json: undefined }, "a", "b")).toBeUndefined();
});

test("sin documento enriquecido solo cambia el texto", () => {
  expect(applyEdit({ text }, "30 días", "60 días")).toEqual({
    text: "Cláusula 4.\nAviso con 60 días de anticipación.",
    json: undefined,
  });
});

test("el contraste marca solo las palabras que cambian", () => {
  expect(diffWords("aviso de 30 días", "aviso de 60 días")).toEqual([
    { type: "same", text: "aviso de " },
    { type: "del", text: "30" },
    { type: "ins", text: "60" },
    { type: "same", text: " días" },
  ]);
  expect(diffWords("igual", "igual")).toEqual([
    { type: "same", text: "igual" },
  ]);
});

test("muestra la frase que rodea al cambio", () => {
  expect(contextOf(text, "30 días")).toEqual({
    head: "Aviso con ",
    tail: " de anticipación.",
  });
  expect(contextOf(text, "inexistente")).toBeUndefined();
  expect(contextOf(undefined, "x")).toBeUndefined();
});
