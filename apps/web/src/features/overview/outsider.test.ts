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

const item = (kind: string, id: string, rest = {}) =>
  ({ id, kind, name: id, at: 1, ...rest }) as unknown as Entity;
const copy = (id: string) => ({ id, kind: "doc", name: id, text: id, at: 1 });
const open = (ids: string[], rest = {}) =>
  item("share", "s", { matter: "m", ids, copies: ids.map(copy), ...rest });
const ids = (who: object, items: Entity[]) =>
  visible(who, items).map((d) => d.id);

test("an outsider's list holds only shared documents and their matter", () => {
  const items = [
    item("case", "m", { conflict: {}, facts: [], text: "resumen interno" }),
    item("case", "other"),
    { ...tracked, matter: "m" },
    item("doc", "unshared", { matter: "m" }),
    item("doc", "report", { matter: "m", type: "agent-report" }),
    item("doc", "copy", { matter: "m", tag: "Seguimiento" }),
    item("doc", "other-doc", { matter: "other" }),
    item("doc", "gone", { matter: "m", trash: true }),
    open(["d", "report", "copy", "other-doc", "gone", "chat"]),
    ...["chat", "review", "cells", "playbook", "tool", "member", "nuevo"].map(
      (kind) => item(kind, kind, { matter: "m", parent: "m" }),
    ),
  ];
  const seen = visible(guest, items);
  expect(seen.map((d) => d.id)).toEqual(["m", "d"]);
  expect(JSON.stringify(seen)).not.toContain("resumen interno");
  expect(visible({}, items)).toBe(items);
});

test("a share that is over shares nothing", () => {
  const doc = item("doc", "d", { matter: "m" });
  for (const over of [
    { status: "Revocado" },
    { status: "Completado" },
    { expires: "2000-01-01" },
    { pin: "1234" },
    { requiresCode: true },
    { token: "secret" },
    { copies: [] },
    { matter: "other" },
  ])
    expect(ids(guest, [doc, open(["d"], over)])).toEqual([]);
  expect(ids(guest, [doc, open(["d"])])).toEqual(["d"]);
});

const member = (id: string, name: string, email = id + "@x.test") =>
  item("member", id, { name, email });

test("an external sees only the matters their member id is assigned to", () => {
  const items = [
    member("e", "Eva"),
    member("a", "Ana"),
    member("t1", "Tomás"),
    member("t2", "Tomás"),
    item("case", "mine", { team: ["Eva"] }),
    item("case", "read", { readers: ["e"] }),
    item("case", "theirs", { owner: "Ana", team: ["Tomás", "Desconocida"] }),
    item("doc", "a-doc", { matter: "mine" }),
    item("doc", "b-doc", { matter: "theirs" }),
    item("doc", "loose"),
  ];
  const eva = { external: "Sí", name: "Eva", email: "e@x.test" };
  expect(ids(eva, items)).toEqual(["mine", "read", "a-doc"]);
  // Taking the owner's name gains nothing: identity is the member, not the name.
  expect(ids({ ...eva, name: "Ana" }, items)).toEqual([
    "mine",
    "read",
    "a-doc",
  ]);
  // A name two members share, or nobody has, matches no one.
  expect(ids({ external: "Sí", name: "Tomás" }, items)).toEqual([]);
  expect(ids({ external: "Sí", name: "Desconocida" }, items)).toEqual([]);
});

test("a link guest reads the shared copy, never the live document", () => {
  const live = item("doc", "d", {
    matter: "m",
    text: "Texto nuevo sin compartir",
    json: agreed,
    file: "f",
    sheets: [],
  });
  const [seen] = visible(guest, [live, open(["d"], { download: true })]);
  expect(seen).toEqual({
    id: "d",
    kind: "doc",
    name: "d",
    matter: "m",
    text: "d",
    at: 1,
  });
});

test("anything pending shows the agreed text, or none at all", () => {
  for (const marker of [
    { pending: 2 },
    { redline: [{ title: "1", parts: [] }] },
    { conflicts: [{}] },
    { baseline: 0 },
  ]) {
    const draft = {
      ...tracked,
      baseline: undefined,
      text: "Borrador reservado",
      json: body(words("Borrador reservado")),
      ...marker,
    } as unknown as Document;
    const based = shown(guest, { ...draft, baseline: 0 });
    expect(based.text).toBe("Plazo de 30 días.");
    expect(based.file).toBeUndefined();
    if ("baseline" in marker) continue;
    const bare = shown(guest, draft);
    expect(bare.text).toBeUndefined();
    expect(bare.json).toBeUndefined();
    expect(bare.file).toBeUndefined();
    expect(bare.stage).toBe("review");
  }
});
