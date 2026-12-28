import { tracks } from "../editor/tracked";
// Applying an agent's proposed text change to a document, and showing it.
import type { RichText } from "../../contracts";

const occurrences = (text: string, part: string) =>
  part ? text.split(part).length - 1 : 0;

const textBlocks = (node: RichText): RichText[] =>
  node.content?.some((c) => c.type === "text")
    ? [node]
    : (node.content ?? []).flatMap(textBlocks);

/** Rewrites the text nodes of one block; the first covered node keeps its marks. */
function patchBlock(block: RichText, before: string, after: string) {
  const nodes = block.content ?? [];
  const joined = nodes.map((n) => n.text ?? "").join("");
  const from = joined.indexOf(before);
  const to = from + before.length;
  let offset = 0;
  const content: RichText[] = [];
  let placed = false;
  for (const node of nodes) {
    const start = offset;
    const own = node.text ?? "";
    offset += own.length;
    if (node.type !== "text" || offset <= from || start >= to) {
      content.push(node);
      continue;
    }
    const head = own.slice(0, Math.max(0, from - start));
    const tail = own.slice(Math.max(0, to - start));
    const text = head + (placed ? "" : after) + tail;
    placed = true;
    if (text) content.push({ ...node, text });
  }
  return { ...block, content };
}

/**
 * The document after replacing `before` with `after`, or `undefined` when the
 * text no longer holds `before` exactly once, so a stale proposal never applies.
 */
export function applyEdit(
  doc: { text?: string; json?: RichText },
  before: string,
  after: string,
) {
  const text = doc.text ?? "";
  // Unresolved changes are a person's to decide before anything patches them.
  if (doc.json && tracks(doc.json)) return undefined;
  if (occurrences(text, before) !== 1) return undefined;
  const replaced = text.replace(before, () => after);
  if (!doc.json) return { text: replaced, json: undefined };
  const matches = textBlocks(doc.json).filter((b) =>
    (b.content ?? [])
      .map((n) => n.text ?? "")
      .join("")
      .includes(before),
  );
  if (matches.length !== 1) return undefined;
  const swap = (node: RichText): RichText =>
    node === matches[0]
      ? patchBlock(node, before, after)
      : node.content
        ? { ...node, content: node.content.map(swap) }
        : node;
  return { text: replaced, json: swap(doc.json) };
}

export type Part = { type: "same" | "del" | "ins"; text: string };
/** Word-level contrast of two short passages. */
export function diffWords(before: string, after: string): Part[] {
  const a = before.split(/(\s+)/).filter(Boolean);
  const b = after.split(/(\s+)/).filter(Boolean);
  const table = Array.from({ length: a.length + 1 }, () =>
    new Array<number>(b.length + 1).fill(0),
  );
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--)
      table[i][j] =
        a[i] === b[j]
          ? table[i + 1][j + 1] + 1
          : Math.max(table[i + 1][j], table[i][j + 1]);
  const parts: Part[] = [];
  const push = (type: Part["type"], text: string) => {
    const last = parts.at(-1);
    if (last?.type === type) last.text += text;
    else parts.push({ type, text });
  };
  let i = 0,
    j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      push("same", a[i++]);
      j++;
    } else if (
      j >= b.length ||
      (i < a.length && table[i + 1][j] >= table[i][j + 1])
    )
      push("del", a[i++]);
    else push("ins", b[j++]);
  }
  return parts;
}

/** The line around `before`, split at the passage, to show a change in its sentence. */
export function contextOf(text: string | undefined, before: string) {
  const at = text?.indexOf(before) ?? -1;
  if (!text || at < 0) return undefined;
  const from = text.lastIndexOf("\n", at) + 1;
  const to = text.indexOf("\n", at + before.length);
  return {
    head: text.slice(from, at),
    tail: text.slice(at + before.length, to < 0 ? undefined : to),
  };
}
