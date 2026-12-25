/**
 * The documents of the sample firm of the design, marked as example data. It
 * adds to the canon of the matters; only `import type` so Node can read it.
 */
import type {
  RichText,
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
/** The convenio as the frames of the editor and the comparison write it. */
function convenio(countered: boolean): { text: string; json: RichText } {
  // What the counterparty changed stays marked: ⟨ours|theirs|topic⟩.
  const pick = (ours: string, theirs: string, topic: string) =>
    countered ? `⟨${ours}|${theirs}|${topic}⟩` : ours;
  const change = (type: string, text: string, topic: string): RichText => ({
    type: "text",
    text,
    marks: [
      {
        type,
        attrs: {
          author: "Contraparte",
          origin: "counterparty",
          at: at("2027-01-12", "10:05"),
          topic,
        },
      },
    ],
  });
  const runs = (line: string, bold: boolean): RichText[] =>
    line
      .split(/(⟨[^⟩]*⟩)/)
      .filter(Boolean)
      .flatMap((part) => {
        if (!part.startsWith("⟨"))
          return [
            {
              type: "text",
              text: part,
              ...(bold && { marks: [{ type: "bold" }] }),
            },
          ];
        const [ours, theirs, topic] = part.slice(1, -1).split("|");
        return [
          ...(ours ? [change("deletion", ours, topic!)] : []),
          ...(theirs ? [change("insertion", theirs, topic!)] : []),
        ];
      });
  const accepted = (line: string) =>
    line.replace(/⟨[^|]*\|([^|]*)\|[^⟩]*⟩/g, "$1");
  const notices =
    "Las notificaciones se harán en el domicilio señalado en las declaraciones.";
  const lines: [string, ("h1" | "h2" | "b" | "sub" | "")?][] = [
    ["PRIMER CONVENIO MODIFICATORIO", "h1"],
    [
      "Addendum 2026 al contrato de arrendamiento comercial de Plaza Reforma",
      "sub",
    ],
    [
      "Que celebran, por una parte, Inmobiliaria Reforma 222, en lo sucesivo «el Arrendador», y por la otra Grupo Altavista, S.A. de C.V., en lo sucesivo «el Arrendatario», al tenor de las siguientes declaraciones y cláusulas.",
    ],
    ["DECLARACIONES", "h2"],
    [
      "I. Declara el Arrendador que es legítimo propietario del local identificado como L-204 de Plaza Reforma, ubicado en Paseo de la Reforma 222, colonia Juárez, Ciudad de México.",
    ],
    [
      "II. Declaran ambas partes que el 15 de marzo de 2019 celebraron un contrato de arrendamiento sobre dicho local, cuya vigencia vence el 14 de marzo de 2029.",
    ],
    ["CLÁUSULAS", "h2"],
    ["PRIMERA. Objeto.", "b"],
    [
      "Las partes convienen en modificar las cláusulas 4.ª, 11.ª, 12.ª y 14.ª del contrato original. Todo lo no modificado por este convenio permanece en sus términos.",
    ],
    ["SEGUNDA. Vigencia.", "b"],
    [
      "La vigencia del arrendamiento no se modifica: concluye el 14 de marzo de 2029, con plazo forzoso hasta el 31 de diciembre de 2027.",
    ],
    ["\f"],
    ["TERCERA. Renta.", "b"],
    [
      `El Arrendatario pagará una renta mensual de ${pick("$185,000.00", "$196,100.00", "Renta")} más el impuesto al valor agregado, dentro de los primeros cinco días de cada mes.` +
        pick(
          "",
          " La renta se actualizará cada doce meses conforme al Índice Nacional de Precios al Consumidor.",
          "Actualización",
        ),
    ],
    ["CUARTA. Depósito en garantía y fianza.", "b"],
    [
      `El Arrendatario entregará como depósito en garantía el equivalente a ${pick("un mes", "dos meses", "Depósito")} de renta.` +
        pick(
          "",
          " La póliza de fianza deberá renovarse para cubrir las obligaciones hasta el 14 de junio de 2029.",
          "Fianza",
        ),
    ],
    ["QUINTA. Terminación anticipada.", "b"],
    [
      `El Arrendatario podrá dar por terminado el contrato mediante aviso por escrito entregado con ${pick("sesenta", "noventa", "Preaviso")} días naturales de anticipación.`,
    ],
    ["SEXTA. Pena convencional.", "b"],
    [
      `En caso de terminación sin el aviso previsto, el Arrendatario pagará ${pick("sin necesidad de declaración judicial ", "", "Pena")}una pena equivalente a ${pick("tres", "dos", "Pena")} meses de renta vigente.` +
        pick(" " + notices, "", "Notificaciones"),
    ],
    ["SÉPTIMA. Jurisdicción.", "b"],
    [
      "Las partes se someten a los tribunales competentes de la Ciudad de México y renuncian a cualquier otro fuero." +
        pick("", " " + notices, "Notificaciones"),
    ],
    ["\f"],
    ["FIRMAS", "h2"],
    [
      "El Arrendador · El Arrendatario" +
        pick("", " · Dos testigos", "Testigos"),
    ],
  ];
  return {
    text: lines.map(([line]) => accepted(line)).join("\n"),
    json: {
      type: "doc",
      content: lines.map(([line, as], i): RichText => {
        // What the counterparty only reformatted.
        const restyled = countered && [7, 9, 12, 20, 23].includes(i);
        const content = runs(line, as === "b" && (countered || i !== 7));
        if (line === "\f") return { type: "pageBreak" };
        if (as === "h1" || as === "h2")
          return {
            type: "heading",
            attrs: {
              level: as === "h1" ? 1 : 2,
              textAlign: restyled ? "left" : "center",
            },
            content,
          };
        return {
          type: "paragraph",
          ...((as === "sub" || restyled) && {
            attrs: { textAlign: as === "sub" ? "center" : "justify" },
          }),
          content,
        };
      }),
    },
  };
}

/** An earlier draft: the sent text before these clauses were written. */
function without(...clauses: string[]) {
  const lines = convenio(false).text.split("\n");
  const added = (line = "") => clauses.some((c) => line.startsWith(c));
  // A clause is its title and the paragraph under it.
  return lines.filter((l, i) => !added(l) && !added(lines[i - 1])).join("\n");
}

/** The comment threads the editor's frame shows, anchored where they read. */
function commented(doc: { text: string; json: RichText }) {
  const note = (quote: string, body: string, author: string, hour: string) => {
    // A block opens and closes around its words; a page break is one step.
    let from = 0;
    for (const block of doc.json.content!) {
      const words = (block.content ?? []).map((n) => n.text).join("");
      const found = words.indexOf(quote);
      if (found >= 0) {
        from += 1 + found;
        break;
      }
      from += block.content ? words.length + 2 : 1;
    }
    return {
      from,
      to: from + quote.length,
      quote,
      body,
      author,
      at: at("2027-01-12", hour),
    };
  };
  return {
    ...doc,
    notes: [
      note(
        "La póliza de fianza deberá renovarse",
        "¿La fianza actual cubre hasta 2029?",
        DI,
        "10:15",
      ),
      note(
        "dos meses de renta vigente",
        "Confirmar que la pena no exceda la obligación principal (art. [número] CCF).",
        FR,
        "10:24",
      ),
    ],
  };
}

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
        page: 3,
        blocks: [
          c(
            "Tercera",
            "El presente contrato tendrá una vigencia de diez años, del 15 de marzo de 2019 al 14 de marzo de 2029. Son forzosos para ambas partes los años que corren hasta el 31 de diciembre de 2027.",
          ),
          c(
            "Tercera",
            "La prórroga requiere acuerdo por escrito firmado noventa días antes del vencimiento de la vigencia forzosa.",
          ),
        ],
      },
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
    outline: outline([
      ["1.ª Objeto", 1],
      ["2.ª Vigencia", 1],
      ["3.ª Renta", 2],
      ["4.ª Garantías", 2],
      ["5.ª Terminación anticipada", 2],
      ["6.ª Pena convencional", 2],
      ["7.ª Jurisdicción", 2],
    ]),
    origin: "Recibida de Inmobiliaria Reforma 222 · subida por Mariana Solís",
    summary:
      "Subida por Mariana Solís a las 10:05. Redline sin firmar: cambia renta, garantías, preaviso y pena.",
    versions: [
      {
        name: "v1",
        text: without("SEGUNDA.", "SÉPTIMA."),
        author: FR,
        label: "Borrador inicial",
        summary: "Creado desde la plantilla «Convenio modificatorio».",
        at: at("2026-12-18", "16:15"),
      },
      {
        name: "v2",
        text: without("SÉPTIMA."),
        author: DI,
        summary:
          "Observaciones de Inmobiliaria Reforma 222 incorporadas como sugerencias.",
        origin: "Comentarios de la contraparte",
        at: at("2027-01-05", "12:40"),
      },
      {
        name: "v3",
        author: MS,
        origin: "Enviada al cliente",
        summary: "A Rodrigo Mendoza, en DOCX con control de cambios.",
        at: at("2027-01-08", "17:05"),
        ...convenio(false),
      },
    ],
    ...commented(convenio(true)),
    tag: "Seguimiento",
    baseline: 2,
    pageCount: 4,
    briefing: [
      {
        text: "La renta sube 6 % y se actualizará cada año con el INPC.",
        clause: "Cl. 3",
      },
      {
        text: "El depósito pasa de uno a dos meses y la fianza debe renovarse hasta 2029.",
        clause: "Cl. 4",
      },
      {
        text: "El preaviso para terminar pasa de 60 a 90 días: menos flexibilidad para el cliente.",
        clause: "Cl. 5",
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
          { text: "Entregaremos el local el 28 de febrero de 2027." },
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
    sheets: [
      {
        page: 1,
        blocks: [
          {
            text: "Póliza de fianza que garantiza el pago de las rentas del local de Plaza Reforma.",
          },
          {
            text: "La vigencia de esta fianza concluye el 14 de marzo de 2027.",
          },
        ],
      },
    ],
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
        {
          page: 29,
          blocks: [
            {
              clause: "Clause 11.1",
              text: "11.1 To protect the goodwill, the Seller shall not solicit any employee of the Company for a period of twelve (12) months after Completion.",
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
    {
      language: "en",
      sheets: [
        {
          page: 17,
          blocks: [
            { text: "17. LIABILITY" },
            {
              clause: "Clause 17.1",
              text: "17.1 The aggregate liability of either party shall not exceed the price paid in the preceding twelve months.",
            },
            {
              clause: "Clause 17.2",
              text: "17.2 Neither party shall be liable for any indirect or consequential loss, including loss of profit arising from such indirect loss. Direct loss caused by a failure to deliver the Products remains recoverable.",
            },
            {
              clause: "Clause 17.3",
              text: "17.3 The limits in this clause do not apply to fraud or wilful default.",
            },
            {
              clause: "Clause 17.4",
              text: "17.4 A claim must be notified in writing within ninety days, and the Buyer shall take reasonable steps to mitigate its loss.",
            },
          ],
        },
      ],
    },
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
    {
      sheets: [
        {
          page: 1,
          blocks: [
            {
              text: "Se concede la suspensión provisional. Documento de ejemplo.",
            },
            {
              text: "La suspensión surtirá efectos si la parte quejosa exhibe garantía dentro del plazo de cinco días.",
            },
          ],
        },
      ],
    },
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
