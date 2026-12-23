import { expect, test } from "vitest";
import { publish, shown, snapshot, visible } from "./model";
import { reconcile } from "./outbox";
import { restored } from "../editor/parallel";
import { bilingual } from "../editor/fixtures";
import { isEntity } from "../../contracts";
import type { Document, Entity, RichText } from "../../contracts";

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

test("what is worked out from the draft stays in while tracking runs", () => {
  const draft = "Borrador reservado";
  const seen = shown(guest, {
    ...tracked,
    sheets: [{ page: 1, blocks: [{ type: "p", text: draft }] }],
    excerpt: { page: 1, paragraphs: [draft] },
    outline: [{ label: draft, page: 1 }],
    briefing: [{ clause: "1", text: draft }],
    summary: draft,
    detail: draft,
    facts: [{ label: draft, value: draft }],
    pageCount: 9,
    review: "review",
    tag: draft,
    later: draft,
  } as unknown as Document);
  expect(JSON.stringify(seen)).not.toContain(draft);
  expect(seen.pageCount).toBeUndefined();
  // With nothing pending, the briefing still never goes out.
  const clean = shown(guest, {
    ...tracked,
    baseline: undefined,
    json: agreed,
    sheets: [{ page: 1, blocks: [] }],
    briefing: [{ clause: "1", text: draft }],
  } as unknown as Document);
  expect(clean.sheets).toHaveLength(1);
  expect(clean.briefing).toBeUndefined();
});

test("an outsider's list holds only shared documents and their matter", () => {
  const item = (kind: string, id: string, rest = {}) =>
    ({ id, kind, name: id, at: 1, ...rest }) as unknown as Entity;
  const items = [
    item("case", "m", { conflict: {}, facts: [], text: "resumen interno" }),
    item("case", "other"),
    { ...tracked, matter: "m" },
    item("doc", "other-doc", { matter: "other" }),
    item("doc", "gone", { matter: "m", trash: true }),
    ...["chat", "review", "cells", "playbook", "tool", "member", "nuevo"].map(
      (kind) => item(kind, kind, { matter: "m", parent: "m" }),
    ),
  ];
  const seen = visible(guest, items);
  expect(seen.map((d) => d.id)).toEqual(["m", "d"]);
  expect(JSON.stringify(seen)).not.toContain("resumen interno");
  expect(visible({}, items)).toBe(items);
});
