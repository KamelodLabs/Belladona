import { getSchema } from "@tiptap/core";
import { extensions } from "../overview/extensions";
import { unrecorded } from "./tracked";
import { strFromU8, unzipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { word } from "../overview/files";
import { resolve, tracks } from "./tracked";

const mark = (type: string) => ({
  type,
  attrs: { author: "Ana & <Co>", at: Date.UTC(2027, 0, 12, 10) },
});
const json = {
  type: "doc",
  content: [
    {
      type: "paragraph",
      content: [
        { type: "text", text: "Renta de " },
        { type: "text", text: "un mes", marks: [mark("deletion")] },
        { type: "text", text: "dos meses", marks: [mark("insertion")] },
      ],
    },
  ],
};
const text = (d: ReturnType<typeof resolve>) =>
  d.content![0].content!.map((n) => n.text).join("");

describe("tracked changes", () => {
  it("accepting keeps the insertion and drops the deletion", () => {
    const out = resolve(json, "accept");
    expect(text(out)).toBe("Renta de dos meses");
    expect(tracks(out)).toBe(false);
  });
  it("rejecting keeps the text as it was", () => {
    expect(text(resolve(json, "reject"))).toBe("Renta de un mes");
  });
  it("stays tracked in Word, with the author escaped", async () => {
    const blob = word({ name: "Redline", json } as never);
    const xml = strFromU8(
      unzipSync(new Uint8Array(await blob.arrayBuffer()))["word/document.xml"],
    );
    expect(xml).toContain(
      '<w:del w:id="1" w:author="Ana &amp; &lt;Co&gt;" w:date="2027-01-12T10:00:00.000Z"><w:r><w:rPr></w:rPr><w:delText xml:space="preserve">un mes</w:delText></w:r></w:del>',
    );
    expect(xml).toMatch(/<w:ins w:id="2"[^>]*><w:r>.*dos meses/);
  });
});

describe("edits made while tracking", () => {
  const schema = getSchema(extensions);
  const plainText = (value: string, type?: string) => ({
    type: "doc",
    content: [
      {
        type: "paragraph",
        content: [
          {
            type: "text",
            text: value,
            ...(type && { marks: [{ type, attrs: { author: "a", at: 1 } }] }),
          },
        ],
      },
    ],
  });
  it("are accounted for only when the marks explain the whole difference", () => {
    const base = plainText("Hola");
    const marked = plainText("Hola");
    marked.content[0]!.content.push(
      plainText(" mundo", "insertion").content[0]!.content[0]!,
    );
    expect(unrecorded(schema, marked, base)).toBe(false);
    expect(unrecorded(schema, plainText("Hola mundo"), base)).toBe(true);
    expect(unrecorded(schema, base, undefined)).toBe(true);
  });
});
