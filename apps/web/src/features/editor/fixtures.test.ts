import { expect, it } from "vitest";
import type { RichText } from "../../contracts";
import { suggested } from "./fixtures";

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
