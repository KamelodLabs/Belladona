import { expect, test } from "vitest";
import { merge, resolveConflict } from "./sync";
import type { RichText } from "../../contracts";

const p = (text: string): RichText => ({
  type: "paragraph",
  content: [{ type: "text", text }],
});
const doc = (...content: RichText[]): RichText => ({ type: "doc", content });
const base = doc(
  p("Proemio"),
  p("PRIMERA. Objeto."),
  p("El objeto."),
  p("SEGUNDA. Vigencia."),
  p("Doce meses."),
);
const change = (at: number, text: string, from = base) =>
  doc(...from.content!.map((n, i) => (i === at ? p(text) : n)));

test("changes to different clauses merge without a conflict", () => {
  const out = merge(base, change(2, "Mío."), change(4, "Suyo."));
  expect(out.json).toEqual(change(4, "Suyo.", change(2, "Mío.")));
  expect(out.conflicts).toEqual([]);
});

test("the same clause changed twice keeps mine and reports theirs", () => {
  const out = merge(base, change(4, "Mío."), change(4, "Suyo."));
  expect(out.json).toEqual(change(4, "Mío."));
  expect(out.conflicts).toEqual([
    {
      clause: "SEGUNDA. Vigencia.",
      mine: [p("SEGUNDA. Vigencia."), p("Mío.")],
      theirs: [p("SEGUNDA. Vigencia."), p("Suyo.")],
    },
  ]);
});

test("the same new text on both sides is not a conflict", () => {
  const out = merge(base, change(4, "Igual."), change(4, "Igual."));
  expect(out.conflicts).toEqual([]);
  expect(out.json).toEqual(change(4, "Igual."));
});

test("a clause added on one side and one removed on the other both hold", () => {
  const mine = doc(...base.content!, p("TERCERA. Renta."), p("Mil."));
  const theirs = doc(p("Proemio"), ...base.content!.slice(3));
  expect(merge(base, mine, theirs).json).toEqual(
    doc(
      p("Proemio"),
      p("SEGUNDA. Vigencia."),
      p("Doce meses."),
      p("TERCERA. Renta."),
      p("Mil."),
    ),
  );
});

test("resolving puts the chosen text in the place of the clause", () => {
  const [conflict] = merge(
    base,
    change(4, "Mío."),
    change(4, "Suyo."),
  ).conflicts;
  expect(resolveConflict(change(4, "Mío."), conflict!, "theirs")).toEqual(
    change(4, "Suyo."),
  );
  expect(resolveConflict(change(4, "Mío."), conflict!, "mine")).toEqual(
    change(4, "Mío."),
  );
});
