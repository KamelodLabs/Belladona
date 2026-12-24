/**
 * The sample reviews of the design, marked as example data. Tests and visual
 * checks load them; only `import type` so Node can read this file directly.
 */
import type {
  AnswerType,
  CellChange,
  Document,
  Entity,
  HumanState,
  Review,
  ReviewCell,
  ReviewColumn,
  StoredCitation,
  TableReview,
  Verdict,
} from "../../contracts";

const at = (day: string, time = "09:00") =>
  new Date(`${day}T${time}:00`).getTime();
const MS = "Mariana Solís",
  FR = "Fernanda Rueda";

type Col = [
  id: string,
  name: string,
  type: AnswerType,
  width: number,
  compare: string,
  instruction: string,
];
const lease: Col[] = [
  [
    "arrendador",
    "Arrendador",
    "text",
    162,
    "",
    "Razón social de quien da en arrendamiento",
  ],
  [
    "vigencia",
    "Vigencia hasta",
    "date",
    122,
    "",
    "Fecha final del plazo forzoso, sin prórrogas",
  ],
  [
    "renta",
    "Renta mensual",
    "amount",
    124,
    "",
    "Renta mensual vigente, sin IVA",
  ],
  [
    "incremento",
    "Incremento anual",
    "text",
    142,
    "Tope 8 %",
    "¿Cómo se actualiza la renta cada año y con qué tope?",
  ],
  [
    "pena",
    "Pena por term. anticipada",
    "text",
    210,
    "Máx. 2 meses",
    "Indica la pena por terminación anticipada del arrendatario en meses de renta. Si hay un mes a partir del cual no aplica, dilo. Incluye la pérdida del depósito en garantía si se prevé.",
  ],
  [
    "preaviso",
    "Preaviso del arrendador",
    "number",
    104,
    "Mín. 90 días",
    "¿Con cuántos días de anticipación debe avisar el arrendador para terminar o no renovar el contrato? Si el plazo se expresa en meses, conviértelo a días.",
  ],
  [
    "cesion",
    "Cesión",
    "yes_no",
    100,
    "",
    "Si el arrendatario puede ceder o subarrendar",
  ],
  [
    "cumple",
    "Cumple playbook",
    "verdict",
    144,
    "Arrendatario",
    "Cumple, Desviación o Inaceptable según el playbook",
  ],
];
const labor: Col[] = [
  ["tipo", "Tipo de contrato", "text", 162, "", "Tipo de contrato"],
  ["inicio", "Fecha de inicio", "date", 122, "", "Fecha de inicio"],
  ["salario", "Salario mensual", "amount", 124, "", "Salario mensual"],
  ["jornada", "Jornada", "text", 142, "Máx. legal", "Jornada pactada"],
  [
    "causal",
    "Causal de terminación prevista",
    "text",
    210,
    "Justas causas de ley",
    "Causal de terminación",
  ],
  [
    "prueba",
    "Periodo de prueba",
    "number",
    104,
    "Máx. 2 meses",
    "Periodo de prueba",
  ],
  [
    "nocompete",
    "No competencia",
    "text",
    100,
    "No pactada",
    "Cláusula de no competencia",
  ],
  [
    "cumple",
    "Cumple playbook",
    "verdict",
    144,
    "Comprador",
    "Cumple, Desviación o Inaceptable según el playbook",
  ],
];

export const columns = (cols: Col[]): ReviewColumn[] =>
  cols.map(([id, name, type, width, compare, instruction]) => ({
    id,
    name,
    type,
    width,
    instruction,
    revision: 1,
    ...(compare && { compare }),
  }));

const verdicts: Record<string, [Verdict, string]> = {
  C: ["complies", "Cumple"],
  D: ["deviation", "Desviación"],
  I: ["unacceptable", "Inaceptable"],
  F: ["missing_data", "Falta dato"],
};
const states: Record<string, HumanState["state"]> = {
  v: "verified",
  u: "unverified",
  r: "needs_review",
  p: "problem",
};

