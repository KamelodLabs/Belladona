import { describe, expect, it } from "vitest";
import { clauseAt, outlineEntries } from "./outline";

const block = (text: string, at: number, level = 1) => ({ text, at, level });

describe("the clause outline", () => {
  it("numbers ordinal clauses and names the other parts", () => {
    expect(
      outlineEntries([
        block("PRIMER CONVENIO MODIFICATORIO", 1, 0),
        block("DECLARACIONES", 5, 2),
        block("CLÁUSULAS", 9, 2),
        block("PRIMERA. Objeto.", 12),
        block("SEGUNDA. Vigencia.", 20),
        block("FIRMAS", 30, 2),
      ]).map((e) => [e.number, e.label, e.at]),
    ).toEqual([
      ["", "Proemio", 1],
      ["", "Declaraciones", 5],
      ["1", "Objeto", 12],
      ["2", "Vigencia", 20],
      ["", "Firmas", 30],
    ]);
  });
  it("uses the short name the document's index gives a clause", () => {
    expect(
      outlineEntries(
        [block("CUARTA. Depósito en garantía y fianza.", 3)],
        [{ label: "4.ª Garantías" }],
      )[0]!.label,
    ).toBe("Garantías");
  });
  it("keeps other headings as written", () => {
    expect(outlineEntries([block("Antecedentes", 3, 2)])).toEqual([
      { number: "", label: "Antecedentes", at: 3 },
    ]);
  });
});

describe("the clause of a position", () => {
  const blocks = [block("CUARTA. Garantías.", 10), block("Texto", 40, 0)];
  it("is the last one that starts before it", () => {
    expect(clauseAt(blocks, 45)).toEqual({
      number: "4",
      label: "Garantías",
      at: 10,
    });
    expect(clauseAt(blocks, 3)).toBeUndefined();
  });
});
