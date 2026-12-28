import { getSchema } from "@tiptap/core";
import { expect, it } from "vitest";
import type { RichText } from "../../contracts";
import { extensions } from "../overview/extensions";
import { sample } from "../overview/sample";
import { settled, suggested } from "./fixtures";
import { unrecorded } from "./tracked";

it("gives every seeded machine change its origin", () => {
  const lease = {
    type: "doc",
    content: [
      {
        type: "paragraph",
        content: [{ type: "text", text: "El Arrendatario podrá salir." }],
      },
    ],
  } satisfies RichText;
  const all = (node: RichText): NonNullable<RichText["marks"]> => [
    ...(node.marks ?? []),
    ...(node.content?.flatMap(all) ?? []),
  ];
  const writers = all(suggested(lease)).map((m) => [
    m.attrs?.author,
    m.attrs?.origin,
  ]);
  expect(new Set(writers.map(String))).toEqual(
    new Set(["Contraparte,counterparty", "Agente,agent"]),
  );
});

it("seeds a baseline that accounts for every seeded mark", () => {
  const doc = sample().items.find((i) => i.id === "addendum");
  if (doc?.kind !== "doc" || !doc.json) throw new Error("no addendum");
  const schema = getSchema(extensions);
  // What the editor hands back once it has loaded the document.
  const live = settled(doc.json);
  expect(unrecorded(schema, live, doc.versions?.[doc.baseline!]?.json)).toBe(
    false,
  );
  expect(live).toEqual(doc.json);
});