/** A row: name, group and one `answer:state` per column; `-` is not found. */
type Row = [name: string, group: string, cells: string[]];

const rows = (group: string, list: [string, ...string[]][]): Row[] =>
  list.map(([name, ...cells]) => [name, group, cells]);

const leases: Row[] = [
  ...rows("Reforma y Polanco", [
    [
      "Arrendamiento Local 12 Plaza Reforma",
      "Inmobiliaria Reforma 222:v",
      "31 mar 2028:v",
      "$186,500.00:v",
      "INPC anual, con tope de 7 %:v",
      "2 meses de renta vigente, sin perjuicio de rentas vencidas:v",
      "90 días:v",
      "No:v",
      "C:v",
    ],
    [
      "Arrendamiento Local 14 Plaza Reforma",
      "Inmobiliaria Reforma 222:v",
      "31 mar 2028:v",
      "$142,800.00:v",
      "INPC anual, con tope de 7 %:v",
      "2 meses de renta vigente, sin perjuicio de rentas vencidas:v",
      "90 días:v",
      "No:v",
      "C:v",
    ],
    [
      "Arrendamiento Oficina 801 Torre Reforma",
      "Fibra Capital Reforma, F/1596:v",
      "30 jun 2027:v",
      "$98,400.00:v",
      "INPC + 2 puntos:v",
      "2 meses de renta; sin pena a partir del mes 36:v",
      "90 días:v",
      "Sí:v",
      "C:v",
    ],
    [
      "Arrendamiento Local 3 Galería Polanco",
      "Grupo Inmobiliario Horacio, S.A.:u",
      "15 ago 2029:u",
      "$214,000.00:u",
      "Fijo 6 % anual:u",
      "Rentas restantes del plazo forzoso, hasta 12 meses, más la pérdida del depósito en garantía.:p",
      "120 días:r",
      "No:u",
      "I:u",
    ],
  ]),
  ...rows("Vallejo y Azcapotzalco", [
    [
      "Arrendamiento Bodega Vallejo",
      "Naves Industriales del Norte, S.A.:u",
      "31 dic 2027:u",
      "$96,750.00:u",
      "INPC + 3 % anual:v",
      "Sin pena con aviso de 90 días después del mes 24:r",
      "90 días:u",
      "Sí:u",
      "D:u",
    ],
    [
      "Arrendamiento Nave 4 Parque Vallejo",
      "Parques Vallejo, S. de R.L.:u",
      "28 feb 2029:u",
      "$312,000.00:u",
      "INPC anual:u",
      "4 meses de renta vigente:u",
      "120 días:u",
      "No:u",
      "D:u",
    ],
    [
      "Arrendamiento Bodega Azcapotzalco",
      "Héctor Manuel Ríos Camacho:u",
      "30 sep 2027:u",
      "$74,200.00:r",
      "-:u",
      "Pérdida del depósito en garantía (2 meses):u",
      "60 días:u",
      "Sí:u",
      "D:u",
    ],
    [
      "Arrendamiento Patio de Maniobras Vallejo",
      "Naves Industriales del Norte, S.A.:u",
      "31 dic 2027:u",
      "$48,900.00:u",
      "INPC anual:u",
      "-:u",
      "90 días:u",
      "No:u",
      "C:u",
    ],
  ]),
  ...rows("Estado de México", [
    [
      "Arrendamiento Bodega Tlalnepantla",
      "Desarrollos Tlalne, S.A. de C.V.:u",
      "31 ene 2030:u",
      "$128,600.00:u",
      "Fijo 5.5 % anual:u",
      "6 meses de renta, pagaderos al entregar el local:p",
      "180 días:u",
      "No:r",
      "I:u",
    ],
    [
      "Arrendamiento Local 7 Plaza Satélite",
      "Operadora Satélite Centro, S.A.:u",
      "14 may 2027:u",
      "$67,300.00:u",
      "INPC anual:u",
      "2 meses de renta vigente:u",
      "-:u",
      "No:u",
      "F:u",
    ],
    [
      "Arrendamiento CEDIS Cuautitlán",
      "Logística Patrimonial MX:u",
      "31 oct 2031:u",
      "$486,000.00:u",
      "INPC + 1.5 puntos:u",
      "Sin pena después del mes 60 con aviso de 180 días:r",
      "180 días:u",
      "Sí:u",
      "C:u",
    ],
  ]),
  ...rows("Sur de la ciudad", [
    [
      "Arrendamiento Oficina Insurgentes Sur 1458",
      "Inmuebles Insurgentes 1458:u",
      "30 nov 2027:u",
      "$83,500.00:u",
      "-:u",
      "1 mes de renta vigente:u",
      "90 días:u",
      "Sí:u",
      "C:u",
    ],
    [
      "Arrendamiento Local 22 Perisur",
      "Centro Comercial del Pedregal, S.A.:u",
      "31 jul 2028:u",
      "$176,900.00:u",
      "INPC anual, mínimo 5 %:r",
      "-:u",
      "90 días:u",
      "No:u",
      "D:u",
    ],
    [
      "Arrendamiento Oficinas Coyoacán",
      "María Elena Fuentes Arriaga:u",
      "31 ene 2027:r",
      "$41,800.00:u",
      "Por convenio entre las partes:p",
      "1 mes de renta; sin pena con aviso de 60 días:u",
      "-:u",
      "Sí:u",
      "D:u",
    ],
  ]),
];

