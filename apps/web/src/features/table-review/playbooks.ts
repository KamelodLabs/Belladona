/**
 * Sample playbooks (example data, not legal advice) and the estimate of a run.
 * The playbooks of a firm arrive with `Despacho`.
 */
import type {
  AnswerType,
  Playbook as FirmPlaybook,
  ReviewColumn,
} from "../../contracts";

type Col = [
  name: string,
  type: AnswerType,
  instruction: string,
  compare?: string,
];

export type Playbook = {
  id: string;
  name: string;
  party?: string;
  /** The published version; the samples are their first. */
  version?: number;
  summary: string;
  columns: Col[];
  extra: Col[];
};

/** Published rules only: a draft changes no review until it is published. */
export const fromFirm = (books: FirmPlaybook[]): Playbook[] =>
  books
    .filter((b) => b.version > 0 && b.rules.length > 0)
    .map((b) => ({
      id: b.id,
      name: b.name,
      party: b.party,
      version: b.version,
      summary: "",
      columns: b.rules.map((r): Col => [
        r.topic,
        "text",
        r.standard.text || r.topic,
      ]),
      extra: [],
    }));

export const playbooks: Playbook[] = [
  {
    id: "pb-lease",
    name: "Arrendamiento comercial",
    party: "arrendatario",
    summary: "Vigencia, renta, incremento, pena, preaviso, cesión",
    columns: [
      ["Arrendador", "text", "Razón social de quien da en arrendamiento"],
      [
        "Vigencia hasta",
        "date",
        "Fecha final del plazo forzoso, sin prórrogas",
      ],
      ["Renta mensual", "amount", "Renta mensual vigente, sin IVA"],
      [
        "Incremento anual",
        "text",
        "Índice, puntos adicionales y tope",
        "Tope 8 %",
      ],
      [
        "Pena por term. anticipada",
        "text",
        "Meses de renta y cuándo deja de aplicar",
        "Máx. 2 meses",
      ],
      [
        "Preaviso del arrendador",
        "number",
        "¿Con cuántos días de anticipación debe avisar el arrendador para terminar o no renovar el contrato? Si el plazo se expresa en meses, conviértelo a días.",
        "Mín. 90 días",
      ],
      [
        "Cesión permitida",
        "yes_no",
        "Si el arrendatario puede ceder o subarrendar",
      ],
      [
        "Cumple playbook",
        "verdict",
        "Cumple, Desviación o Inaceptable según el playbook",
        "Arrendatario",
      ],
    ],
    extra: [
      ["Depósito en garantía", "text", "Monto y condiciones de devolución"],
      ["Renta variable", "text", "Porcentaje sobre ventas, si existe"],
      ["Seguro", "text", "Seguros que exige el contrato"],
      ["Jurisdicción", "text", "Tribunales competentes"],
    ],
  },
  {
    id: "pb-services",
    name: "Prestación de servicios",
    summary:
      "Objeto, contraprestación, entregables, responsabilidad, terminación",
    columns: [
      "Objeto",
      "Contraprestación",
      "Entregables",
      "Plazo",
      "Responsabilidad",
      "Terminación",
      "Jurisdicción",
    ].map((n): Col => [n, "text", n + " pactado en el contrato"]),
    extra: [],
  },
  {
    id: "pb-nda",
    name: "Confidencialidad",
    summary: "Partes, plazo, excepciones, pena convencional, jurisdicción",
    columns: [
      "Partes",
      "Plazo",
      "Información protegida",
      "Excepciones",
      "Pena convencional",
      "Jurisdicción",
    ].map((n): Col => [n, "text", n + " según el acuerdo"]),
    extra: [],
  },
];

export const column = (
  [name, type, instruction, compare]: Col,
  id: string,
): ReviewColumn => ({
  id,
  name,
  type,
  instruction,
  revision: 1,
  ...(compare && { compare }),
});

export const columnsOf = (p: Playbook) =>
  p.columns.map((c, i) => column(c, "c" + (i + 1)));

/**
 * Time, and the share of the weekly limit when the workspace reports its usage.
 * The server decides both before it runs anything.
 */
/** Every column needs a name and a question before anything runs. */
export const complete = (columns: ReviewColumn[]) =>
  !!columns.length &&
  columns.every((c) => c.name.trim() && c.instruction.trim());

export function estimate(cells: number, usage?: string) {
  const minutes = Math.max(1, Math.ceil((cells * 2) / 60));
  if (!usage) return { minutes };
  try {
    const u = JSON.parse(usage) as Record<string, number> & { reset?: string };
    const percent = Math.ceil(cells * u.percentPerCell! - 1e-9);
    if (!Number.isFinite(percent) || !Number.isFinite(u.used))
      return { minutes };
    return {
      minutes,
      percent,
      used: u.used!,
      left: Math.max(0, 100 - u.used! - percent),
      fits: u.used! + percent <= 100,
      own: u.own,
      cap: u.cap,
      reset: u.reset,
    };
  } catch {
    return { minutes };
  }
}
