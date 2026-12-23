import { expect, test } from "vitest";
import { publish, shown, snapshot } from "./model";
import { reconcile } from "./outbox";
import { restored } from "../editor/parallel";
import { bilingual } from "../editor/fixtures";
import { isEntity } from "../../contracts";
import type { Document, RichText } from "../../contracts";

const words = (text: string, mark?: "insertion" | "deletion"): RichText => ({
  type: "text",
  text,
  ...(mark && { marks: [{ type: mark, attrs: { author: "Ana" } }] }),
});
const body = (...content: RichText[]): RichText => ({
  type: "doc",
  content: [{ type: "paragraph", content }],
});
const agreed = body(words("Plazo de 30 días."));
const tracked: Document = {
  id: "d",
  kind: "doc",
  name: "Contrato",
  at: 2,
  file: "f",
  owner: "Luis",
  origin: "Subida por Ana",
  text: "Plazo de 60 días.",
  json: body(
    words("Plazo de "),
    words("30", "deletion"),
    words("60", "insertion"),
    words(" días."),
  ),
  baseline: 0,
  notes: [{ from: 1, to: 2, quote: "P", author: "Ana", body: "secreto" }],
  versions: [
    { name: "Contrato", text: "Plazo de 30 días.", json: agreed, at: 1 },
  ],
};
const guest = { guest: "m" };

test("an outsider sees the stored baseline and nothing about who changed it", () => {
  for (const who of [guest, { external: "Sí" }]) {
    const seen = shown(who, tracked);
    expect(seen.text).toBe("Plazo de 30 días.");
    expect(JSON.stringify(seen)).not.toMatch(/60|Ana|secreto|insertion/);
    expect(seen.file).toBeUndefined();
    expect(seen.versions).toHaveLength(1);
  }
  expect(shown({}, tracked)).toBe(tracked);
});

test("tracked text with no baseline to show is withheld", () => {
  const seen = shown(guest, { ...tracked, baseline: undefined });
  expect(seen.json).toBeUndefined();
  expect(seen.text).toBeUndefined();
  expect(seen.file).toBeUndefined();
});

const two = () => ({
  ...bilingual(),
  id: "d",
  matter: "m",
  tag: "",
  baseline: undefined,
  json: agreed,
  parallel: { ...bilingual().parallel!, json: agreed },
});

test("restoring a version keeps a column that was to be checked out of reach", () => {
  const then = snapshot(
    { ...two(), parallel: { ...two().parallel, review: 1 } },
    "Ana",
  );
  const back = { ...two(), ...restored(two().parallel, then) } as Document;
  expect(publish([back], { matter: "m", ids: ["d"] })).toEqual([]);
  expect(
    restored(two().parallel, snapshot(two(), "Ana")).parallel?.review,
  ).toBeUndefined();
  // A version from before the state was recorded is not taken on trust.
  expect(restored(two().parallel, { parallel: agreed }).parallel?.review).toBe(
    1,
  );
  expect(isEntity({ ...two(), versions: [then] })).toBe(true);
  expect(
    isEntity({ ...two(), versions: [{ ...then, parallelReview: "no" }] }),
  ).toBe(false);
});

test("an offline edit merged over a reviewed second column is to be checked", () => {
  const base = two();
  const mine = { ...base, at: 5, json: body(words("Plazo de 45 días.")) };
  const stored = {
    ...base,
    at: 4,
    parallel: { ...base.parallel, json: body(words("Term of 30 days.")) },
  };
  const [next] = reconcile(
    [{ base, mutation: { op: "put", entity: mine, expectedAt: base.at } }],
    [stored],
    undefined as never,
  ) as { entity: Document }[];
  expect(next!.entity.parallel?.review).toBe(1);
});
