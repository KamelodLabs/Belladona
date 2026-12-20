// Physical dimensions in millimeters, independent of editor zoom.
export const sizes = {
  Carta: [215.9, 279.4],
  A4: [210, 297],
  Oficio: [215.9, 330.2],
} as const;
export type Paper = {
  size: keyof typeof sizes;
  landscape: boolean;
  top: number;
  bottom: number;
  left: number;
  right: number;
  header: string;
  footer: string;
  numbering: "none" | "left" | "center" | "right";
};
export const defaultPaper: Paper = {
  size: "A4",
  landscape: false,
  top: 20,
  bottom: 20,
  left: 20,
  right: 20,
  header: "",
  footer: "",
  numbering: "none",
};
export function dimensions(p: Paper = defaultPaper) {
  const [w, h] = sizes[p.size] ?? sizes.A4;
  return p.landscape ? { width: h, height: w } : { width: w, height: h };
}
export function marginIssue(p: Paper) {
  const { width, height } = dimensions(p);
  if (
    [p.top, p.bottom, p.left, p.right].some(
      (n) => !Number.isInteger(n) || n < 5,
    )
  )
    return "Usa márgenes de al menos 0.5 cm con un decimal como máximo.";
  if (
    (p.header && p.top < 15) ||
    ((p.footer || p.numbering !== "none") && p.bottom < 15)
  )
    return "Reserva al menos 1.5 cm en el margen del encabezado o del pie de página.";
  if (width - p.left - p.right < 60 || height - p.top - p.bottom < 60)
    return "Deja al menos 6 cm de ancho y alto para el texto.";
  return "";
}
export function templatePaper(p?: Paper) {
  return p && { ...p, header: "", footer: "" };
}

// Old documents have no paper entry. Reject malformed stored values before
// inserting any dimensions or positions into a stylesheet or a Word part.
export function outputPaper(p?: Paper): Paper {
  if (
    !p ||
    !Object.hasOwn(sizes, p.size) ||
    typeof p.landscape !== "boolean" ||
    typeof p.header !== "string" ||
    typeof p.footer !== "string" ||
    !["none", "left", "center", "right"].includes(p.numbering) ||
    marginIssue(p)
  )
    return defaultPaper;
  const line = (s: string) =>
    Array.from(s)
      .filter((c) => {
        const n = c.codePointAt(0)!;
        return (
          n >= 32 && (n < 0xd800 || n > 0xdfff) && n !== 0xfffe && n !== 0xffff
        );
      })
      .slice(0, 60)
      .join("");
  return { ...p, header: line(p.header), footer: line(p.footer) };
}

// Hex escapes keep even quotes, backslashes and closing tags literal.
function content(text: string) {
  return (
    '"' +
    Array.from(text, (c) => "\\" + c.codePointAt(0)!.toString(16) + " ").join(
      "",
    ) +
    '"'
  );
}
export function printStyle(settings?: Paper) {
  const p = outputPaper(settings);
  const { width, height } = dimensions(p);
  const box = (place: string, value: string) =>
    "@" +
    place +
    " {content:" +
    value +
    ";font:10pt/1.25 Georgia,serif;color:#26242a;overflow-wrap:anywhere;}";
  return [
    "@page studio {",
    "size:" + width + "mm " + height + "mm;",
    "margin:" +
      [p.top, p.right, p.bottom, p.left].map((v) => v + "mm").join(" ") +
      ";",
    p.header ? box("top-left", content(p.header)) : "",
    p.footer
      ? box(
          p.numbering === "left" ? "bottom-right" : "bottom-left",
          content(p.footer),
        )
      : "",
    p.numbering === "none" ? "" : box("bottom-" + p.numbering, "counter(page)"),
    "}",
  ].join("\n");
}
