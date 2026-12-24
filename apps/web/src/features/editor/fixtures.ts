import type { EntityOf, RichText } from "../../contracts";

const at = Date.parse("2027-01-12T10:30:00-06:00");
const about = {
  author: "Agente",
  origin: "agent",
  at,
  reason: "Ajustar monto y plazo de pago",
  source: "Instrucción del cliente en el correo del 11 ene.",
};
const text = (text: string): RichText => ({ type: "text", text });
const marked = (value: string, type: "insertion" | "deletion"): RichText => ({
  ...text(value),
  marks: [{ type, attrs: about }],
});
const p = (...parts: (string | RichText)[]): RichText => ({
  type: "paragraph",
  content: parts.map((x) => (typeof x === "string" ? text(x) : x)),
});
const h = (level: number, value: string): RichText => ({
  type: "heading",
  attrs: { level },
  content: [text(value)],
});
const changed = (before: string, after: string) => [
  marked(before, "deletion"),
  marked(after, "insertion"),
];

const english: RichText = {
  type: "doc",
  content: [
    h(1, "SETTLEMENT AGREEMENT"),
    p(
      "Between Altavista and Nordhaven Ltd., concerning ICC Arbitration 27114/2026.",
    ),
    h(2, "1. Payment"),
    p(
      "Nordhaven shall pay Altavista USD ",
      ...changed("1,850,000", "2,100,000"),
      " within ",
      ...changed("sixty (60)", "forty-five (45)"),
      " days of signature.",
    ),
    h(2, "2. Withdrawal of claims"),
    p(
      "Upon receipt of payment, both parties shall request the termination of the arbitration.",
    ),
    h(2, "3. Governing law and seat"),
    p(
      "This Agreement is governed by the law of England and Wales. Seat of arbitration: Paris.",
    ),
    h(2, "4. Language"),
    p("In case of discrepancy, the English text prevails."),
  ],
};
const spanish: RichText = {
  type: "doc",
  content: [
    h(1, "CONVENIO TRANSACCIONAL"),
    p(
      "Entre Altavista y Nordhaven Ltd., respecto del Arbitraje CCI 27114/2026.",
    ),
    h(2, "1. Pago"),
    p(
      "Nordhaven pagará a Altavista USD ",
      ...changed("1,850,000", "2,100,000"),
      " dentro de los ",
      ...changed("sesenta (60)", "cuarenta y cinco (45)"),
      " días naturales siguientes a la firma.",
    ),
    h(2, "2. Desistimiento"),
    p(
      "Recibido el pago, ambas partes solicitarán la terminación del arbitraje.",
    ),
    h(2, "3. Ley aplicable y sede"),
    p(
      "Este convenio se rige por la ley de Inglaterra y Gales. Sede del arbitraje: París.",
    ),
    h(2, "4. Idioma"),
    p("En caso de discrepancia, prevalece el texto en inglés."),
  ],
};

const plain = (json: RichText): string =>
  json.text ?? (json.content ?? []).map(plain).join("");

/** Sample: a settlement agreement kept in two languages, with one change. */
export function bilingual(): EntityOf<"doc"> {
  const version = {
    name: "Convenio transaccional.docx",
    text: "",
    at: at - 86400000,
  };
  return {
    id: "settlement",
    kind: "doc",
    name: "Convenio transaccional.docx",
    title: "Convenio transaccional",
    at,
    json: english,
    text: plain(english),
    parallel: {
      json: spanish,
      labels: ["English", "Español"],
      prevails: "inglés",
      clause: 4,
    },
    tag: "Seguimiento",
    baseline: 0,
    versions: [{ ...version, json: english }],
  };
}
