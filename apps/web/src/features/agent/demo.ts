/**
 * The conversations of the design, as the event logs that draw them. Example
 * data: the legal text is illustrative. Only `import type` so that the sample
 * firm can be read by Node directly.
 */
import type { AgentEvent, Citation, Confirmation } from "../../contracts";

type Distribute<T> = T extends unknown ? Omit<T, "seq" | "turnId"> : never;
type Body = Distribute<AgentEvent>;
export type Demo = {
  title: string;
  matter: string;
  question: string;
  events: AgentEvent[];
};

const passed = { result: "passed" } as const;
const checks = (
  support: Citation["checks"]["support"] = {
    ...passed,
  },
  currency: Citation["checks"]["currency"] = passed,
): Citation["checks"] => ({
  origin: passed,
  verbatim: passed,
  support,
  currency,
  at: 1,
});

const doc = (
  number: number,
  docId: string,
  page: number,
  quote: string,
  clause?: string,
): Body => ({
  type: "cited",
  citation: {
    id: "c" + number,
    number,
    source: { type: "document", docId, version: 1, page, clause },
    quote,
    language: "es",
    location: "located",
    checks: checks(),
    human: { state: "unverified" },
  },
});

const say = (text: string): Body => ({ type: "content_delta", text });
const done = (
  reason: Extract<AgentEvent, { type: "turn_done" }>["reason"] = "complete",
): Body => ({ type: "turn_done", reason });
const law = (text: string): Body => ({ type: "applied_law", text });
const mx = law("México · federal y Ciudad de México");
const elapsed = (label: string, seconds: number): Body => ({
  type: "progress",
  label,
  elapsed: seconds,
});
const receipt = (read: number, failed = 0, searched?: string[]): Body => ({
  type: "scope_receipt",
  read: Array.from({ length: read }, (_, i) => ({
    docId: "d" + i,
    name: "Documento " + (i + 1),
  })),
  skipped: [],
  failed: failed
    ? [
        {
          docId: "acta",
          name: "Acta de entrega 2019.pdf",
          reason: "El escaneo no tiene texto reconocible",
        },
      ]
    : [],
  searched,
});

function demo(
  title: string,
  matter: string,
  question: string,
  bodies: Body[],
): Demo {
  const turnId = "demo";
  // A statement without a source is the text that ends where it is reported.
  let length = 0;
  bodies = bodies.map((b) => {
    if (b.type === "content_delta") length += b.text.length;
    return b.type === "unsourced" ? { ...b, to: length } : b;
  });
  return {
    title,
    matter,
    question,
    events: [
      { type: "turn_start" as const, chatId: "demo", question },
      ...bodies,
    ].map((body, i) => ({ ...body, seq: i + 1, turnId }) as AgentEvent),
  };
}

const step = (
  id: string,
  kind: "reasoning" | "search" | "read" | "tool",
  label: string,
  detail?: string,
  ok = true,
): Body[] => [
  { type: "step_start", stepId: id, kind, label },
  { type: "step_done", stepId: id, ok, detail },
];

const read = (
  docId: string,
  name: string,
  percent: number,
  terms?: string[],
  error?: string,
): Body => ({ type: "source_read", docId, name, percent, terms, error });

const deadlines: Confirmation = {
  id: "plazos",
  action: "create_deadlines",
  title: "Crear 3 plazos en la Agenda de Arrendamiento Plaza Reforma",
  verb: "Crear plazos y enviar resumen",
  items: [
    {
      id: "fianza",
      name: "Renovar la póliza de fianza",
      date: "2027-03-15",
      owner: "Fernanda Rueda",
      source: "Cláusula Décima Cuarta · pág. 9",
    },
    {
      id: "aviso",
      name: "Aviso de no renovación",
      date: "2027-10-01",
      owner: "Mariana Solís",
      source: "Cláusula Tercera · pág. 2",
    },
    {
      id: "vigencia",
      name: "Vence la vigencia forzosa",
      date: "2027-12-31",
      owner: "Mariana Solís",
      source: "Cláusula Tercera · pág. 2",
    },
  ],
  option: "Enviar además el resumen de fechas al cliente",
  outbound: {
    recipients: [
      { name: "Rodrigo Mendoza", address: "rmendoza@grupoaltavista.mx" },
    ],
    leaves: "Versión 4 con 3 fechas y su cláusula de origen (DOCX)",
    stays: "Notas internas ni material de otros expedientes",
    warnings: [
      {
        text: "Incluye 1 afirmación sin verificar: la fecha propuesta del aviso de no renovación (1 oct 2027)",
        blocking: false,
      },
    ],
  },
  will: [
    "Se crean 3 plazos con su cláusula de origen, marcados “Sin verificar”.",
    "Cada responsable recibe un recordatorio 15 y 3 días antes.",
  ],
  wont: [
    "No se envía nada a la contraparte.",
    "No se modifica ningún documento del expediente.",
  ],
  authority: "confirm",
  state: "pending",
};

