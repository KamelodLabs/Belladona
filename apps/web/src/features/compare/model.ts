import { diffArrays } from "diff";
import type { RichText } from "../../contracts";

export type ChangeType =
  "replaced" | "inserted" | "deleted" | "moved" | "format";
export type Change = {
  id: string;
  type: ChangeType;
  clause: string;
  before: string;
  after: string;
};
export type Side = "old" | "new" | "both";
export type Part = {
  text: string;
  type?: "del" | "ins" | "moved";
  change?: string;
};
export type Paragraph = { heading: boolean; parts: Part[] };
type Op = Part & { side: Side };
export type Comparison = { ops: Op[]; changes: Change[] };
type Doc = { text?: string; json?: RichText };

const ordinals =
  "PRIMERA SEGUNDA TERCERA CUARTA QUINTA SEXTA SÉPTIMA OCTAVA NOVENA DÉCIMA".split(
    " ",
  );
const ordinal = new RegExp(`^(${ordinals.join("|")})[.ª ]`);
export const isHeading = (line: string) =>
  ordinal.test(line) ||
  (line.length < 70 && /\p{Lu}{3}/u.test(line) && line === line.toUpperCase());

/** The clause each character offset of a text belongs to. */
function clauses(text: string) {
  const starts: [number, string][] = [[0, "Proemio"]];
  let at = 0;
  for (const line of text.split("\n")) {
    const found = ordinal.exec(line);
    if (found) starts.push([at, "Cl. " + (ordinals.indexOf(found[1]) + 1)]);
    else if (/^firmas/i.test(line)) starts.push([at, "Firmas"]);
    at += line.length + 1;
  }
  return (offset: number) => starts.findLast(([from]) => from <= offset)![1];
}

type Block = { text: string; marks: Set<string>; attrs: string };
function blocks(node?: RichText, out: Block[] = []) {
  if (!node) return out;
  if (node.type === "paragraph" || node.type === "heading") {
    const marks = new Set<string>();
    let text = "";
    for (const leaf of node.content ?? []) {
      if (leaf.marks?.some((m) => m.type === "deletion")) continue;
      text += leaf.text ?? "";
      for (const m of leaf.marks ?? []) marks.add(m.type);
    }
    out.push({ text, marks, attrs: JSON.stringify(node.attrs ?? {}) });
  } else node.content?.forEach((child) => blocks(child, out));
  return out;
}
const markNames: [string, string][] = [
  ["bold", "Negritas"],
  ["italic", "Cursivas"],
  ["underline", "Subrayado"],
];
function formatting(a: Doc, b: Doc, clause: (offset: number) => string) {
  if (!a.json || !b.json) return [];
  const old = blocks(a.json);
  let offset = 0;
  return blocks(b.json).flatMap((block) => {
    const at = offset;
    offset += block.text.length + 1;
    const i = old.findIndex((o) => o.text === block.text);
    if (i < 0 || !block.text) return [];
    const [was] = old.splice(i, 1);
    const mark = markNames.find(
      ([m]) => was.marks.has(m) !== block.marks.has(m),
    )?.[1];
    const label =
      mark ??
      (was.attrs === block.attrs
        ? ""
        : /textAlign/.test(was.attrs + block.attrs)
          ? "Alineación"
          : "Formato de párrafo");
    return label
      ? [{ type: "format" as const, clause: clause(at), after: label }]
      : [];
  });
}

type Hunk = { del: string; ins: string; from: number; to: number };

/** Why a side has nothing to compare; `undefined` when it has text. */
export function missingText<D extends { name: string; text?: string }>(
  d: D,
  v: { number: string; text: string },
) {
  if (v.text.trim()) return;
  return d.text?.trim()
    ? {
        scan: undefined,
        title: "Esta versión no tiene texto guardado",
        body: `La ${v.number} de «${d.name}» no conserva su contenido, así que no se comparó. Elige otra versión.`,
      }
    : {
        scan: d,
        title: "No se puede leer este escaneo",
        body: `«${d.name}» no tiene texto reconocible, así que no se comparó. El original no se modificó.`,
      };
}

