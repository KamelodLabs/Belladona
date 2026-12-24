import type {
  Entity,
  EntityOf,
  Note,
  RichText,
  StoredCitation,
} from "../../contracts";
import { withClauseHeadings } from "../overview/clauses";
import type { LegalField } from "../overview/legal-fields";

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

/* ------------------------------------------------------------------------
 * What the editor's frames show on top of the documents of the matters:
 * the Agent's suggestions, the comment threads, the conversation and the
 * lease with its fields. All of it is example data.
 * ---------------------------------------------------------------------- */

const today = (hour: string) => Date.parse(`2027-01-12T${hour}:00-06:00`);
const by = (
  type: "insertion" | "deletion",
  author: string,
  topic: string,
  reason = "",
  source = "",
) => ({
  type,
  attrs: {
    author,
    origin: author === "Agente" ? "agent" : "counterparty",
    at: today(author === "Agente" ? "10:30" : "10:05"),
    reason,
    source,
    topic,
  },
});
const run = (value: string, mark?: ReturnType<typeof by>): RichText => ({
  type: "text",
  text: value,
  ...(mark && { marks: [mark] }),
});
const cp = (type: "insertion" | "deletion", value: string, topic: string) =>
  run(value, by(type, "Contraparte", topic));
const agent = (
  type: "insertion" | "deletion",
  value: string,
  topic: string,
  reason = "",
  source = "",
) => run(value, by(type, "Agente", topic, reason, source));
const said = (node: RichText): string =>
  node.text ??
  (node.content ?? []).map(said).join(node.type === "doc" ? "\n" : "");
const startsAt = (doc: RichText, start: string) =>
  doc.content!.findIndex((block) => said(block).startsWith(start));

/** The redline with the counterparty's changes and the Agent's proposals. */
export function suggested(doc: RichText): RichText {
  const content = [...doc.content!];
  const set = (start: string, ...parts: (string | RichText)[]) => {
    const at = startsAt(doc, start);
    if (at >= 0)
      content[at] = {
        type: "paragraph",
        content: parts.map((x) => (typeof x === "string" ? run(x) : x)),
      };
  };
  const why =
    "El playbook admite como máximo 60 días de preaviso del arrendatario; la contraparte propone 90.";
  const playbook = "Playbook Arrendamiento comercial · §4.2";
  set(
    "El Arrendatario pagará",
    "El Arrendatario pagará una renta mensual de ",
    cp("deletion", "$185,000.00 ", "Renta"),
    cp("insertion", "$196,100.00", "Renta"),
    " más el impuesto al valor agregado, dentro de los primeros cinco días de cada mes. ",
    cp(
      "insertion",
      "La renta se actualizará cada doce meses conforme al Índice Nacional de Precios al Consumidor publicado por el INEGI.",
      "Actualización",
    ),
  );
  set(
    "El Arrendatario entregará",
    "El Arrendatario entregará como depósito en garantía el equivalente a ",
    cp("deletion", "un mes ", "Depósito"),
    cp("insertion", "dos meses", "Depósito"),
    " de renta. ",
    cp(
      "insertion",
      "La póliza de fianza deberá renovarse para cubrir las obligaciones hasta el 14 de junio de 2029. ",
      "Fianza",
    ),
  );
  set(
    "El Arrendatario podrá",
    "El Arrendatario podrá dar por terminado el contrato sin responsabilidad mediante aviso por escrito entregado con ",
    cp("deletion", "sesenta", "Preaviso"),
    " ",
    agent("deletion", "noventa ", "Restablecer el preaviso", why, playbook),
    agent("insertion", "sesenta", "Restablecer el preaviso", why, playbook),
    " días naturales de anticipación ",
    agent("insertion", "y con acuse de recibo", "Acuse"),
  );
  set(
    "En caso de terminación",
    "En caso de terminación sin el aviso previsto, el Arrendatario pagará ",
    cp("deletion", "sin necesidad de declaración judicial", "Pena"),
    " como pena convencional el equivalente a ",
    cp("deletion", "tres ", "Pena"),
    cp("insertion", "dos", "Pena"),
    " meses de renta vigente, sin que exceda de la obligación principal.",
  );
  set(
    "Las partes se someten",
    "Para la interpretación y cumplimiento de este convenio las partes se someten a los tribunales competentes de la Ciudad de México y renuncian a cualquier otro fuero.",
    cp("insertion", " ", "Foro"),
  );
  set(
    "El Arrendador · ",
    "El Arrendador · El Arrendatario",
    cp("insertion", " · Dos testigos", "Testigos"),
  );
  return { ...doc, content };
}