const send: Confirmation = {
  id: "envio",
  action: "send",
  title: "Enviar el Addendum 2026 (v4) a revisión de Rodrigo Mendoza",
  verb: "Confirmar envío",
  outbound: {
    recipients: [
      { name: "Rodrigo Mendoza", address: "rmendoza@grupoaltavista.mx" },
    ],
    leaves:
      "Addendum 2026 v4 (PDF), propuesta sin firmar de Inmobiliaria Reforma 222, con los comentarios del despacho, y tu mensaje: “Rodrigo, te comparto la propuesta de la contraparte y nuestros comentarios para tu revisión.”",
    stays: "Notas internas ni material de otros expedientes",
    warnings: [
      {
        text: "Incluye 1 afirmación sin verificar: la renta actualizada de $196,100.00",
        blocking: false,
      },
    ],
  },
  will: [],
  wont: [],
  authority: "request",
  approval: {
    approver: "Mariana Solís",
    title: "Requiere aprobación de una socia · Mariana Solís",
    reason:
      "Modifica la pena convencional y sale del despacho. No puedes enviarlo tú.",
    state: "needed",
  },
  state: "pending",
};

const approvalHead = [elapsed("Leyó 2 documentos", 8), mx];

export const demos = {
  trabajando: demo(
    "Terminación anticipada antes de 2028",
    "plaza",
    "Revisa la cláusula de terminación y pena convencional del arrendamiento contra nuestro playbook y dime qué riesgo tiene Altavista si termina antes de 2028.",
    [
      elapsed("Leyendo 6 documentos", 18),
      ...step(
        "s1",
        "reasoning",
        "Razonamiento",
        "Comparo la pena convencional y el preaviso del contrato vigente, con sus modificaciones, contra el Playbook de arrendamiento comercial y el Código Civil Federal.",
      ),
      ...step(
        "s2",
        "search",
        "Búsqueda en el expediente",
        "“pena convencional” · “terminación anticipada” · 9 coincidencias en 3 documentos",
      ),
      ...step("s3", "read", "Lectura de documentos"),
      read("contrato", "Contrato de arrendamiento Plaza Reforma.pdf", 100, [
        "preaviso",
        "pena",
      ]),
      read("addendum", "Addendum 2026.docx", 64, ["renta"]),
      read("carta", "Carta de terminación.pdf", 12, ["plazo"]),
      ...step(
        "s4",
        "tool",
        "No se pudo leer",
        "Acta de entrega 2019.pdf · el escaneo no tiene texto reconocible. Se omitirá de la respuesta.",
        false,
      ),
      {
        type: "progress",
        label: "Leyendo 6 documentos",
        elapsed: 18,
        next: ["Póliza de fianza.pdf", "Playbook Arrendamiento comercial"],
      },
    ],
  ),
  fuentes: demo(
    "Terminación anticipada antes de 2028",
    "plaza",
    "Revisa la cláusula de terminación y pena convencional del arrendamiento contra nuestro playbook y dime qué riesgo tiene Altavista si termina antes de 2028.",
    [
      elapsed("Leyó 5 documentos", 42),
      say(
        "**Riesgo alto.** Si Altavista termina antes del 31 de diciembre de 2027, la vigencia forzosa sigue en curso: pagaría tres meses de pena (MXN 555,000) y las rentas ya vencidas. La carta de terminación en borrador, además, llega fuera de plazo.\n\n## 1. La pena convencional excede nuestro playbook\n\nEl playbook admite como máximo dos meses de renta.",
      ),
      doc(1, "playbook", 4, "como máximo dos meses de renta"),
      say("\nLa cláusula Décima Segunda fija tres meses de renta vigente."),
      doc(
        2,
        "contrato",
        7,
        "el ARRENDATARIO pagará como pena convencional el equivalente a tres meses de renta vigente, sin perjuicio del pago de las rentas vencidas y de las cuotas de mantenimiento pendientes.",
        "Cláusula Décima Segunda",
      ),
      say(
        "\nLa diferencia frente al playbook (MXN 370,000) es de MXN 185,000; negóciala.\n\n## 2. El preaviso de la carta no alcanza\n\nLa cláusula Décima Primera exige 60 días naturales por escrito.",
      ),
      doc(3, "contrato", 7, "sesenta días naturales de anticipación"),
      say(
        "\nLa carta fechada el 5 ene 2027 anuncia la entrega el 28 feb 2027: 54 días.",
      ),
      doc(4, "carta", 1, "28 de febrero de 2027"),
      say(
        "\nBasta con mover la fecha de entrega al 6 de marzo o posterior.\n\n## 3. La pena puede reducirse, pero no eliminarse\n\nNo puede exceder el valor de la obligación principal y, con cumplimiento\nparcial, se modifica en la misma proporción (CCF, arts. [número]).",
      ),
      {
        type: "cited",
        citation: {
          id: "c5",
          number: 5,
          source: {
            type: "authority",
            title: "Código Civil Federal",
            publisher: "Diario Oficial de la Federación",
            kind: "statute",
            locator: "Artículo [número] · Cláusula penal",
            jurisdiction: { code: "MX", label: "México" },
          },
          quote:
            "[texto de ejemplo] sobre la modificación proporcional de la pena.",
          language: "es",
          location: "located",
          checks: checks(undefined, { result: "passed", asOf: "2027-01-12" }),
          human: { state: "unverified" },
        },
      },
      say("\nEn la práctica, los tribunales suelen reducirla en proporción."),
      { type: "unsourced", from: 0, to: 0 },
      {
        type: "to_verify",
        items: [
          "Si rige el Código Civil Federal o el de la Ciudad de México (cláusula de jurisdicción).",
          "La fecha de entrega del local: el Acta de 2019 no se pudo leer.",
          "El Addendum 2026 (v4) es una propuesta sin firmar: todavía no modifica el contrato.",
          "Sin fuente: que los tribunales suelan reducir la pena cuando hubo cumplimiento parcial.",
        ],
      },
      receipt(5, 1),
      mx,
      done(),
    ],
  ),
  pregunta: demo(
    "Cambios en la pena convencional",
    "plaza",
    "Compara el Addendum 2026 y dime qué cambió en la pena convencional.",
    [
      elapsed("Leyó 2 documentos", 9),
      say(
        "Encontré tres textos del addendum y la redacción de la pena no es igual en ninguno. Antes de comparar necesito saber cuál es tu punto de partida.",
      ),
      {
        type: "ask_input",
        inputId: "version",
        prompt: "¿Contra qué versión comparo?",
        context: "La versión actual es la 4, del 12 ene 2027.",
        choices: ["Versión 3", "Versión 1", "Contrato original", "Otra"],
        details: [
          "Enviada al cliente el 8 ene 2027",
          "Borrador inicial del despacho, 18 dic 2026",
          "Firmado el 15 mar 2019, sin addendum",
          "Indica el archivo o la versión",
        ],
        verb: "Comparar",
      },
      done("awaiting_input"),
    ],
  ),
  confirmacion: demo(
    "Plazos del contrato a la Agenda",
    "plaza",
    "Extrae los plazos del contrato y ponlos en la agenda.",
    [
      elapsed("Leyó 2 documentos", 14),
      say(
        "Hay tres fechas que requieren actuar. El aviso de no renovación se cuenta 90 días antes del 31 dic 2027 (cláusula Tercera); propuse el viernes 1 oct 2027 porque el día exacto cae en sábado.",
      ),
      mx,
      { type: "confirmation", confirmation: deadlines },
      done("awaiting_confirmation"),
    ],
  ),
  hecho: demo(
    "Plazos del contrato a la Agenda",
    "plaza",
    "Extrae los plazos del contrato y ponlos en la agenda.",
    [
      elapsed("Leyó 2 documentos", 14),
      say(
        "Hay tres fechas que requieren actuar. El aviso de no renovación se cuenta 90 días antes del 31 dic 2027 (cláusula Tercera); propuse el viernes 1 oct 2027 porque el día exacto cae en sábado.",
      ),
      mx,
      {
        type: "confirmation",
        confirmation: {
          ...deadlines,
          state: "done",
          result: {
            summary: "3 plazos creados en la Agenda",
            note: "Envié el resumen a Rodrigo Mendoza. Los plazos los revisas y marcas como verificados desde la Agenda del expediente.",
            undo: "Deshacer plazos",
          },
        },
      },
      done(),
    ],
  ),
  borrador: demo(
    "Addendum de modificación",
    "plaza",
    "Redacta un addendum que baje la pena convencional a dos meses y mantenga el preaviso en 60 días.",
    [
      elapsed("Redactando la cláusula Segunda", 26),
      say(
        "Parto del contrato vigente y del playbook. Cambio solo las cláusulas Décima Primera y Décima Segunda; el resto del contrato queda intacto.",
      ),
      {
        type: "draft",
        docId: "addendum",
        title: "Addendum de modificación al contrato de arrendamiento",
        version: "v1 · borrador",
        sources: [
          "Contrato de arrendamiento · cl. Décima Segunda",
          "Playbook Arrendamiento comercial · §4.3",
          "Carta de terminación.pdf",
        ],
        paragraphs: [
          "# ADDENDUM DE MODIFICACIÓN AL CONTRATO DE ARRENDAMIENTO",
          "Que celebran Inmobiliaria Reforma 222, como ARRENDADOR, y Grupo Altavista, S.A. de C.V., como ARRENDATARIO, respecto del local comercial de Plaza Reforma, al tenor de las siguientes:",
          "# CLÁUSULAS",
          "PRIMERA. Terminación anticipada. Se modifica la cláusula Décima Primera para que el ARRENDATARIO pueda dar por terminado el contrato mediante aviso por escrito, con acuse de recibo, entregado con sesenta días naturales de anticipación.",
          "SEGUNDA. Pena convencional. Se modifica la cláusula Décima Segunda: si la terminación ocurre durante la vigencia forzosa, el ARRENDATARIO pagará el equivalente a dos meses de renta vigente,",
        ],
        pending: ["TERCERA. Subsistencia", "CUARTA. Jurisdicción", "Firmas"],
      },
    ],
  ),
  interrumpida: demo(
    "Errores y límites del Agente",
    "plaza",
    "Resume las obligaciones de mantenimiento del arrendatario.",
    [
      say(
        "Corresponden al arrendatario las reparaciones locativas y el mantenimiento ordinario del local (cláusula Octava). El arrendador conserva las reparaciones estructurales y de instalaciones ocultas, y el arrendatario debe avisarle",
      ),
      {
        type: "error",
        error: {
          code: "unavailable",
          message: "El servicio no respondió.",
          requestId: "demo",
        },
      },
      done("error"),
    ],
  ),
  noEncontrado: demo(
    "Errores y límites del Agente",
    "plaza",
    "¿Qué dice el contrato sobre subarrendamiento a filiales?",
    [
      elapsed("Leyó 5 documentos", 21),
      say(
        "No encontré una cláusula sobre subarrendamiento a filiales en los 5 documentos leídos. Esto no significa que no exista: el Acta de entrega 2019 es un escaneo sin texto y no se revisó.",
      ),
      receipt(5, 1, [
        "subarrendamiento",
        "subarriendo",
        "cesión de derechos",
        "filial",
        "traspaso",
      ]),
      mx,
      done(),
    ],
  ),
  fuera: demo(
    "Errores y límites del Agente",
    "plaza",
    "¿En cuánto tiempo prescribe la acción para cobrar rentas?",
    [
      say(
        "Como regla, las rentas vencidas se rigen por un plazo de prescripción de cinco años propio de las prestaciones periódicas (CCF, art. [número]). Si la relación es mercantil o aplica un código local, el plazo y su cómputo pueden cambiar.",
      ),
      { type: "unsourced", from: 0, to: 0 },
      law("ninguno comprobado · respuesta sin fuente consultada"),
      done(),
    ],
  ),
  cobertura: demo(
    "Plazo para responder a la oposición",
    "lumbre-marca",
    "¿Qué plazo tenemos para responder a la oposición contra la marca LUMBRE?",
    [
      elapsed("Leyó 3 documentos", 11),
      {
        type: "no_coverage",
        jurisdiction: "Unión Europea (EUIPO)",
        detail:
          "El despacho no tiene reglas cargadas para este foro. Respondo solo con los documentos del expediente: no calculo plazos ni aplico derecho que no pude consultar.",
      },
      say(
        "La notificación del 4 ene 2027 fija un periodo para presentar observaciones.",
      ),
      doc(1, "notificacion", 1, "periodo para presentar observaciones"),
      say("\n\nEl oponente invoca una marca anterior en las clases 9 y 42."),
      doc(2, "oposicion", 2, "clases 9 y 42"),
      say(
        "\n\nNo propongo fecha de vencimiento: falta la regla de cómputo. Puedes anotar en la Agenda una fecha manual, marcada como tal.",
      ),
      receipt(3),
      law("ninguno · solo documentos del expediente"),
      done(),
    ],
  ),
  autoridad: nordhaven(false),
  noVigente: nordhaven(true),
  aprobacion: demo(
    "Envío del Addendum 2026",
    "plaza",
    "Envía el Addendum 2026 a Rodrigo Mendoza.",
    [
      ...approvalHead,
      { type: "confirmation", confirmation: send },
      done("awaiting_confirmation"),
    ],
  ),
  esperando: demo(
    "Envío del Addendum 2026",
    "plaza",
    "Envía el Addendum 2026 a Rodrigo Mendoza.",
    [
      ...approvalHead,
      {
        type: "confirmation",
        confirmation: {
          ...send,
          approval: {
            ...send.approval!,
            state: "pending",
            sent: "Enviado a su Bandeja hoy a las 10:32. Nada ha salido del despacho.",
            effects: [
              ["Acción", send.title],
              [
                "Si aprueba",
                "Se envían la propuesta, los comentarios del despacho y tu mensaje.",
              ],
              [
                "Si pide cambios",
                "Vuelve a ti con sus notas. No se envía nada.",
              ],
              [
                "Aviso",
                "1 afirmación sin verificar: la renta actualizada de $196,100.00",
              ],
            ],
          },
        },
      },
      done("awaiting_approval"),
    ],
  ),
  largo: demo(
    "Cronología del arbitraje Nordhaven",
    "nordhaven",
    "Arma la cronología de hechos con todos los documentos del arbitraje, en inglés y español.",
    [
      {
        type: "progress",
        label: "Revisando 38 documentos",
        elapsed: 240,
        read: 23,
        total: 38,
        running: 3,
        queued: 11,
        failed: 1,
        found: "41 hechos fechados hasta ahora",
      },
      read("claim", "Statement of Claim.pdf", 72),
      read("witness", "Witness Statement – J. Harlow.pdf", 35),
      read("correo", "Correspondencia marzo–junio 2026.msg", 8),
      read(
        "anexo",
        "Anexo C-14 (escaneo).pdf",
        0,
        undefined,
        "No se pudo leer",
      ),
    ],
  ),
  pausado: demo(
    "Cronología del arbitraje Nordhaven",
    "nordhaven",
    "Arma la cronología de hechos con todos los documentos del arbitraje.",
    [
      {
        type: "paused",
        reason: "weekly_limit",
        done: ["23 documentos leídos", "41 hechos fechados"],
        pending: ["15 documentos por leer", "Traducción de la cronología"],
      },
      done("paused"),
    ],
  ),
};

