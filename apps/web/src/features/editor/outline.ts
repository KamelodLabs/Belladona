import type { Node } from "@tiptap/pm/model";
import { fold } from "../overview/model";
import { isClauseTitle } from "../overview/clauses";
import { titleNumber } from "./numbering";
const clause = /^.+?\.\s+(.+?)\.?$/;
export type OutlineEntry = { number: string; label: string; at: number };

/** The parts of a document as the clause list names them. */
export function outlineEntries(
  blocks: { text: string; at: number; level: number }[],
  /** The index of the document, whose "4.ª Garantías" names clause 4 short. */
  index: { label: string }[] = [],
): OutlineEntry[] {
  const out: OutlineEntry[] = [];
  if (blocks.some((b) => b.text === "DECLARACIONES"))
    out.push({ number: "", label: "Proemio", at: blocks[0]!.at });
  for (const b of blocks) {
    if (!b.level || b.text === "CLÁUSULAS") continue;
    const n = titleNumber(b.text);
    const m = n ? b.text.match(clause) : null;
    const known = { DECLARACIONES: "Declaraciones", FIRMAS: "Firmas" }[b.text];
    out.push({
      number: m ? String(n) : "",
      label: m
        ? (index
            .find((i) => i.label.startsWith(n + ".ª "))
            ?.label.slice((n + ".ª ").length) ?? m[1]!)
        : (known ?? b.text),
      at: b.at,
    });
  }
  return out;
}

/** The clause a position of the text falls in. */
export const clauseAt = (
  blocks: Parameters<typeof outlineEntries>[0],
  at: number,
) => outlineEntries(blocks).findLast((e) => e.at <= at);

type Block = { text: string; at: number; end: number; level: number };
export function structure(doc: Node, name: string) {
  const blocks: Block[] = [];
  doc.descendants((node, pos) => {
    if (!node.isTextblock) return;
    const text = node.textContent.trim();
    if (!text) return false;
    const title =
      pos === 0 && fold(text) === fold(name.replace(/\.[^.]+$/, ""));
    const level = title
      ? 0
      : isClauseTitle(text)
        ? 1
        : node.type.name === "heading"
          ? Number(node.attrs.level)
          : 0;
    blocks.push({ text, at: pos + 1, end: pos + 1 + node.content.size, level });
    return false;
  });
  return blocks;
}
