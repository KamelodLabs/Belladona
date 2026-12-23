import { describe, expect, it } from "vitest";
import { outlineEntries } from "./outline";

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
  it("keeps other headings as written", () => {
    expect(outlineEntries([block("Antecedentes", 3, 2)])).toEqual([
      { number: "", label: "Antecedentes", at: 3 },
    ]);
  });
});
