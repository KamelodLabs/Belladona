import type { RichText } from "../../contracts";
import { isClauseTitle } from "../overview/clauses";

/** One clause two people rewrote; each side as whole blocks. */
export type Rival = {
  clause: string;
  mine: RichText[];
  theirs: RichText[];
};

const textOf = (n: RichText): string =>
  n.text ?? n.content?.map(textOf).join("") ?? "";

/** The top blocks of a document, grouped under the clause title above them. */
function clauses(doc: RichText) {
  const out = new Map<string, RichText[]>();
  let key = "";
  for (const node of doc.content ?? []) {
    const text = textOf(node).trim();
    if (node.type === "heading" || isClauseTitle(text)) {
      key = text;
      for (let n = 2; out.has(key); n++) key = text + " · " + n;
    }
    out.set(key, [...(out.get(key) ?? []), node]);
  }
  return out;
}

// A clause title read back from the editor is a heading; stored it may not be.
const same = (a?: RichText[], b?: RichText[]) =>
  JSON.stringify(a?.map(textAndMarks)) === JSON.stringify(b?.map(textAndMarks));
const textAndMarks = (n: RichText): unknown =>
  n.text !== undefined ? [n.text, n.marks] : n.content?.map(textAndMarks);

/**
 * Three-way merge by clause. Where both sides rewrote one clause, the document
 * keeps mine and the pair is reported: nothing is chosen for anyone.
 */
export function merge(base: RichText, mine: RichText, theirs: RichText) {
  const [b, m, t] = [base, mine, theirs].map(clauses);
  const order = [...t!.keys()];
  for (const [i, key] of [...m!.keys()].entries())
    if (!order.includes(key))
      order.splice(order.indexOf([...m!.keys()][i - 1]!) + 1, 0, key);
  const conflicts: Rival[] = [];
  const content = order.flatMap((key) => {
    const [was, me, they] = [b!.get(key), m!.get(key), t!.get(key)];
    if (same(me, was)) return they ?? [];
    if (same(they, was) || same(me, they)) return me ?? [];
    conflicts.push({ clause: key, mine: me ?? [], theirs: they ?? [] });
    return me ?? they ?? [];
  });
  return { json: { ...theirs, content }, conflicts };
}

/** The document with the chosen side of one conflict in its clause. */
export function resolveConflict(
  doc: RichText,
  rival: Rival,
  keep: "mine" | "theirs",
): RichText {
  if (keep === "mine") return doc;
  const parts = clauses(doc);
  if (!parts.has(rival.clause))
    return { ...doc, content: [...(doc.content ?? []), ...rival.theirs] };
  parts.set(rival.clause, rival.theirs);
  return { ...doc, content: [...parts.values()].flat() };
}
