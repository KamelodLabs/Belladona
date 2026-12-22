// A small reading of answer text: paragraphs, bullet and numbered lists and
// pipe tables. Anything else is a paragraph, so odd model output stays legible.
export type Block = { start: number; end: number } & (
  | { kind: "p"; text: string }
  | { kind: "h"; text: string }
  | { kind: "ul" | "ol"; items: string[] }
  | { kind: "table"; rows: string[][] }
);

const bullet = /^\s*[-*•]\s+/;
const numbered = /^\s*\d+[.)]\s+/;
const heading = /^#{1,4}\s+/;
const divider = /^\s*\|?[\s:|-]+\|?\s*$/;
const cells = (line: string) =>
  line
    .trim()
    .replace(/^\||\|$/g, "")
    .split("|")
    .map((c) => c.trim());

export function blocksOf(text: string): Block[] {
  const blocks: Block[] = [];
  let offset = 0;
  for (const line of text.split("\n")) {
    const start = offset;
    const end = start + line.length;
    offset = end + 1;
    const last = blocks.at(-1);
    if (!line.trim()) {
      if (last) last.end = Math.max(last.end, start);
      blocks.push({ kind: "p", text: "", start: -1, end: -1 });
      continue;
    }
    const list = bullet.test(line) ? "ul" : numbered.test(line) ? "ol" : "";
    if (list) {
      const item = line.replace(list === "ul" ? bullet : numbered, "");
      if (last?.kind === list && last.start >= 0) {
        last.items.push(item);
        last.end = end;
      } else blocks.push({ kind: list, items: [item], start, end });
    } else if (line.trimStart().startsWith("|")) {
      if (last?.kind === "table" && last.start >= 0) {
        if (!divider.test(line)) last.rows.push(cells(line));
        last.end = end;
      } else blocks.push({ kind: "table", rows: [cells(line)], start, end });
    } else if (heading.test(line))
      blocks.push({ kind: "h", text: line.replace(heading, ""), start, end });
    else if (last?.kind === "p" && last.start >= 0) {
      last.text += "\n" + line;
      last.end = end;
    } else blocks.push({ kind: "p", text: line, start, end });
  }
  // Blank separators were placeholders that closed the previous block.
  return blocks.filter((b) => b.start >= 0);
}

/** Index of the block a citation anchored at `at` belongs to, or -1 without text. */
export function blockAt(blocks: Block[], at: number) {
  if (!blocks.length) return -1;
  const i = blocks.findLastIndex((b) => b.start < at);
  return Math.max(i, 0);
}
