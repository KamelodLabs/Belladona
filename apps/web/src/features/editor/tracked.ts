import { Mark } from "@tiptap/core";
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
export const Deletion = tracked("deletion", "del");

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
