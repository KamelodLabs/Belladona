/**
 * The answers of the sample conversations no frame draws, each with the
 * passages it rests on. Example data: the legal text is illustrative.
 */
import type {
  AgentEvent,
  Confirmation,
  Entity,
  Message,
  StoredCitation,
} from "../../contracts";

type State = StoredCitation["human"]["state"];
/** Document, page, words of that page and what a person said about them. */
type Cite = [doc: string, page: number, quote: string, state?: State];

const passed = { result: "passed" } as const;
const checks = {
  origin: passed,
  verbatim: passed,
  support: passed,
  currency: passed,
  at: 1,
};
const at = Date.parse("2027-01-11T17:45:00");

const contract = "contrato";
const signed =
  "El presente contrato tendrá una vigencia de diez años, del 15 de marzo de 2019 al 14 de marzo de 2029.";
const forced =
  "Son forzosos para ambas partes los años que corren hasta el 31 de diciembre de 2027.";
const renewal =
  "La prórroga requiere acuerdo por escrito firmado noventa días antes del vencimiento de la vigencia forzosa.";
const notice =
  "mediante aviso por escrito entregado con sesenta días naturales de anticipación";

const answers: Record<string, [answer: string, cites: Cite[]]> = {
  "w-2": [
    "Preparé la carta de respuesta. Antes de enviarla hay que corregir la fecha de entrega: la carta vigente niega la pena convencional y, al mismo tiempo, la calcula.",
    [
      [
        "carta",
        1,
        "no procede la pena convencional reclamada, pues el aviso se entregó en tiempo",
        "problem",
      ],
      [
        "carta",
        2,
        "la pena convencional que en su caso correspondiera sería de tres meses, calculados sobre la renta",
        "needs_review",
      ],
      [contract, 7, notice, "needs_review"],
    ],
  ],
  "w-4": [
    "El contrato vence el 14 de marzo de 2029 y es forzoso hasta el 31 de diciembre de 2027. No se prorroga solo: hace falta un acuerdo por escrito.",
    [
      [contract, 3, signed, "verified"],
      [contract, 3, forced, "verified"],
      [contract, 3, renewal, "verified"],
    ],
  ],
  "w-6": [
    "El aviso debe ir por escrito, con sesenta días naturales de anticipación. Si la terminación ocurre dentro de la vigencia forzosa se suma la pena de tres meses, y la mora en la desocupación tiene su propia pena diaria.",
    [
      [contract, 7, notice, "verified"],
      [
        contract,
        7,
        "Si la terminación ocurre durante la vigencia forzosa prevista en la cláusula Tercera",
        "verified",
      ],
      [
        contract,
        7,
        "El ARRENDATARIO entregará el local libre de ocupantes.",
        "verified",
      ],
      [
        contract,
        9,
        "la mora en la desocupación causará una pena convencional diaria del doble de la renta",
        "verified",
      ],
      [
        contract,
        14,
        "las partes se someten a los tribunales de Guadalajara, Jalisco",
        "verified",
      ],
    ],
  ],
  "w-8": [
    "Sí, en parte. La cláusula 17.2 excluye el lucro cesante indirecto, pero deja a salvo el daño directo por entregas incumplidas y el dolo.",
    [
      [
        "supply",
        17,
        "Neither party shall be liable for any indirect or consequential loss",
        "verified",
      ],
      [
        "supply",
        17,
        "including loss of profit arising from such indirect loss",
        "verified",
      ],
      [
        "supply",
        17,
        "Direct loss caused by a failure to deliver the Products remains recoverable.",
        "verified",
      ],
      [
        "supply",
        17,
        "The limits in this clause do not apply to fraud or wilful default.",
        "verified",
      ],
      [
        "supply",
        17,
        "The aggregate liability of either party shall not exceed the price paid in the preceding twelve months.",
        "verified",
      ],
      ["supply", 17, "the Buyer shall take reasonable steps to mitigate"],
      ["supply", 17, "notified in writing within ninety days"],
    ],
  ],
  "w-9": [
    "Redacté la sección de daños. La cifra reclamada todavía no cuadra con el límite de responsabilidad del contrato y hay que resolverlo antes de presentar.",
    [
      [
        "supply",
        17,
        "The aggregate liability of either party shall not exceed the price paid in the preceding twelve months.",
        "problem",
      ],
    ],
  ],
  "h-contesta": [
    "El acuerdo de admisión da quince días para contestar, y las excepciones se oponen en el mismo escrito. No hay una oportunidad posterior para agregarlas.",
    [
      [
        "g-acuerdo",
        3,
        "dentro del término de QUINCE DÍAS produzca su contestación y oponga las excepciones que tuviere",
      ],
    ],
  ],
  "h-susp": [
    "La suspensión definitiva exige que la pida la parte quejosa y que no se siga perjuicio al interés social. La provisional ya fijó una garantía para que surta efectos.",
    [
      [
        "suspension",
        1,
        "La suspensión surtirá efectos si la parte quejosa exhibe garantía dentro del plazo de cinco días.",
      ],
    ],
  ],
  "h-clausula": [
    "La cláusula propuesta obliga a no solicitar empleados durante doce meses después del cierre. Conviene acotarla al personal que participó en la operación.",
    [
      [
        "spa",
        29,
        "the Seller shall not solicit any employee of the Company for a period of twelve (12) months after Completion",
      ],
    ],
  ],
  "h-poliza": [
    "La póliza vigente cubre las rentas y vence el 14 de marzo de 2027. El contrato se extiende más allá, así que hay que renovarla antes de esa fecha.",
    [
      [
        "poliza",
        1,
        "La vigencia de esta fianza concluye el 14 de marzo de 2027.",
      ],
    ],
  ],
};

