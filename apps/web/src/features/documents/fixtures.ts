/**
 * The documents of the sample firm of the design, marked as example data. It
 * adds to the canon of the matters; only `import type` so Node can read it.
 */
import type {
  Document,
  Entity,
  Matter,
  Message,
  StoredCitation,
} from "../../contracts";

const at = (day: string, time = "09:00") =>
  new Date(`${day}T${time}:00`).getTime();

const MS = "Mariana Solís",
  DI = "Diego Ibarra",
  FR = "Fernanda Rueda",
  LC = "Luis Carranza";

const names: Record<string, Partial<Matter>> = {
  plaza: { short: "Plaza Reforma" },
  nebula: {
    short: "Altavista vs. Nébula",
    folderName: "Altavista vs. Nébula",
  },
  amparo: { short: "Amparo 412/2026" },
  "lumbre-m": { short: "Servicios Lumbre" },
  "ortega-m": { short: "Laboral Ortega Ruiz" },
  nordhaven: { short: "Nordhaven" },
};

const blank = (n: number) =>
  Array.from({ length: n }, (_, i) => ({
    name: "v" + (i + 1),
    text: "",
    at: at("2026-12-01") + i,
  }));

const eleven =
  "DÉCIMA PRIMERA. Terminación anticipada. El ARRENDATARIO podrá dar por terminado el presente contrato mediante aviso por escrito entregado con sesenta días naturales de anticipación.";
const penalty =
  "el ARRENDATARIO pagará como pena convencional el equivalente a tres meses de renta vigente, sin perjuicio del pago de las rentas vencidas y de las cuotas de mantenimiento pendientes.";
const twelve =
  "DÉCIMA SEGUNDA. Pena convencional. Si la terminación ocurre durante la vigencia forzosa prevista en la cláusula Tercera, " +
  penalty;
const thirteen =
  "DÉCIMA TERCERA. Devolución del inmueble. El ARRENDATARIO entregará el local libre de ocupantes. El depósito en garantía, equivalente a un mes de renta, será devuelto dentro de los treinta días siguientes a la desocupación.";
const rent =
  "La renta mensual será de $185,000.00 más IVA, pagadera dentro de los primeros cinco días de cada mes.";
const late =
  "En caso de mora, la mora en la desocupación causará una pena convencional diaria del doble de la renta.";
const courts =
  "Para todo lo relativo al presente contrato las partes se someten a los tribunales de Guadalajara, Jalisco.";

const c = (clause: string, text: string): { clause: string; text: string } => ({
  clause: "Cláusula " + clause,
  text,
});

const warranty =
  "9.2 No Warranty Claim may be brought unless notice is served on the Seller within eighteen (18) months after the Completion Date, specifying in reasonable detail the matter giving rise to the claim.";
const cap =
  "9.3 The aggregate liability of the Seller in respect of all Warranty Claims shall not exceed thirty per cent (30%) of the Purchase Price.";

const outline = (rows: [string, number][]) =>
  rows.map(([label, page]) => ({ label, page }));