function nordhaven(expired: boolean): Demo {
  return demo(
    "Límite de responsabilidad bajo ley inglesa",
    "nordhaven",
    "¿La cláusula 14 del contrato con Nordhaven puede caer como penalidad?",
    [
      elapsed("Leyó 4 documentos", 37),
      say(
        "Probablemente no. La cláusula 14 limita la responsabilidad y fija un pago por demora negociado entre partes con asesoría.\n\nLa cláusula 14.2 fija USD 4,000 por día de demora.",
      ),
      doc(1, "nordhaven-contrato", 12, "USD 4,000 por día de demora"),
      say("\n\nLa prueba inglesa pregunta si la carga es desproporcionada."),
      {
        type: "cited",
        citation: {
          id: "c2",
          number: 2,
          source: {
            type: "authority",
            title: "Cavendish Square Holding v Makdessi",
            publisher: "UK Supreme Court",
            locator: "[2015] UKSC 67 · párr. [número] · Inglaterra y Gales",
            kind: "judgment",
            jurisdiction: { code: "GB", label: "Inglaterra y Gales" },
          },
          quote:
            "[texto de ejemplo] sample wording about a disproportionate detriment on the contract-breaker.",
          language: "en",
          location: "located",
          checks: checks(
            expired
              ? {
                  result: "partial",
                  note: "Parcial: no trata contratos de suministro",
                }
              : undefined,
            expired
              ? {
                  result: "failed",
                  note: "No vigente: superada por una sentencia posterior [ejemplo]",
                }
              : { result: "passed", asOf: "2027-01-12" },
          ),
          human: { state: "unverified" },
        },
      },
      say(
        "\n\nFalta revisar si existe jurisprudencia posterior que matice la prueba en contratos de suministro.",
      ),
      receipt(4),
      law("Inglaterra y Gales · sede del arbitraje: París"),
      done(),
    ],
  );
}
