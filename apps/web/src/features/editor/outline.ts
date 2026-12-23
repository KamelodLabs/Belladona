const ordinals = [
  "PRIMERA",
  "SEGUNDA",
  "TERCERA",
  "CUARTA",
  "QUINTA",
  "SEXTA",
  "SÉPTIMA",
  "OCTAVA",
  "NOVENA",
  "DÉCIMA",
];
const clause = new RegExp(`^(${ordinals.join("|")})\\.\\s*(.+?)\\.?$`, "i");

export type OutlineEntry = { number: string; label: string; at: number };

/** The parts of a document as the clause list names them. */
export function outlineEntries(
  blocks: { text: string; at: number; level: number }[],
): OutlineEntry[] {
  const out: OutlineEntry[] = [];
  if (blocks.some((b) => b.text === "DECLARACIONES"))
    out.push({ number: "", label: "Proemio", at: blocks[0]!.at });
  for (const b of blocks) {
    if (!b.level || b.text === "CLÁUSULAS") continue;
    const m = b.text.match(clause);
    const known = { DECLARACIONES: "Declaraciones", FIRMAS: "Firmas" }[b.text];
    out.push({
      number: m ? String(ordinals.indexOf(m[1]!.toUpperCase()) + 1) : "",
      label: m ? m[2]! : (known ?? b.text),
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
