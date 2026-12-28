import { beforeEach, expect, test } from "vitest";
import { outbox, reconcile } from "./outbox";
import type { Entity, EntityOf, Mutation, RichText } from "../../contracts";

const memory = () => {
  const data = new Map<string, string>();
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
    clear: () => data.clear(),
    key: (i: number) => [...data.keys()][i] ?? null,
    get length() {
      return data.size;
    },
  };
};
const p = (text: string): RichText => ({
  type: "paragraph",
  content: [{ type: "text", text }],
});
const json = (second: string): RichText => ({
  type: "doc",
  content: [p("PRIMERA. Objeto."), p("Uno."), p("SEGUNDA. Plazo."), p(second)],
});
const doc = (at: number, second: string, more = {}): EntityOf<"doc"> => ({
  id: "d",
  kind: "doc",
  name: "d",
  at,
  json: json(second),
  text: second,
  ...more,
});
const put = (entity: Entity, expectedAt: number): Mutation => ({
  op: "put",
  entity,
  expectedAt,
});

let store: ReturnType<typeof memory>;
beforeEach(() => void (store = memory()));

test("unsent writes survive a reload, one per record, and leave when sent", () => {
  const first = outbox("tab1", () => store);
  first.add([put(doc(2, "a"), 1)], [doc(1, "base")]);
  first.add([put(doc(3, "ab"), 2)], [doc(2, "a")]);
  const after = outbox("tab2", () => store);
  expect(after.count()).toBe(2);
  expect(after.entries()).toEqual([
    { base: doc(1, "base"), mutation: put(doc(3, "ab"), 1) },
  ]);
  after.clear();
  expect(outbox("tab1", () => store).entries()).toEqual([]);
});

test("a stored entry that is not a record is dropped", () => {
  store.setItem(
    "galeeuz-outbox:x",
    JSON.stringify({ count: 1, entries: [{ mutation: { op: "put" } }] }),
  );
  expect(outbox("tab", () => store).entries()).toEqual([]);
});

test("an untouched record is sent as it was written", () => {
  const entry = { base: doc(1, "base"), mutation: put(doc(3, "mine"), 1) };
  expect(reconcile([entry], [doc(1, "base")])).toEqual([entry.mutation]);
});

test("a clause rewritten on both sides keeps both texts", () => {
  const entry = { base: doc(1, "base"), mutation: put(doc(3, "mine"), 1) };
  const stored = doc(2, "theirs", { savedBy: "Fernanda Rueda" });
  const [out] = reconcile([entry], [stored]);
  if (out?.op !== "put") throw Error("put expected");
  const sent = out.entity as EntityOf<"doc">;
  expect(out.expectedAt).toBe(2);
  expect(sent.json).toEqual(json("mine"));
  expect(sent.conflicts).toMatchObject([
    { clause: "SEGUNDA. Plazo.", theirsBy: "Fernanda Rueda", theirsAt: 2 },
  ]);
  expect(sent.versions?.at(-1)).toMatchObject({
    author: "Fernanda Rueda",
    json: json("theirs"),
  });
});

test("what only the other side changed is not undone", () => {
  const entry = {
    base: doc(1, "base"),
    mutation: put(doc(3, "base", { title: "Mío" }), 1),
  };
  const [out] = reconcile([entry], [doc(2, "theirs")]);
  expect(out).toMatchObject({
    entity: { title: "Mío", text: "theirs", json: json("theirs") },
  });
});
