// A review column is one string: "Title · Format · Instructions", or a guide
// rule "Title | preferred | alternative | escalation". Cells are keyed by
// `${docId}:${columnIndex}` plus an optional `-note` / `-history` suffix, so
// moving or deleting a column remaps those keys.

export const columnTitle = (column: string) =>
  column.split("|")[0].split(" · ")[0].trim();

export const formats = [
  "Texto",
  "Lista",
  "Número",
  "Moneda",
  "Sí/No",
  "Fecha",
  "Etiqueta",
  "Porcentaje",
  "Importe",
];

/** Column presets for Mexican commercial contracts. */
export const presets = [
  ["Partes", "Lista", "Quiénes firman el contrato y con qué carácter."],
  ["Vigencia", "Texto", "Plazo del contrato y fecha de inicio."],
  ["Renovación", "Texto", "Si se renueva y cómo se evita la renovación."],
  ["Penalización", "Porcentaje", "Pena convencional por incumplimiento."],
  ["Jurisdicción", "Texto", "Tribunales competentes para resolver disputas."],
  ["Ley aplicable", "Texto", "Legislación que rige el contrato."],
  [
    "Terminación anticipada",
    "Texto",
    "Causas y aviso para terminar antes del plazo.",
  ],
  [
    "Confidencialidad",
    "Texto",
    "Obligación de confidencialidad y su duración.",
  ],
].map(([title, format, prompt]) => ({
  title,
  column: [title, format, prompt].join(" · "),
}));

/** The three fallback positions of a guide column, if it is one. */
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

const keyPattern = /^(.+):(\d+)(-[a-z]+)?$/;
/** Rewrites `doc:column` keys; `undefined` from `to` drops the key. */
export function remapKey(
  key: string,
  to: (column: number) => number | undefined,
) {
  const [, doc, column, suffix = ""] = key.match(keyPattern) || [];
  if (!doc) return key;
  const next = to(Number(column));
  return next === undefined ? undefined : doc + ":" + next + suffix;
}
type Table = {
  columns?: string[];
  cells?: Record<string, string>;
  checked?: string[];
};
function remap(
  d: Table,
  columns: string[],
  to: (c: number) => number | undefined,
) {
  return {
    columns,
    cells: Object.fromEntries(
      Object.entries(d.cells || {}).flatMap(([key, value]) => {
        const next = remapKey(key, to);
        return next === undefined ? [] : [[next, value]];
      }),
    ),
    checked: (d.checked || []).flatMap((key) => remapKey(key, to) ?? []),
  };
}
export function moveColumn(d: Table, from: number, target: number) {
  const columns = [...(d.columns || [])];
  const [moved] = columns.splice(from, 1);
  columns.splice(target, 0, moved);
  return remap(d, columns, (c) =>
    c === from
      ? target
      : from < target && c > from && c <= target
        ? c - 1
        : from > target && c >= target && c < from
          ? c + 1
          : c,
  );
}
export function removeColumn(d: Table, at: number) {
  return remap(
    d,
    (d.columns || []).filter((_, i) => i !== at),
    (c) => (c === at ? undefined : c > at ? c - 1 : c),
  );
}
/** Replaces one column and forgets what was computed or corrected for it. */
export function replaceColumn(d: Table, at: number, column: string) {
  const columns = [...(d.columns || [])];
  columns[at] = column;
  return remap(d, columns, (c) => (c === at ? undefined : c));
}
