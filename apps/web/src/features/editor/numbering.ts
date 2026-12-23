import type { Node } from "@tiptap/pm/model";
import type { Transaction } from "@tiptap/pm/state";
import { isClauseTitle } from "../overview/clauses";

export const numberings = [
  ["ordinal", "Cláusulas ordinales", "PRIMERA, SEGUNDA"],
  ["decimal", "Decimal", "1, 1.1, 1.1.1"],
  ["article", "Artículos", "Artículo 1, Artículo 2"],
] as const;
export type Numbering = (typeof numberings)[number][0];

const units =
  "PRIMERA SEGUNDA TERCERA CUARTA QUINTA SEXTA SÉPTIMA OCTAVA NOVENA".split(
    " ",
  );
export const ordinals = [
  ...units,
  "DÉCIMA",
  ...units.map((u) => "DÉCIMA " + u),
  "VIGÉSIMA",
];
// The longer names first, or "DÉCIMA PRIMERA" would read as "DÉCIMA".
const word = [...ordinals].sort((a, b) => b.length - a.length).join("|");
const title = new RegExp(
  `^(?:(${word})\\.|(\\d+)\\.(?!\\d)|art[ií]culo\\s+(\\d+)\\.)`,
  "iu",
);
/** A mention of a clause of this instrument, never of another one. */
const mention = new RegExp(
  `\\b(?:(el|la|del|de la) )?(cl[aá]usula|art[ií]culo) (${word}|\\d+(?:\\.ª)?)(?![\\p{L}\\d])(?!\\s+(?:del|de la|de los)\\s)`,
  "giu",
);

/** The number a title or a mention names, from 1. */
export const numberOf = (name: string) =>
  /^\d/.test(name)
    ? parseInt(name, 10)
    : ordinals.indexOf(name.toUpperCase()) + 1;
export const titleNumber = (text: string) => {
  const m = text.match(title);
  return m ? numberOf(m[1] ?? m[2] ?? m[3]!) : 0;
};
const titled = (n: number, to: Numbering) =>
  to === "ordinal"
    ? ordinals[n - 1] && ordinals[n - 1] + "."
    : (to === "article" ? "Artículo " : "") + n + ".";
// The noun changes gender: "de la cláusula" reads "del artículo".
const determiner = (was: string, masculine: boolean) => {
  const of = was.toLowerCase().startsWith("de");
  return masculine ? (of ? "del" : "el") : of ? "de la" : "la";
};
const sentence = (s: string) => s[0] + s.slice(1).toLowerCase();

export type Rewrite = {
  from: number;
  to: number;
  before: string;
  after: string;
};

/**
 * The words of a block as they read now, and where each character sits. A leaf
 * such as a field takes one placeholder; struck text is left out.
 */
function reading(block: Node) {
  let text = "";
  const at: number[] = [];
  block.forEach((node, offset) => {
    if (node.marks.some((m) => m.type.name === "deletion")) return;
    const chars = node.isText ? node.text! : "\ufffc";
    for (let i = 0; i < chars.length; i++) at.push(offset + i);
    text += chars;
  });
  return { text, at };
}

/** What changing the convention would rewrite: titles and their mentions. */
export function renumber(doc: Node, to: Numbering): Rewrite[] {
  const out: Rewrite[] = [];

  doc.descendants((node, pos) => {
    if (!node.isTextblock) return;
    const { text, at } = reading(node);
    const add = (index: number, before: string, after?: string) => {
      if (after && after !== before)
        out.push({
          from: pos + 1 + at[index]!,
          to: pos + 2 + at[index + before.length - 1]!,
          before,
          after,
        });
    };
    const heading =
      (node.type.name === "heading" && node.attrs.level > 1) ||
      isClauseTitle(text);
    const m = heading ? text.match(title) : null;
    if (m) add(0, m[0], titled(titleNumber(text), to));
    for (const found of text.matchAll(mention)) {
      const [all, article, noun, name] = found;
      if (heading && found.index === 0) continue;
      const n = numberOf(name!);
      if (!n || (to === "ordinal" && !ordinals[n - 1])) continue;
      const nextNoun = to === "article" ? "artículo" : "cláusula";
      const next = to === "ordinal" ? sentence(ordinals[n - 1]!) : String(n);
      const swapped =
        noun!.toLowerCase().startsWith("art") !== (to === "article");
      const det = article
        ? (swapped ? determiner(article, to === "article") : article) + " "
        : "";
      add(
        found.index,
        all,
        det +
          (noun![0] === noun![0]!.toUpperCase()
            ? sentence(nextNoun.toUpperCase())
            : nextNoun) +
          " " +
          next,
      );
    }
    return false;
  });
  return out;
}

/**
 * Rewrites exactly the list that was previewed, or nothing at all: null when
 * any entry no longer reads as it did.
 */
export function applyRenumber(tr: Transaction, list: Rewrite[]) {
  if (list.some((r) => tr.doc.textBetween(r.from, r.to) !== r.before))
    return null;
  // From the end, so earlier positions stay where they were.
  for (const r of [...list].reverse()) tr.insertText(r.after, r.from, r.to);
  return tr;
}
