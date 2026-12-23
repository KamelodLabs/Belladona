import { expect, test } from "vitest";
import { getSchema } from "@tiptap/core";
import { extensions } from "../overview/extensions";
import { decideClause, figuresMatch, pairs, restored } from "./parallel";
import { bilingual } from "./fixtures";
import { tracks } from "./tracked";

const schema = getSchema(extensions);
const doc = bilingual();
const read = (json: unknown) => schema.nodeFromJSON(json);

test("los cambios de una cláusula se muestran juntos en los dos idiomas", () => {
  const [pair, ...rest] = pairs(read(doc.json), read(doc.parallel!.json));
  expect(rest).toEqual([]);
  expect(pair).toMatchObject({
    clause: 1,
    author: "Agente",
    reason: "Ajustar monto y plazo de pago",
    sides: [
      {
        before: "USD 1,850,000 within sixty (60) days",
        after: "USD 2,100,000 within forty-five (45) days",
      },
      {
        before: "USD 1,850,000 dentro de los sesenta (60) días",
        after: "USD 2,100,000 dentro de los cuarenta y cinco (45) días",
      },
    ],
  });
});

test("decidir una cláusula decide las dos columnas", () => {
  for (const decision of ["accept", "reject"] as const)
    for (const json of [doc.json!, doc.parallel!.json]) {
      const next = decideClause(schema, json, 1, decision);
      expect(tracks(next)).toBe(false);
      expect(read(next).textContent).toContain(
        decision === "accept" ? "2,100,000" : "1,850,000",
      );
    }
});

test("las cifras coinciden solo si las dos columnas dicen los mismos números", () => {
  expect(figuresMatch("USD 2,100,000 (45) 1.", "1. 45 USD 2,100,000")).toBe(
    true,
  );
  expect(figuresMatch("(45) days", "(60) días")).toBe(false);
});

test("restaurar una versión sin segunda columna no deja una atrasada", () => {
  const current = { ...doc.parallel!, review: 1 };
  expect(restored(current, {})).toEqual({ parallel: undefined });
  expect(restored(current, { parallel: doc.json, parallelReview: 0 })).toEqual({
    parallel: { ...doc.parallel!, json: doc.json },
  });
  // A document that never had one gets no key at all.
  expect(restored(undefined, { parallel: doc.json })).toEqual({});
});