const clause = (n: string) => `Contrato laboral ${n}`;
const jc = "Justas causas de ley:";
const job = (
  name: string,
  s: string,
  cells: [string, string, string, string, string, string, string, string],
): [string, ...string[]] => [
  name,
  ...cells.map((c) => (c.includes("|") ? c.replace("|", ":") : c + ":" + s)),
];
const jobs: Row[] = [
  ...rows("Bogotá", [
    job(clause("Gerente de Planta"), "v", [
      "Indefinido",
      "3 feb 2021",
      "$14.800.000",
      "Máxima legal",
      "Justas causas de ley",
      "2 meses",
      "No",
      "C",
    ]),
    job(clause("Jefe de Calidad"), "v", [
      "Indefinido",
      "16 ago 2022",
      "$9.350.000",
      "Máxima legal",
      "Justas causas de ley",
      "2 meses",
      "No",
      "C",
    ]),
    job(clause("Analista Contable"), "u", [
      "Término fijo, 1 año",
      "1 mar 2026",
      "$4.200.000",
      "Máxima legal",
      "Justas causas de ley",
      "2 meses",
      "No",
      "C",
    ]),
    job("Employment Agreement Country Manager", "u", [
      "Indefinido",
      "10 ene 2025",
      "$32.500.000",
      "Sin horario (dirección)",
      "Without cause, con aviso de 30 días|p",
      "6 meses|r",
      "Sí, 12 meses|r",
      "I",
    ]),
  ]),
  ...rows("Medellín", [
    job(clause("Supervisor de Turno"), "u", [
      "Obra o labor",
      "5 oct 2025",
      "$3.900.000",
      "Máxima legal",
      jc.slice(0, -1),
      "1 mes",
      "No",
      "C",
    ]),
    job(clause("Operario Hilatura 07"), "u", [
      "Término fijo, 1 año",
      "12 abr 2026",
      "$1.950.000",
      "Máxima legal",
      "Justas causas de ley",
      "2 meses",
      "-",
      "C",
    ]),
    job(clause("Jefe de Mantenimiento"), "u", [
      "Indefinido",
      "20 jun 2019",
      "$8.700.000",
      "Máxima legal",
      "Justas causas de ley",
      "2 meses",
      "No",
      "C",
    ]),
    job(clause("Director Comercial"), "u", [
      "Indefinido",
      "8 sep 2023",
      "$18.600.000",
      "Sin horario (dirección)",
      "Justas causas de ley",
      "2 meses",
      "Sí, 6 meses",
      "D",
    ]),
  ]),
  ...rows("Cali", [
    job(clause("Auxiliar de Bodega"), "u", [
      "Obra o labor",
      "15 nov 2026",
      "$1.750.000",
      "Máxima legal",
      "-",
      "1 mes",
      "No",
      "F",
    ]),
    job(clause("Coordinadora de Talento"), "u", [
      "Indefinido",
      "2 may 2022",
      "$7.400.000",
      "Máxima legal",
      "Justas causas de ley",
      "2 meses",
      "No",
      "C",
    ]),
    job(clause("Desarrollador ERP"), "u", [
      "Término fijo, 1 año",
      "1 jul 2026",
      "$10.200.000",
      "Máxima legal",
      "Justas causas de ley",
      "4 meses|r",
      "No",
      "D",
    ]),
    job(clause("Asesora de Ventas"), "u", [
      "Indefinido",
      "19 ene 2024",
      "$2.600.000",
      "Máxima legal",
      "Justas causas de ley",
      "2 meses",
      "-",
      "F",
    ]),
  ]),
];

