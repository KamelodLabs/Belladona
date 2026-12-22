import { expect, test } from "vitest";
import { blockAt, blocksOf } from "./agent-text";

const text = [
  "Resumen del contrato",
  "La renovación es automática.",
  "",
  "• Aviso con 30 días",
  "- Penalización del 12 %",
  "",
  "1. Revisar anexo",
  "2) Firmar",
  "",
  "| Documento | Plazo |",
  "|---|---|",
  "| Contrato | 30 días |",
].join("\n");

test("separa párrafos, listas y tablas con sus posiciones", () => {
  const blocks = blocksOf(text);
  expect(blocks.map((b) => b.kind)).toEqual(["p", "ul", "ol", "table"]);
  expect(blocks[0]).toMatchObject({
    text: "Resumen del contrato\nLa renovación es automática.",
    start: 0,
  });
  expect(blocks[1]).toMatchObject({
    items: ["Aviso con 30 días", "Penalización del 12 %"],
  });
  expect(blocks[2]).toMatchObject({ items: ["Revisar anexo", "Firmar"] });
  expect(blocks[3]).toMatchObject({
    rows: [
      ["Documento", "Plazo"],
      ["Contrato", "30 días"],
    ],
  });
  expect(text.slice(blocks[3].start)).toContain("| Contrato");
});

test("un texto parcial no rompe la lectura", () => {
  expect(blocksOf("")).toEqual([]);
  expect(blocksOf("• uno\n• ")).toMatchObject([{ kind: "ul" }]);
  expect(blocksOf("| a | b |")).toMatchObject([{ kind: "table" }]);
});

test("la cita se ancla al bloque que ya contiene su texto", () => {
  const blocks = blocksOf(text);
  expect(blockAt(blocks, 0)).toBe(0);
  expect(blockAt(blocks, 10)).toBe(0);
  expect(blockAt(blocks, blocks[1].start + 3)).toBe(1);
  expect(blockAt(blocks, text.length)).toBe(3);
  expect(blockAt([], 5)).toBe(-1);
});