/** `undefined` when the texts are too far apart to compare on this device. */
export function compare(a: Doc, b: Doc): Comparison | undefined {
  const old = a.text ?? "",
    fresh = b.text ?? "";
  // Whole words, so an amount such as `$185,000.00` changes as one. A word
  // carries the space before it: spaces alone never anchor an alignment.
  const words = (t: string) => t.match(/\n|[^\S\n]*\S+|[^\S\n]+/g) ?? [];
  const diff = diffArrays(words(old), words(fresh), {
    timeout: 1000,
    maxEditLength: 12000,
  });
  if (!diff) return;
  const units: (string | Hunk)[] = [];
  let from = 0,
    to = 0;
  for (const part of diff) {
    const value = part.value.join("");
    if (part.added || part.removed) {
      const last = units.at(-1);
      const hunk =
        typeof last === "object" ? last : { del: "", ins: "", from, to };
      if (hunk !== last) units.push(hunk);
      if (part.removed) hunk.del += value;
      else hunk.ins += value;
    } else units.push(value);
    if (!part.added) from += value.length;
    if (!part.removed) to += value.length;
  }
  const hunks = units.filter((u): u is Hunk => typeof u === "object");
  const oldClause = clauses(old),
    newClause = clauses(fresh);
  // A sentence taken out of one place and put in another is one change.
  const moved = new Map<Hunk, Hunk>();
  for (const out of hunks) {
    const text = out.del.trim();
    if (out.ins.trim() || text.length < 20) continue;
    const into = hunks.find((h) => !h.del.trim() && h.ins.trim() === text);
    if (into) moved.set(out, into);
  }
  const arrivals = new Set(moved.values());
  const changes: Change[] = [];
  const ids = new Map<Hunk, string>();
  for (const hunk of hunks) {
    if (arrivals.has(hunk)) continue;
    const before = hunk.del.trim(),
      after = hunk.ins.trim();
    if (!before && !after) continue;
    const id = "change" + changes.length;
    const into = moved.get(hunk);
    ids.set(hunk, id);
    if (into) ids.set(into, id);
    changes.push({
      id,
      type: into
        ? "moved"
        : before && after
          ? "replaced"
          : after
            ? "inserted"
            : "deleted",
      clause: into
        ? `${oldClause(hunk.from)} → ${newClause(into.to).replace("Cl. ", "")}`
        : newClause(hunk.to),
      before,
      after: into ? before : after,
    });
  }
  for (const f of formatting(a, b, newClause))
    changes.push({ id: "change" + changes.length, before: "", ...f });
  const ops = units.flatMap((u): Op[] => {
    if (typeof u === "string") return [{ text: u, side: "both" }];
    const change = ids.get(u);
    const move = moved.has(u) || arrivals.has(u);
    const list: Op[] = [];
    for (const [side, text, type] of [
      ["old", u.del, "del"],
      ["new", u.ins, "ins"],
    ] as const) {
      const space = /^\s*/.exec(text)![0];
      if (space) list.push({ text: space, side });
      if (text.length > space.length)
        list.push({
          text: text.slice(space.length),
          side,
          change,
          type: move ? "moved" : type,
        });
    }
    return list;
  });
  return { ops, changes };
}

/** One side of the comparison, line by line. */
export function paragraphs({ ops }: Comparison, side: Side): Paragraph[] {
  const lines: Part[][] = [[]];
  for (const { side: of, ...part } of ops) {
    if (of !== "both" && side !== "both" && of !== side) continue;
    // Inline, a moved sentence is read where it is now.
    if (side === "both" && of === "old" && part.type === "moved") continue;
    part.text.split("\n").forEach((text, i) => {
      if (i) lines.push([]);
      if (text) lines.at(-1)!.push({ ...part, text });
    });
  }
  return lines.map((parts) => ({
    heading: isHeading(parts.map((p) => p.text).join("")),
    parts,
  }));
}

/**
 * Pages of a side. A line holding a form feed is a page break of the document;
 * without one, a page of about `room` characters ends before a heading.
 */
export function pages(list: Paragraph[], room = 1500) {
  const out: Paragraph[][] = [[]];
  let used = 0;
  for (const p of list) {
    const text = p.parts.map((s) => s.text).join("");
    const size = text.length;
    if (text === "\f" || (p.heading && used >= room)) {
      out.push([]);
      used = 0;
      if (text === "\f") continue;
    }
    out.at(-1)!.push(p);
    used += size;
  }
  return out;
}