const vallejo = [
  "CUARTA.- RENTA. El ARRENDATARIO pagará una renta mensual de $96,750.00 más el impuesto al valor agregado.",
  "En cada aniversario del presente contrato, la renta se incrementará conforme a la variación anual del Índice Nacional de Precios al Consumidor, más tres puntos porcentuales.",
  "El primer incremento se aplicará a partir del 1 de enero de 2025.",
];

function build(
  prefix: string,
  cols: Col[],
  list: Row[],
  stamp: { at: number; by: string },
) {
  const docs: Document[] = [];
  const cells: ReviewCell[] = [];
  const citations: StoredCitation[] = [];
  const groups: Record<string, string> = {};
  list.forEach(([name, group, answers], i) => {
    const docId = prefix + (i + 1);
    const special = name === "Arrendamiento Bodega Vallejo";
    const paragraphs: string[] = [];
    groups[docId] = group;
    answers.forEach((entry, j) => {
      const [columnId, columnName, type] = cols[j]!;
      const colon = entry.lastIndexOf(":");
      const value = entry.slice(0, colon);
      const state = states[entry.slice(colon + 1)]!;
      const human: HumanState =
        state === "unverified"
          ? { state }
          : { state, by: stamp.by, at: stamp.at };
      const base = { docId, columnId, revision: 1, human, history: [] };
      if (value === "-") {
        cells.push({
          ...base,
          run: {
            state: "not_found",
            terms: ["pena", "penalidad", "terminación anticipada"],
            pagesRead: 16,
            pagesTotal: 16,
          },
        });
        return;
      }
      const text = type === "verdict" ? verdicts[value]![1] : value;
      const quote =
        special && columnId === "incremento"
          ? vallejo[1]!
          : `${columnName}: ${text}`;
      paragraphs.push(
        special && columnId === "incremento" ? vallejo.join("\n\n") : quote,
      );
      const ids = (type === "verdict" ? [1, 2] : [1]).map((n) => {
        const id = `${docId}-${columnId}-${n}`;
        citations.push({
          id,
          number: n,
          source: {
            type: "document",
            docId,
            version: stamp.at,
            ...(special && { page: 5, clause: "Cláusula Cuarta, Renta" }),
          },
          quote,
          language: "es",
          location: "located",
          checks: {
            origin: { result: "passed" },
            verbatim: {
              result: "passed",
              ...(special && { note: "con la pág. 5" }),
            },
            support:
              special && columnId === "incremento"
                ? {
                    result: "partial",
                    note: "sostiene los 3 puntos; «sin tope» se infiere",
                  }
                : { result: "passed" },
            currency: { result: "not_checked" },
            at: stamp.at,
          },
          human: { state: "unverified" },
          at: 0,
        });
        return id;
      });
      cells.push({
        ...base,
        run: {
          state: "answered",
          text,
          answer:
            type === "verdict"
              ? { type, value: verdicts[value]![0] }
              : type === "yes_no"
                ? { type, value: text.startsWith("Sí") }
                : type === "amount" || type === "number"
                  ? { type, value: Number(text.replace(/[^0-9]/g, "")) }
                  : { type: "text", value: text },
          citationIds: ids,
        },
      });
    });
    docs.push({
      id: docId,
      kind: "doc",
      name: name + ".pdf",
      matter: prefix === "lease-" ? "portafolio" : "andina",
      text: paragraphs.join("\n\n"),
      size: 16,
      owner: MS,
      at: stamp.at,
    });
  });
  return { docs, cells, citations, groups };
}

