import type { Node } from "@tiptap/pm/model";
import type { RichText } from "../../contracts";
import { fieldFrom, formatField } from "../overview/legal-fields";

const changed = (n: RichText) =>
  !!n.marks?.some((m) => m.type === "insertion" || m.type === "deletion");

/** Runs of marked text: a word struck and replaced is one change. */
export function changeCount(node: RichText): number {
  let count = 0,
    open = false;
  for (const child of node.content ?? []) {
    if (child.text === undefined) {
      count += changeCount(child);
      open = false;
    } else {
      const now = changed(child);
      if (now && !open) count++;
      open = now;
    }
  }
  return count;
}

const fieldsOf = (doc: Node) => {
  const all: Node[] = [];
  doc.descendants((n) => {
    if (n.type.name === "templateVariable") all.push(n);
  });
  return all;
};
export const hasFields = (doc: Node) => fieldsOf(doc).length > 0;
export const emptyFields = (doc: Node) =>
  fieldsOf(doc).filter((n) => !formatField(fieldFrom(n.attrs))).length;
