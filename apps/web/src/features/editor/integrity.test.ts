import { getSchema } from "@tiptap/core";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { applyEdit } from "../overview/edits";
import { extensions } from "../overview/extensions";
import { publish, withoutStale } from "../overview/model";
import { rich } from "../overview/reader";
import { TrackedNotice } from "../overview/sharing";
import { clipText, liveText } from "./tracked";
import type { Document } from "../../contracts";

const mark = (type: string) => ({
  type,
  attrs: { author: "Ana", at: Date.UTC(2027, 0, 12) },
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
    { type: "paragraph", content: [{ type: "text", text: "Fin." }] },
  ],
};
const doc: Document = {
  id: "d",
  kind: "doc",
  name: "Redline",
  at: 1,
  matter: "m",
  text: "Renta de dos meses\nFin.",
  json,
  briefing: [{ clause: "Cl. 1", text: "Sube" }],
  review: "verified",
};

describe("tracked changes never pass for current text", () => {
  const schema = getSchema(extensions);
  it("leaves struck text out of the document text", () => {
    expect(liveText(schema, json)).toBe("Renta de dos meses\nFin.");
  });
  it("leaves struck text out of what is copied", () => {
    const node = schema.nodeFromJSON(json);
    expect(clipText(node.content)).toBe("Renta de dos meses\nFin.");
  });
  it("does not publish a document with unresolved changes", () => {
    expect(publish([doc], { matter: "m", ids: ["d"] })).toEqual([]);
  });
  it("does not let an agent edit patch a document with unresolved changes", () => {
    expect(applyEdit(doc, "dos meses", "tres meses")).toBeUndefined();
  });
  it("reads them as insertions and deletions", () => {
    const html = renderToStaticMarkup(rich(json));
    expect(html).toMatch(/<del [^>]*data-author="Ana"[^>]*>un mes<\/del>/);
    expect(html).toMatch(/<ins [^>]*>dos meses<\/ins>/);
  });
  it("drops what described the old text when the text changes", () => {
    expect(withoutStale(doc, { text: "Otro" })).toMatchObject({
      briefing: undefined,
      review: undefined,
    });
    expect(withoutStale(doc, { text: doc.text })).toEqual({ text: doc.text });
    expect(withoutStale(doc, { tag: "x" })).toEqual({ tag: "x" });
  });
});

describe("the share picker", () => {
  it("says why a tracked document cannot be shared", () => {
    expect(renderToStaticMarkup(TrackedNotice({ docs: [doc] })!)).toContain(
      "cambios registrados sin resolver",
    );
  });
});
