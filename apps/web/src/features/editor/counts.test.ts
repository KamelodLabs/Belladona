import { describe, expect, it } from "vitest";
import { getSchema } from "@tiptap/core";
import { extensions } from "../overview/extensions";
import { changeCount, emptyFields, hasFields } from "./counts";

const mark = (type: string) => [{ type, attrs: { author: "a", at: 1 } }];
const text = (value: string, type?: string) => ({
  type: "text",
  text: value,
  ...(type && { marks: mark(type) }),
});

describe("what is still open in a document", () => {
  it("counts a replacement as one change and separate ones apart", () => {
    const json = {
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [
            text("un mes", "deletion"),
            text("dos meses", "insertion"),
            text(" y "),
            text("más", "insertion"),
          ],
        },
        { type: "paragraph", content: [text("fin", "deletion")] },
      ],
    };
    expect(changeCount(json)).toBe(3);
  });
  it("knows fields and how many are empty", () => {
    const doc = getSchema(extensions).nodeFromJSON({
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [
            {
              type: "templateVariable",
              attrs: { field: { name: "a", kind: "text", value: "" } },
            },
            {
              type: "templateVariable",
              attrs: { field: { name: "b", kind: "text", value: "x" } },
            },
          ],
        },
      ],
    });
    expect([hasFields(doc), emptyFields(doc)]).toEqual([true, 1]);
  });
});
