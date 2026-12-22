import type { JSONContent } from "@tiptap/core";

const clause =
  /^(?:(?:(?:v[ií]g[eé]sima|d[eé]cima|trig[eé]sima)\s*)?(?:primera|segunda|tercera|cuarta|quinta|sexta|s[eé]ptima|octava|novena)|d[eé]cima|vig[eé]sima|cl[aá]usula +[0-9ivxlcdm]+|art[ií]culo +[0-9]+)[.ª:–—-]+\s*\S/iu;

// Clause titles are short lines such as "PRIMERA. Objeto".
export const isClauseTitle = (text: string) => {
  const t = text.trim();
  return t.length <= 120 && clause.test(t);
};

const textOf = (n: JSONContent): string =>
  n.text ?? n.content?.map(textOf).join("") ?? "";

// Makes clause titles real level-2 headings (level 1 is the document title).
// Idempotent: returns the same object when nothing needs to change.
export function withClauseHeadings(doc: JSONContent): JSONContent {
  if (doc.type !== "doc" || !doc.content) return doc;
  let changed = false;
  const content = doc.content.map((n) => {
    const convertible =
      n.type === "paragraph" ||
      (n.type === "heading" && Number(n.attrs?.level) === 1);
    if (!convertible || !isClauseTitle(textOf(n))) return n;
    changed = true;
    return { ...n, type: "heading", attrs: { ...n.attrs, level: 2 } };
  });
  return changed ? { ...doc, content } : doc;
}
