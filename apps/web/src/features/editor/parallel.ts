import type { Node, Schema } from "@tiptap/pm/model";
import { EditorState } from "@tiptap/pm/state";
import type { Parallel, RichText } from "../../contracts";
import { changes, decideChange, type Change } from "./tracked";

/** The number of the clause a position falls in: headings below the title. */
function clauseOf(doc: Node, at: number) {
  let n = 0;
  doc.forEach((node, pos) => {
    if (pos < at && node.type.name === "heading" && node.attrs.level > 1) n++;
  });
  return n;
}

/** The words around the changes of one clause, as they were and would be. */
function reading(doc: Node, list: Change[]) {
  const first = list[0]!.from,
    last = list.at(-1)!.to;
  const block = doc.resolve(first);
  const start = block.start(),
    end = block.end();
  const part = (from: number, to: number, gone: string) => {
    let out = "";
    doc.nodesBetween(from, to, (node, pos) => {
      if (node.isText && !node.marks.some((m) => m.type.name === gone))
        out += node.text!.slice(Math.max(0, from - pos), to - pos);
    });
    return out;
  };
  const lead = part(start, first, "insertion").match(/\S+\s*$/)?.[0] ?? "";
  const tail = part(last, end, "insertion").match(/^\s*\S+/)?.[0] ?? "";
  return {
    before: (lead + part(first, last, "insertion") + tail).trim(),
    after: (lead + part(first, last, "deletion") + tail).trim(),
  };
}

export type Pair = {
  clause: number;
  author: string;
  at: number;
  reason: string;
  source: string;
  /** One per language; undefined where that column has no change. */
  sides: (undefined | { before: string; after: string })[];
};

/** The pending changes of both columns, one entry per clause. */
export function pairs(first: Node, second: Node): Pair[] {
  const found = [first, second].map((doc) => {
    const out = new Map<number, Change[]>();
    for (const c of changes(doc)) {
      const n = clauseOf(doc, c.from);
      out.set(n, [...(out.get(n) ?? []), c]);
    }
    return { doc, out };
  });
  const clauses = new Set(found.flatMap((x) => [...x.out.keys()]));
  return [...clauses]
    .sort((a, b) => a - b)
    .map((clause) => {
      const { author, at, reason, source } = found
        .flatMap((x) => x.out.get(clause) ?? [])
        .at(0)!;
      return {
        clause,
        author,
        at,
        reason,
        source,
        sides: found.map(({ doc, out }) => {
          const list = out.get(clause);
          return list && reading(doc, list);
        }),
      };
    });
}

/** One column with the changes of a clause accepted or rejected. */
export function decideClause(
  schema: Schema,
  json: RichText,
  clause: number,
  decision: "accept" | "reject",
): RichText {
  const doc = schema.nodeFromJSON(json);
  const { tr } = EditorState.create({ doc });
  for (const c of changes(doc).reverse())
    if (clauseOf(doc, c.from) === clause) decideChange(tr, c, decision);
  return tr.doc.toJSON();
}

const figures = (text: string) =>
  (text.match(/\d+(?:[.,]\d+)*/g) ?? []).sort().join(" ");
export const figuresMatch = (first: string, second: string) =>
  figures(first) === figures(second);

/**
 * What restoring a version does to the second column: never leaves it behind,
 * and never takes for checked what was not recorded as checked.
 */
export function restored(
  current: Parallel | undefined,
  version: { parallel?: RichText; parallelReview?: number },
) {
  if (!current) return {};
  return {
    parallel: version.parallel
      ? {
          ...current,
          json: version.parallel,
          review: (version.parallelReview ?? 1) || undefined,
        }
      : undefined,
  };
}