/** The plazo of the amparo comes from the law, not from a file. */
const amparo: StoredCitation = {
  id: "h-amparo-c1",
  number: 1,
  at: 94,
  source: {
    type: "authority",
    title: "Ley de Amparo",
    publisher: "Diario Oficial de la Federación",
    kind: "statute",
    locator: "Artículo 17",
    jurisdiction: { code: "MX", label: "México" },
  },
  quote:
    "[texto de ejemplo] El plazo para presentar la demanda es de quince días.",
  text: "Artículo 17.\n[texto de ejemplo] El plazo para presentar la demanda es de quince días.",
  language: "es",
  location: "located",
  checks,
  human: { state: "unverified" },
};

/** `at` is where the chip stands: the end of a sentence, in order. */
const ends = (a: string) =>
  [...a.matchAll(/[.:](?=\s|$)/g)].map((m) => m.index + 1);

const cited = (chat: string, a: string, cites: Cite[]): StoredCitation[] =>
  cites.map(([docId, page, quote, state = "unverified"], i) => ({
    id: chat + "-c" + (i + 1),
    number: i + 1,
    at: ends(a)[Math.min(i, ends(a).length - 1)] ?? a.length,
    source: {
      type: "document",
      docId,
      version: docId === "spa" ? 2 : 1,
      page,
    },
    quote,
    language: docId === "supply" || docId === "spa" ? "en" : "es",
    location: "located",
    checks,
    human: state === "unverified" ? { state } : { state, by: "self", at },
  }));

/** What Fernanda Rueda asked a partner to approve: the inbox's notice. */
const sending: Confirmation = {
  id: "spa-comentarios",
  action: "send",
  title: "Enviar los comentarios al SPA a la contraparte",
  verb: "Confirmar envío",
  outbound: {
    recipients: [
      { name: "Nordhaven Ltd.", address: "legal@nordhaven.example" },
    ],
    leaves: "Comentarios al SPA (DOCX con control de cambios)",
    stays: "Notas internas ni material de otros expedientes",
    warnings: [],
  },
  will: [],
  wont: [],
  authority: "request",
  approval: {
    approver: "Mariana Solís",
    title: "Requiere aprobación de una socia · Mariana Solís",
    reason: "Sale del despacho hacia la contraparte.",
    state: "pending",
    sent: "Enviado a su Bandeja hoy a las 9:58. Nada ha salido del despacho.",
  },
  state: "pending",
};

const question = "Envía los comentarios al SPA a la contraparte.";
const request: Message = {
  q: question,
  a: "",
  events: (
    [
      { type: "turn_start", chatId: "h-limite", question },
      { type: "confirmation", confirmation: sending },
      { type: "turn_done", reason: "awaiting_approval" },
    ] as const
  ).map((e, i) => ({ ...e, seq: i + 1, turnId: "spa" }) as AgentEvent),
};

/** The sample conversations with their answers. */
export const withAnswers = (items: Entity[]): Entity[] =>
  items.map((d) => {
    if (d.kind !== "chat") return d;
    if (d.id === "h-limite")
      return { ...d, messages: [request, ...(d.messages ?? [])] };
    const own = answers[d.id];
    const [a, citations] = own
      ? [own[0], cited(d.id, own[0], own[1])]
      : d.id === "h-amparo"
        ? [
            "La regla general es de quince días desde que surte efectos la notificación del acto reclamado. Hay excepciones, por ejemplo cuando peligra la vida o la libertad.",
            [amparo],
          ]
        : ["", []];
    return a ? { ...d, messages: [{ q: d.name, a, citations }] } : d;
  });