/** The text as it stood before every proposal. */
export const rejected = (node: RichText): RichText => ({
  ...node,
  ...(node.marks && {
    marks: node.marks.filter(
      (m) => !["insertion", "deletion"].includes(m.type),
    ),
  }),
  ...(node.content && {
    content: node.content
      .filter((c) => !c.marks?.some((m) => m.type === "insertion"))
      .map(rejected),
  }),
});

/** The same clauses as the frame of the comments reads them. */
export function annotated(doc: RichText): { json: RichText; notes: Note[] } {
  const content = [...doc.content!];
  const set = (start: string, parts: (string | RichText)[]) => {
    const at = startsAt(doc, start);
    if (at >= 0)
      content[at] = {
        type: "paragraph",
        content: parts.map((x) => (typeof x === "string" ? run(x) : x)),
      };
  };
  const br: RichText = { type: "hardBreak" };
  set("El Arrendatario entregará", [
    "El Arrendatario entregará como depósito en garantía el equivalente a dos meses de renta. Adicionalmente exhibirá póliza de fianza que garantice el pago puntual de la renta durante la vigencia del contrato en favor del Arrendador.",
    br,
    "La póliza de fianza deberá renovarse para cubrir las obligaciones",
    br,
    "hasta el 14 de junio de 2029.",
  ]);
  set("El Arrendatario podrá", [
    "El Arrendatario podrá dar por terminado el contrato sin responsabilidad mediante aviso por escrito entregado con noventa días naturales de anticipación.",
  ]);
  set("En caso de terminación", [
    "En caso de terminación sin el aviso previsto, el Arrendatario pagará como pena convencional el equivalente a dos meses de renta vigente.",
  ]);
  set("Las partes se someten", [
    "Para la interpretación y cumplimiento de este convenio las partes se someten a los tribunales competentes de la Ciudad de México y renuncian a cualquier otro fuero.",
  ]);
  const json = { ...doc, content };
  const note = (quote: string, rest: Omit<Note, "from" | "to" | "quote">) => {
    // A block opens and closes around its words; a page break is one step.
    let from = 0;
    for (const block of content) {
      const words = (block.content ?? []).map((n) => n.text ?? " ").join("");
      const found = words.indexOf(quote);
      if (found >= 0) {
        from += 1 + found;
        break;
      }
      from += block.content ? words.length + 2 : 1;
    }
    return { from, to: from + quote.length, quote, ...rest };
  };
  return {
    json,
    notes: [
      note(
        "póliza de fianza que garantice el pago puntual de la renta durante la vigencia del contrato",
        {
          body: "¿Basta con la póliza o pedimos también fiador? El cliente lo preguntó ayer.",
          author: "Diego Ibarra",
          at: today("10:15"),
          replies: [
            {
              body: "Basta la fianza si la renovamos hasta 2029. @Agente confirma si la redline lo cubre.",
              author: "Mariana Solís",
              at: today("10:24"),
            },
            {
              body: "La póliza actual vence el 14 mar 2027. La contraparte ya exige renovarla en v4.",
              author: "Agente",
              at: today("10:30"),
            },
          ],
        },
      ),
      note("dos meses de renta vigente", {
        body: "Confirmar que la pena no exceda la obligación principal (art. [número] CCF).",
        author: "Fernanda Rueda",
        at: Date.parse("2027-01-11T17:00:00-06:00"),
      }),
    ],
  };
}

const answered = (
  number: number,
  at: number,
  docId: string,
): StoredCitation => ({
  id: "c" + number,
  number,
  at,
  language: "es-MX",
  location: "located",
  quote: "vigencia",
  source: { type: "document", docId, version: 1, page: 2 },
  checks: {
    origin: { result: "passed" },
    verbatim: { result: "passed" },
    support: { result: "passed" },
    currency: { result: "passed" },
    at: today("10:00"),
  },
  human: { state: "unverified" },
});

