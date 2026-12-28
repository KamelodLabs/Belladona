import { describe, expect, it } from "vitest";
import { isEntity } from "../../contracts";
import type { Document } from "../../contracts";
import { baselineOf, decide } from "./tracked";

const version = (text: string, at: number) => ({ name: "d", text, at });
const doc: Document = {
  id: "d",
  kind: "doc",
  name: "d",
  at: 9,
  tag: "Seguimiento",
  versions: [version("Original", 1)],
  baseline: 0,
};
const node = (text: string) => ({
  type: "doc",
  content: [{ type: "paragraph", content: [{ type: "text", text }] }],
});

describe("the stored baseline", () => {
  it("is the same after an agent edit adds a version", () => {
    const edited = {
      ...doc,
      versions: [...doc.versions!, version("Antes del cambio del agente", 2)],
    };
    expect(baselineOf(edited)!.text).toBe("Original");
  });
  it("is none without one, never the latest version", () => {
    expect(baselineOf({ ...doc, baseline: undefined })).toBeUndefined();
  });
  it("must name a version of the document", () => {
    expect(isEntity(doc)).toBe(true);
    for (const baseline of [1, -1, 0.5, "0"])
      expect(isEntity({ ...doc, baseline })).toBe(false);
    expect(isEntity({ ...doc, versions: undefined })).toBe(false);
  });
  it("without it, rejecting twice claims no restore and ends nothing", () => {
    const marked = {
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [
            { type: "text", text: "x", marks: [{ type: "insertion" }] },
          ],
        },
      ],
    };
    const first = decide(marked, undefined, true, "reject")!;
    expect(first).toMatchObject({
      event: "Cambios rechazados",
      finished: false,
    });
    expect(decide(first.json, undefined, true, "reject")).toBeUndefined();
    expect(decide(node("x"), undefined, true, "accept")).toBeUndefined();
  });
});