/** The files of the portfolio that are not lease contracts (`yUzkG`). */
export const portfolioDocs = (): Document[] =>
  [
    "Convenio modificatorio Local 22 Perisur",
    "Plano anexo Nave 4 Parque Vallejo",
    "Póliza de seguro Bodega Vallejo",
    "Acta de entrega Local 14 Plaza Reforma",
    "Carta de intención Torre Reforma",
    "Constancia de uso de suelo Azcapotzalco",
    "Poder notarial del arrendador",
    "Reglamento interno Plaza Satélite",
  ].map((name, i) => ({
    id: "portfolio-" + (i + 1),
    kind: "doc",
    name: name + ".pdf",
    matter: "portafolio",
    // Only the amendment has a text layer; the rest are scans.
    text: i ? "" : "Documento de ejemplo del portafolio.",
    owner: MS,
    at: at("2027-01-11", "09:00"),
  }));

/** The finished lease review of `EH5fR`. */
export function leaseReview() {
  const stamp = { at: at("2027-01-12", "09:12"), by: MS };
  const { docs, cells, citations, groups } = build(
    "lease-",
    lease,
    leases,
    stamp,
  );
  const edited = cells.find(
    (c) => c.docId === "lease-5" && c.columnId === "incremento",
  )!;
  if (edited.run.state === "answered") {
    edited.run.answer = {
      type: "text",
      value: "INPC + 3 % anual, sin tope máximo",
    };
    edited.run.why =
      "La cláusula cuarta suma 3 puntos al INPC en cada aniversario y no fija un máximo. El playbook pide un tope de 8 %.";
  }
  edited.edited = { by: FR, at: at("2027-01-12", "09:40") };
  edited.human = { state: "verified", by: MS, at: at("2027-01-12", "10:02") };
  const history: CellChange[] = [
    {
      change: "answered",
      by: "agent",
      at: stamp.at,
      detail: "Primera respuesta, 1 cita",
    },
    {
      change: "edited",
      by: FR,
      at: at("2027-01-12", "09:40"),
      detail: "Antes: «INPC + 3 %» · agregó «sin tope máximo»",
    },
    {
      change: "verified",
      by: MS,
      at: at("2027-01-12", "10:02"),
      detail: "Contra la cláusula Cuarta",
    },
  ];
  edited.history = history;
  const table: TableReview = {
    documentIds: docs.map((d) => d.id),
    columns: columns(lease),
    cells,
    citations,
    groups,
    groupBy: "zona",
    playbook: {
      id: "pb-lease",
      version: 3,
      name: "Arrendamiento comercial",
      party: "arrendatario",
    },
    state: "finished",
    startedAt: at("2027-01-12", "09:10"),
    finishedAt: at("2027-01-12", "09:14"),
    by: MS,
  };
  const review: Review = {
    id: "leases",
    kind: "review",
    name: "Contratos de arrendamiento del portafolio",
    matter: "portafolio",
    owner: MS,
    at: table.finishedAt!,
    table,
  };
  return { review, docs };
}

