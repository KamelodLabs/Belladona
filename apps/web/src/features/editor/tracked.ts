import { Mark, getText, getTextSerializersFromSchema } from "@tiptap/core";
import { Plugin } from "@tiptap/pm/state";
import type { Fragment, Schema } from "@tiptap/pm/model";
import type { RichText } from "../../contracts";

// Attributes are data about a change, never markup of their own.
const author = {
  default: "",
  parseHTML: (e: HTMLElement) => (e.dataset.author ?? "").slice(0, 80),
  renderHTML: (a: Record<string, unknown>) => ({
    "data-author": String(a.author ?? ""),
  }),
};
const at = {
  default: 0,
  parseHTML: (e: HTMLElement) => Number(e.dataset.at) || 0,
  renderHTML: (a: Record<string, unknown>) => ({
    "data-at": String(a.at ?? 0),
  }),
};
const tracked = (name: "insertion" | "deletion", tag: "ins" | "del") =>
  Mark.create({
    name,
    inclusive: false,
    addAttributes: () => ({ author, at }),
    parseHTML: () => [{ tag: tag + "[data-author]" }],
    renderHTML: ({ HTMLAttributes }) => [tag, HTMLAttributes, 0],
  });

/** Tracked changes are real `<ins>` and `<del>` with their author and time. */
export const Insertion = tracked("insertion", "ins");
export const Deletion = tracked("deletion", "del").extend({
  addProseMirrorPlugins: () => [
    new Plugin({
      props: {
        clipboardTextSerializer: (slice) => clipText(slice.content),
      },
    }),
  ],
});

const marked = (n: RichText, type: string) =>
  !!n.marks?.some((m) => m.type === type);
export const tracks = (n: RichText): boolean =>
  marked(n, "insertion") || marked(n, "deletion") || !!n.content?.some(tracks);

/** The document with every tracked change accepted or rejected. */
export function resolve(node: RichText, decision: "accept" | "reject") {
  const gone = decision === "accept" ? "deletion" : "insertion";
  const out: RichText = { ...node };
  if (node.marks)
    out.marks = node.marks.filter(
      (m) => m.type !== "insertion" && m.type !== "deletion",
    );
  if (node.content)
    out.content = node.content
      .filter((child) => !marked(child, gone))
      .map((child) => resolve(child, decision));
  return out;
}

/**
 * The text of the document as it reads now: struck words are not part of it, so
 * search, the agent and verification never see them.
 */
export function liveText(schema: Schema, json: RichText) {
  return getText(
    schema.nodeFromJSON(tracks(json) ? resolve(json, "accept") : json),
    {
      blockSeparator: "\n",
      textSerializers: getTextSerializersFromSchema(schema),
    },
  );
}

/** The plain text a copy takes, without what was struck. */
export function clipText(content: Fragment) {
  let text = "",
    first = true;
  content.descendants((node) => {
    if (node.isTextblock) {
      if (!first) text += "\n";
      first = false;
    }
    if (node.isText && !node.marks.some((m) => m.type.name === "deletion"))
      text += node.text;
  });
  return text;
}