type Extra = Partial<Document>;
const plazaDocs: Record<string, Extra> = {
  contrato: {
    docType: "Contrato",
    stage: "final",
    owner: LC,
    at: at("2027-01-11", "12:00"),
    title: "Contrato de arrendamiento",
    detail: "v1 · 18 páginas",
    pageCount: 18,
    sheets: [
      { page: 2, blocks: [c("Cuarta", rent)] },
      {
        page: 7,
        blocks: [
          c("Décima Primera", eleven),
          c("Décima Segunda", twelve),
          c(
            "Décima Segunda",
            "La pena convencional no excederá la cuantía de la obligación principal, en términos del artículo [número] del Código Civil Federal.",
          ),
          c("Décima Tercera", thirteen),
        ],
      },
      { page: 9, blocks: [c("Décima Quinta", late)] },
      {
        page: 14,
        blocks: [
          c("Vigésima", courts),
          c(
            "Vigésima Primera",
            "Las partes pactan que la pena convencional se rige por las leyes de la Ciudad de México.",
          ),
        ],
      },
    ],
    excerpt: { page: 7, paragraphs: [eleven, twelve, thirteen] },
    outline: outline([
      ["Declaraciones", 1],
      ["1.ª Objeto", 2],
      ["2.ª Destino", 2],
      ["3.ª Vigencia", 2],
      ["4.ª Renta", 3],
      ["10.ª Seguros", 6],
      ["11.ª Terminación", 7],
      ["12.ª Pena convencional", 7],
      ["13.ª Devolución", 7],
      ["15.ª Desocupación", 9],
      ["20.ª Jurisdicción", 14],
    ]),
    facts: [
      { label: "Tipo", value: "Contrato de arrendamiento" },
      { label: "Partes", value: "Reforma 222 y Altavista", proposed: true },
      { label: "Firma", value: "15 mar 2019", proposed: true },
      {
        label: "Vigencia",
        value: "15 mar 2019 a 14 mar 2029",
        proposed: true,
      },
    ],
  },
  addendum: {
    docType: "Adenda",
    stage: "review",
    at: at("2027-01-12", "10:05"),
    title: "Addendum 2026",
    detail: "v4 · de la contraparte · hoy, 10:30",
    origin: "Recibida de Inmobiliaria Reforma 222 · subida por Mariana Solís",
    versions: [
      { name: "v1", text: "", at: at("2026-12-18", "09:00") },
      {
        name: "v2",
        text: "",
        author: DI,
        origin: "Comentarios de la contraparte",
        at: at("2027-01-05", "12:40"),
      },
      {
        name: "v3",
        text: "",
        author: MS,
        origin: "Enviada al cliente",
        at: at("2027-01-08", "17:05"),
      },
    ],
    pending: 11,
    sheets: [
      {
        page: 2,
        blocks: [
          c(
            "Quinta",
            "Cuando el ARRENDATARIO así lo decida por escrito, no será exigible la pena convencional si el aviso se notifica con noventa días de anticipación.",
          ),
          c(
            "Tercera",
            "Para efectos de la pena convencional se entiende por renta vigente la actualizada conforme al INPC.",
          ),
        ],
      },
      {
        page: 3,
        blocks: [
          c(
            "Sexta",
            "Se modifica la Cláusula Décima Segunda: la pena convencional se fija en dos meses de renta vigente.",
          ),
        ],
      },
    ],
    redline: [
      {
        title: "TERCERA. Renta.",
        parts: [
          "El Arrendatario pagará una renta mensual de ",
          { del: "$185,000.00" },
          " ",
          { ins: "$196,100.00" },
          " más el impuesto al valor agregado.",
        ],
      },
      {
        title: "CUARTA. Depósito en garantía.",
        parts: [
          "El Arrendatario entregará como depósito el equivalente a ",
          { del: "un mes" },
          " ",
          { ins: "dos meses" },
          " de renta.",
        ],
      },
      {
        title: "QUINTA. Terminación anticipada.",
        parts: [
          "Mediante aviso por escrito con ",
          { del: "sesenta" },
          " ",
          { ins: "noventa" },
          " días naturales.",
        ],
      },
    ],
  },
  carta: {
    docType: "Carta",
    stage: "draft",
    at: at("2027-01-11", "09:00"),
    title: "Carta de terminación",
    detail: "Fechada el 5 ene 2027",
    sheets: [
      {
        page: 1,
        blocks: [
          { text: "Ciudad de México, 5 de enero de 2027." },
          { text: "Inmobiliaria Reforma 222. Presente." },
          {
            text: "Por medio de la presente, manifestamos que no procede la pena convencional reclamada, pues el aviso se entregó en tiempo.",
          },
        ],
      },
      {
        page: 2,
        blocks: [
          { text: "Quedamos a sus órdenes." },
          { text: "Sin más por el momento." },
          { text: "Atentamente." },
          { text: "Grupo Altavista." },
          {
            text: "Sin reconocer adeudo, la pena convencional que en su caso correspondiera sería de tres meses, calculados sobre la renta.",
          },
        ],
      },
    ],
  },
  acta: {
    docType: "Acta",
    stage: "final",
    title: "Acta de entrega 2019",
    detail: "Escaneo sin texto",
    text: "",
  },
  poliza: {
    docType: "Garantía",
    stage: "shared",
    title: "Póliza de fianza",
    detail: "Vigente hasta 14 mar 2027",
  },
  dictamen: {
    docType: "Dictamen",
    stage: "final",
    title: "Dictamen de uso de suelo",
  },
};

