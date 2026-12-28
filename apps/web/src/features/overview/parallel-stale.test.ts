import { expect, test } from "vitest";
import { publish, stale } from "./model";
import { bilingual } from "../editor/fixtures";
import type { RichText } from "../../contracts";

const other: RichText = { type: "doc", content: [] };
const doc = () => ({
  ...bilingual(),
  id: "d",
  matter: "m",
  tag: "",
  baseline: undefined,
  json: other,
  parallel: { ...bilingual().parallel!, json: other },
});

test("un texto nuevo deja la segunda columna por revisar", () => {
  const before = doc();
  const json: RichText = { type: "doc", content: [{ type: "paragraph" }] };
  expect(stale(before, { ...before, json }).parallel?.review).toBe(1);
  // Writing both, or neither, leaves the columns as they were said to be.
  expect(stale(before, { ...before }).parallel?.review).toBeUndefined();
  const both = { ...before, json, parallel: { ...before.parallel, json } };
  expect(stale(before, both).parallel?.review).toBeUndefined();
});

test("una columna por revisar no sale del despacho", () => {
  const share = { matter: "m", ids: ["d"] };
  expect(publish([doc()], share)).toHaveLength(1);
  const left = { ...doc(), parallel: { ...doc().parallel, review: 1 } };
  expect(publish([left], share)).toEqual([]);
});
