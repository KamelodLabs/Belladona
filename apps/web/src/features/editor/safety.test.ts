import { getSchema } from "@tiptap/core";
import { Slice } from "@tiptap/pm/model";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { extensions } from "../overview/extensions";
import { rich } from "../overview/reader";
import { word } from "../overview/files";
import { decide, Deletion, stamp } from "./tracked";

const node = (
  text: string,
  type?: string,
  attrs?: Record<string, unknown>,
) => ({
  type: "doc",
  content: [
    {
      type: "paragraph",
      content: [
        { type: "text", text, ...(type && { marks: [{ type, attrs }] }) },
      ],
    },
  ],
});
const bad = node("Hola", "insertion", { author: { toString: 1 }, at: 1e20 });

describe("copy, cut and drag", () => {
  it("carry no struck text and no authorship, in any flavour", () => {
    const schema = getSchema(extensions);
    const doc = schema.nodeFromJSON({
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [
            {
              type: "text",
              text: "borrado",
              marks: [{ type: "deletion", attrs: { author: "Ana", at: 1 } }],
            },
            {
              type: "text",
              text: "nuevo",
              marks: [{ type: "insertion", attrs: { author: "Ana", at: 1 } }],
            },
          ],
        },
      ],
    });
    const plugin = (
      Deletion.config.addProseMirrorPlugins as unknown as () => {
        props: { transformCopied: (s: Slice) => Slice };
      }[]
    ).call({})[0];
    const out = plugin.props.transformCopied(new Slice(doc.content, 0, 0));
    const json = JSON.stringify(out.content.toJSON());
    expect(json).toContain("nuevo");
    expect(json).not.toMatch(/borrado|insertion|Ana/);
  });
});

describe("stored authorship", () => {
  it("clamps a time no date can hold", () => {
    expect(stamp(1e20).getTime()).toBe(0);
    expect(stamp("abc").getTime()).toBe(0);
    expect(stamp(5).getTime()).toBe(5);
  });
  it("never breaks the reader or the Word file", () => {
    expect(() => renderToStaticMarkup(rich(bad))).not.toThrow();
    expect(() => word({ name: "x", json: bad } as never)).not.toThrow();
  });
});

describe("rejecting", () => {
  const baseline = node("Original");
  const current = node("Original y algo sin marcar");
  it("restores the baseline when tracking was on", () => {
    expect(decide(current, baseline, true, "reject")).toEqual({
      json: baseline,
      event: "Original restaurado",
      finished: true,
    });
  });
  it("restores it even when the text also has marks", () => {
    const marked = node("x", "insertion", { author: "a", at: 1 });
    expect(decide(marked, baseline, true, "reject")!.json).toEqual(baseline);
  });
  it("keeps tracking on when there is no original to go back to", () => {
    const marked = node("x", "insertion", { author: "a", at: 1 });
    expect(decide(marked, undefined, true, "reject")).toMatchObject({
      event: "Cambios rechazados",
      finished: false,
    });
    expect(decide(current, undefined, true, "reject")).toBeUndefined();
  });
  it("resolves only the marks outside tracking", () => {
    const marked = node("x", "insertion", { author: "a", at: 1 });
    expect(decide(marked, baseline, false, "reject")).toMatchObject({
      event: "Cambios rechazados",
      finished: true,
    });
  });
});
