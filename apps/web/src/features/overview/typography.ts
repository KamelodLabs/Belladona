// These are the only document values that may become CSS or Word attributes.
export const families = [
  "Georgia",
  "Arial",
  "Times New Roman",
  "Calibri",
  "Courier New",
  "Instrument Sans",
];
export const points = [
  8, 9, 10, 11, 12, 13, 14, 15, 16, 18, 20, 22, 24, 26, 28, 32, 36, 40, 48, 60,
  72,
];
export const spacing = ["1", "1.15", "1.5", "2"];
export const alignments = ["left", "center", "right", "justify"] as const;
type Attributes = Record<string, unknown>;
export function textStyle(a: Attributes = {}) {
  const family = String(a.fontFamily ?? "");
  const size = String(a.fontSize ?? "");
  const color = String(a.color ?? "");
  return {
    fontFamily: families.includes(family) ? family : undefined,
    fontSize: points.some((n) => size === n + "pt") ? size : undefined,
    color: /^#[\da-f]{6}$/i.test(color) ? color : undefined,
  };
}
export function paragraphStyle(a: Attributes = {}) {
  const align = alignments.find((x) => x === a.textAlign);
  const lineHeight = spacing.find((n) => n === String(a.spacing));
  const inset = [1, 2, 3, 4].find((n) => String(n) === String(a.indent));
  return {
    textAlign: align,
    lineHeight,
    marginLeft: inset ? inset + "em" : undefined,
  };
}