/** The same grid for another practice area and country (`UU07z`). */
export function laborReview() {
  const stamp = { at: at("2027-01-12", "09:58"), by: FR };
  const { docs, cells, citations, groups } = build("job-", labor, jobs, stamp);
  docs[3]!.tags = ["Inglés y español"];
  const table: TableReview = {
    documentIds: docs.map((d) => d.id),
    columns: columns(labor),
    cells,
    citations,
    groups,
    groupBy: "ciudad",
    playbook: {
      id: "pb-labor",
      version: 1,
      name: "Laboral, debida diligencia",
      party: "comprador",
    },
    law: "Colombia",
    currency: "COP",
    note: "textos ilustrativos",
    state: "finished",
    startedAt: at("2027-01-12", "09:50"),
    finishedAt: stamp.at,
    by: FR,
  };
  const review: Review = {
    id: "jobs",
    kind: "review",
    name: "Contratos laborales del personal clave y operativo",
    matter: "andina",
    owner: FR,
    at: stamp.at,
    table,
  };
  return { review, docs };
}

/** `YAEoF`: rows 1 to 4 and part of row 5 are answered. */
export function running(review: Review): Review {
  const t = review.table!;
  const order = t.columns.map((c) => c.id);
  const answered = (c: ReviewCell) => {
    const row = t.documentIds.indexOf(c.docId);
    return row < 4 || (row === 4 && order.indexOf(c.columnId) < 6);
  };
  return {
    ...review,
    table: {
      ...t,
      state: "running",
      finishedAt: undefined,
      cells: t.cells.map((c) =>
        answered(c)
          ? {
              ...c,
              human:
                t.documentIds.indexOf(c.docId) < 2
                  ? c.human
                  : { state: "unverified" },
              edited: undefined,
              history: [],
            }
          : {
              ...c,
              run: { state: "running" },
              human: { state: "unverified" },
              edited: undefined,
              history: [],
            },
      ),
    },
  };
}

/** `kTyYk`: the reading of one column stopped at row 9. */
export function failedColumn(review: Review): Review {
  const t = review.table!;
  return {
    ...review,
    table: {
      ...t,
      cells: t.cells.map((c) =>
        c.columnId === "incremento" && t.documentIds.indexOf(c.docId) >= 8
          ? {
              ...c,
              run: { state: "failed", reason: "se interrumpió la lectura" },
              human: { state: "unverified" },
            }
          : c,
      ),
    },
  };
}

/** `PBPDP`: what the agent answered about the lease table. */
export const leaseAnswer = {
  question: "¿Cuáles contratos permiten terminar sin pena antes de 2028?",
  trace: "Consultó 3 columnas de 14 filas · 6 s",
  intro:
    "Tres contratos lo permiten según las celdas de «Pena por terminación anticipada» y «Vigencia hasta»:",
  points: [
    [
      "Oficina 801 Torre Reforma",
      "Sin pena a partir del mes 36, ya cumplido. Vence el 30 jun 2027.",
      "3",
    ],
    [
      "Bodega Vallejo",
      "Sin pena con 90 días de aviso después del mes 24. Vence el 31 dic 2027.",
      "5",
    ],
    [
      "Oficinas Coyoacán",
      "Sin pena si hay aviso de 60 días. Vence el 31 ene 2027: el aviso ya no alcanza antes del vencimiento.",
      "14",
    ],
  ].map(([title, text, row]) => ({
    title: title!,
    text: text!,
    link: "Pena y Vigencia · fila " + row,
    cells: ["vigencia", "pena"].map((columnId) => ({
      docId: "lease-" + row,
      columnId,
    })),
  })),
  hidden: ["arrendador", "renta", "incremento"],
  caveats: [
    "Las 6 celdas citadas: solo 2 están verificadas.",
    "CEDIS Cuautitlán queda fuera: no hay pena solo después del mes 60.",
    "Patio de Maniobras y Local 22 Perisur: pena «No encontrado»; no se puede concluir.",
  ],
};

export const asEntities = (...list: ReturnType<typeof leaseReview>[]) =>
  list.flatMap(({ review, docs }): Entity[] => [review, ...docs]);
