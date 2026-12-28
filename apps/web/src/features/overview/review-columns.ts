// A guide rule is one string: "Title | preferred | alternative | escalation".

export const columnTitle = (column: string) =>
  column.split("|")[0]!.split(" · ")[0]!.trim();

/** The three fallback positions of a guide rule, if it is one. */
export function guidePositions(column: string) {
  const [title, ...rest] = column.split("|").map((x) => x.trim());
  if (!rest.length) return undefined;
  return {
    title,
    positions: (["Preferida", "Alternativa", "Escalamiento"] as const)
      .map((label, i) => ({ label, text: rest[i] }))
      .filter((p) => p.text),
  };
}