type Row = [
  id: string,
  name: string,
  matter: string,
  docType: string,
  version: number,
  stage: NonNullable<Document["stage"]>,
  day: string,
  owner: string,
  extra?: Extra,
];
const others: Row[] = [
  [
    "demanda",
    "Demanda ordinaria mercantil.docx",
    "nebula",
    "Demanda",
    3,
    "final",
    "2027-01-08",
    DI,
  ],
  [
    "indice",
    "Índice de pruebas documentales.docx",
    "nebula",
    "Índice de pruebas",
    2,
    "draft",
    "2027-01-07",
    DI,
  ],
  [
    "servicios",
    "Contrato de prestación de servicios.docx",
    "lumbre-m",
    "Contrato",
    3,
    "shared",
    "2027-01-05",
    FR,
    { title: "Contrato de servicios" },
  ],
  [
    "spa",
    "Share Purchase Agreement.docx",
    "lumbre-m",
    "Contrato",
    2,
    "shared",
    "2027-01-05",
    FR,
    {
      language: "en",
      pageCount: 41,
      sheets: [
        {
          page: 24,
          blocks: [
            { text: "9. LIMITATIONS ON CLAIMS" },
            {
              clause: "Clause 9.1",
              text: "9.1 The Seller shall not be liable for a Warranty Claim unless the Purchaser has given written notice of it in accordance with this Clause 9.",
            },
            { clause: "Clause 9.2", text: warranty },
            { clause: "Clause 9.3", text: cap },
            {
              clause: "Clause 9.4",
              text: "9.4 Nothing in this Clause 9 applies to any claim arising from fraud or wilful concealment by the Seller.",
            },
          ],
        },
      ],
      outline: outline([
        ["1. Definitions", 2],
        ["2. Sale and Purchase", 8],
        ["3. Price", 10],
        ["5. Completion", 14],
        ["7. Warranties", 18],
        ["9. Limitations", 24],
        ["11. Restrictive Covenants", 29],
        ["14. Governing Law", 35],
      ]),
    },
  ],
  [
    "supply",
    "Supply Agreement.pdf",
    "nordhaven",
    "Contrato",
    1,
    "final",
    "2027-01-04",
    DI,
    { language: "en" },
  ],
  [
    "amparo-demanda",
    "Demanda de amparo.docx",
    "amparo",
    "Demanda",
    5,
    "final",
    "2026-12-22",
    DI,
  ],
  [
    "suspension",
    "Suspensión provisional.pdf",
    "amparo",
    "Resolución",
    1,
    "final",
    "2026-12-21",
    DI,
  ],
  [
    "convenio",
    "Convenio de terminación laboral.docx",
    "ortega-m",
    "Convenio",
    2,
    "review",
    "2026-12-18",
    FR,
  ],
  [
    "contestacion",
    "Contestación Comercial Nébula.pdf",
    "nebula",
    "Contestación",
    1,
    "final",
    "2026-12-16",
    DI,
    { title: "Contestación de demanda" },
  ],
  [
    "nomina",
    "Recibos de nómina 2026.pdf",
    "ortega-m",
    "Comprobante",
    1,
    "final",
    "2026-12-11",
    FR,
  ],
];

type Gone = [
  id: string,
  name: string,
  matter: string,
  by: string,
  day: string,
  versions: number,
];
const trash: Gone[] = [
  ["t-carta", "Carta de terminación (copia).pdf", "plaza", LC, "2027-01-12", 1],
  [
    "t-addendum",
    "Addendum 2026 borrador interno.docx",
    "plaza",
    FR,
    "2027-01-08",
    1,
  ],
  ["t-acuse", "Acuse duplicado 1184-2026.pdf", "nebula", DI, "2026-12-28", 1],
  ["t-poder", "Poder notarial vencido.pdf", "ortega-m", MS, "2026-12-19", 2],
];

const passed = { result: "passed" } as const;
const failed = { result: "failed" } as const;
const checked = {
  origin: passed,
  verbatim: passed,
  support: passed,
  currency: passed,
  at: 1,
};
type Cite = {
  id: string;
  doc: string;
  version: number;
  page: number;
  clause: string;
  quote: string;
  excerpt?: string;
} & Partial<StoredCitation>;

const citation = (
  number: number,
  { id, doc, version, page, clause, ...rest }: Cite,
): StoredCitation => ({
  id,
  number,
  at: 0,
  source: { type: "document", docId: doc, version, page, clause },
  language: "es",
  location: "located",
  checks: checked,
  human: { state: "unverified" },
  ...rest,
});

const by = (state: "verified" | "needs_review" | "problem") => ({
  state,
  by: "self",
  at: at("2027-01-11", "17:45"),
});