/** The question asked beside the redline, with its two sources. */
export function conversation(): EntityOf<"chat"> {
  const one =
    "Sí. El contrato vence el 14 mar 2029 y este addendum no lo cambia; el plazo forzoso sigue hasta el 31 dic 2027.";
  const two =
    " La póliza de fianza actual solo cubre hasta el 14 mar 2027. La cláusula cuarta de esta redline ya exige renovarla hasta el 14 jun 2029.";
  const three =
    " Es un cambio de la contraparte: puedes aceptarlo o rechazarlo en Cambios.";
  const a = one + two + three;
  return {
    id: "talk",
    kind: "chat",
    name: "Vigencia",
    matter: "plaza",
    parent: "addendum",
    ids: ["addendum"],
    at: today("10:30"),
    messages: [
      {
        q: "¿El plazo de vigencia de la cláusula segunda coincide con el contrato original?",
        a,
        scope: "plaza",
        citations: [
          answered(1, one.length, "contrato"),
          answered(2, one.length + two.length, "poliza"),
        ],
        unsourced: [{ from: one.length + two.length + 1, to: a.length }],
      },
    ],
  };
}

/** A field node with what it shows; importing the editor would load its UI. */
const field = (
  name: string,
  value: string,
  kind: LegalField["kind"] = "text",
  label = value || "{{" + name + "}}",
): RichText => ({
  type: "templateVariable",
  attrs: { field: { id: name, name, kind, value }, label },
});

/** The lease being filled in: nine fields, two of them still empty. */
export function lease(): EntityOf<"doc"> {
  const p = (...parts: (string | RichText)[]): RichText => ({
    type: "paragraph",
    content: parts.map((x) => (typeof x === "string" ? run(x) : x)),
  });
  const clause = (title: string): RichText => ({
    type: "paragraph",
    content: [{ type: "text", text: title, marks: [{ type: "bold" }] }],
  });
  const json: RichText = {
    type: "doc",
    content: [
      {
        type: "heading",
        attrs: { level: 1, textAlign: "center" },
        content: [run("CONTRATO DE ARRENDAMIENTO COMERCIAL")],
      },
      p(
        "Que celebran, por una parte, ",
        field("Arrendador", "Inmobiliaria Reforma 222"),
        " como arrendador, y por la otra ",
        field("Nombre del arrendatario", ""),
        " como arrendatario, respecto del local ",
        field("Local", "L-310"),
        " de Plaza Reforma.",
      ),
      clause("PRIMERA. Objeto."),
      p(
        "El Arrendador concede el uso y goce temporal del local, con una superficie de ",
        field("Superficie", "142 m²"),
        " para destinarlo exclusivamente a ",
        field("Uso permitido", "oficinas administrativas"),
      ),
      clause("SEGUNDA. Vigencia."),
      p(
        "El plazo forzoso es de ",
        field("Plazo forzoso", "36 meses"),
        " contados a partir del ",
        field("Inicio de vigencia", "2027-04-01", "date", "1 de abril de 2027"),
      ),
      clause("TERCERA. Renta."),
      p(
        "El arrendatario pagará una renta mensual de ",
        field("Renta mensual", "", "currency"),
        " más el impuesto al valor agregado, dentro de los primeros cinco días de cada mes.",
      ),
      clause("CUARTA. Garantías."),
      p(
        "Como depósito en garantía entregará ",
        field("Depósito en garantía", "2 meses de renta"),
        " y una póliza de fianza por 12 meses.",
      ),
    ],
  };
  return {
    id: "l310",
    kind: "doc",
    name: "Contrato · Local L-310.docx",
    title: "Contrato · Local L-310",
    matter: "plaza",
    at: today("09:00"),
    json,
    text: said(json),
  };
}

/**
 * The text as the editor writes it back: clause titles are headings and each
 * block is named. A baseline stored any other way reads as unrecorded edits.
 */
export function settled(doc: RichText): RichText {
  const headed = withClauseHeadings(doc) as RichText;
  return {
    ...headed,
    content: headed.content?.map((block, i) =>
      block.type === "paragraph" || block.type === "heading"
        ? { ...block, attrs: { ...block.attrs, id: "b" + i } }
        : block,
    ),
  };
}

/** The documents of the matters as the editor's frames find them. */
export function editorSample(items: Entity[]): Entity[] {
  return [
    ...items.map((item): Entity => {
      if (item.id !== "addendum" || item.kind !== "doc" || !item.json)
        return item;
      const json = settled(suggested(item.json));
      const before = rejected(json);
      return {
        ...item,
        json,
        text: said(json),
        versions: item.versions?.map((v, i) =>
          i === 2 ? { ...v, json: before, text: said(before) } : v,
        ),
      };
    }),
    conversation(),
    lease(),
  ];
}