const lease = (): StoredCitation[] => {
  const of = { doc: "contrato", version: 1 };
  return [
    citation(1, {
      ...of,
      id: "cite-renta",
      page: 2,
      clause: "Cláusula Cuarta",
      quote: rent,
      excerpt: "La renta mensual será de $185,000.00 más IVA…",
      human: by("verified"),
    }),
    citation(2, {
      ...of,
      id: "cite-pena",
      page: 7,
      clause: "Cláusula Décima Segunda",
      quote: penalty,
      excerpt: "…pena convencional el equivalente a tres meses…",
    }),
    citation(3, {
      ...of,
      id: "cite-deposito",
      page: 7,
      clause: "Cláusula Décima Tercera",
      quote:
        "El depósito en garantía será devuelto dentro de los quince días naturales siguientes a la entrega del inmueble.",
      excerpt: "…devuelto dentro de los quince días naturales…",
      location: "not_located",
      checks: { ...checked, verbatim: failed, support: { result: "partial" } },
      human: by("needs_review"),
    }),
    citation(4, {
      ...of,
      id: "cite-mora",
      page: 9,
      clause: "Cláusula Décima Quinta",
      quote: late,
      excerpt: "…pena diaria equivalente al doble de la renta.",
      human: by("verified"),
    }),
    citation(5, {
      ...of,
      id: "cite-fuero",
      page: 14,
      clause: "Cláusula Vigésima",
      quote: courts,
      excerpt: "…tribunales de Guadalajara, Jalisco.",
      human: by("problem"),
    }),
  ];
};

const shares = (): StoredCitation[] => {
  const of = { doc: "spa", version: 2, page: 24, language: "en" };
  const words = {
    ...checked,
    verbatim: {
      ...passed,
    },
  };
  return [
    citation(1, {
      ...of,
      id: "cite-warranty",
      clause: "Clause 9.2",
      quote: warranty,
      checks: words,
      claim:
        "El comprador tiene 18 meses desde el cierre para notificar reclamaciones por las declaraciones y garantías.",
      translation: {
        language: "es",
        text: "9.2 No podrá presentarse ninguna reclamación por garantías salvo que se notifique al Vendedor dentro de los dieciocho (18) meses siguientes a la Fecha de Cierre, con detalle razonable del hecho que la origina.",
      },
    }),
    citation(2, {
      ...of,
      id: "cite-cap",
      clause: "Clause 9.3",
      quote: cap,
    }),
  ];
};

const message = (q: string, citations: StoredCitation[]): Message => ({
  q,
  a: "",
  citations,
});

/** The canon of the matters with its documents, trash and cited answers. */
export function library(base: Entity[]): Entity[] {
  const items = base.map((item): Entity => {
    if (item.kind === "case") return { ...item, ...names[item.id] };
    if (item.kind === "doc") return { ...item, ...plazaDocs[item.id] };
    if (item.id === "w-1" && item.kind === "chat")
      return {
        ...item,
        messages: [
          message(
            "¿Procede la pena convencional por terminación anticipada?",
            lease(),
          ),
        ],
      };
    return item;
  });
  for (const [
    id,
    name,
    matter,
    docType,
    version,
    stage,
    day,
    owner,
    extra,
  ] of others)
    items.push({
      id,
      kind: "doc",
      name,
      matter,
      docType,
      stage,
      owner,
      versions: blank(version - 1),
      text: "",
      at: at(day),
      ...extra,
    });
  for (const [id, name, matter, who, day, versions] of trash)
    items.push({
      id,
      kind: "doc",
      name,
      matter,
      trash: true,
      deleted: { by: who, at: at(day, "10:00") },
      versions: blank(versions - 1),
      text: "",
      at: at("2026-12-01"),
    });
  items.push({
    id: "w-spa",
    kind: "chat",
    name: "Plazo para reclamar por garantías",
    matter: "lumbre-m",
    owner: MS,
    messages: [message("¿Hasta cuándo se puede reclamar?", shares())],
    at: at("2026-12-20"),
  });
  return items;
}

/** What a guest of one matter may read, from frame `uCOiC`. */
export function guestDocuments(): Document[] {
  const rows: [string, string, number, string, string][] = [
    ["supply", "Supply Agreement.pdf", 1, "Contrato", "2027-01-04"],
    ["request", "Request for Arbitration.pdf", 1, "Solicitud", "2026-02-03"],
    ["terms", "Terms of Reference.pdf", 1, "Acta de misión", "2026-05-14"],
    ["order", "Procedural Order No. 2.pdf", 1, "Orden procesal", "2026-06-02"],
    [
      "chronology",
      "Cronología de entregas.docx",
      3,
      "Cronología",
      "2027-01-10",
    ],
  ];
  return rows.map(([id, name, version, docType, day], i) => ({
    id,
    kind: "doc",
    name,
    matter: "nordhaven",
    docType,
    stage: "final",
    versions: blank(version - 1),
    text: "",
    // The frame lists them by when they joined the arbitration.
    at: at(day, "0" + (9 - i) + ":00"),
  }));
}
