/**
 * The sample firm of the design, marked as example data. The tests and the
 * visual checks load it; only `import type` here so Node can read it directly.
 */
import type {
  Entity,
  Matter,
  Message,
  Preferences,
  RequestItem,
} from "../../contracts";

export const NOW = "2027-01-12T11:00:00";
const at = (day: string, time = "09:00") =>
  new Date(`${day}T${time}:00`).getTime();

export const prefs: Preferences = {
  name: "Mariana Solís",
  firm: "Ibarra & Solís Abogados",
  role: "Propietario",
  title: "Socia",
  area: "Mercantil",
  email: "msolis@ibarrasolis.mx",
  phone: "55 5207 4419",
  density: "standard",
  plan: "Esencial",
  memory: "Sí",
  theme: "light",
  // Server notices: with the delivery derived from the records, the bell reads
  // the four rows of the inbox frame.
  inbox: JSON.stringify([
    {
      id: "n-confirm",
      type: "confirmation",
      group: "decision",
      values: { accion: "enviar el addendum", boton: "Revisar envío" },
      matterId: "plaza",
      from: { type: "agent" },
      targetId: "h-plazos",
      at: at("2027-01-12", "10:40"),
    },
    {
      id: "n-approval",
      type: "approval",
      group: "decision",
      values: {
        persona: "Fernanda Rueda",
        que: "un envío a la contraparte",
        detalle: "Comentarios al SPA · Altavista c. Nordhaven (CCI 27114/2026)",
      },
      targetId: "h-limite",
      at: at("2027-01-12", "09:58"),
    },
    {
      id: "n-review",
      type: "review_finished",
      group: "review",
      values: { n: "4" },
      matterId: "lumbre-m",
      from: { type: "agent" },
      targetId: "leases",
      at: at("2027-01-12", "09:35"),
    },
  ]),
  // Her own dates that are already due: seen and archived.
  inboxArchived: JSON.stringify(["deadline:due-nebula", "deadline:t-resumen"]),
};

const MS = "Mariana Solís",
  DI = "Diego Ibarra",
  FR = "Fernanda Rueda",
  LC = "Luis Carranza";

const clients: [string, string, string, string, string, number][] = [
  [
    "altavista",
    "Grupo Altavista",
    "Grupo Altavista, S.A. de C.V.",
    "Rodrigo Mendoza",
    "rmendoza@grupoaltavista.mx",
    at("2027-01-12", "10:30"),
  ],
  [
    "lumbre",
    "Servicios Lumbre",
    "Servicios Lumbre, S.L.",
    "Paola Nava",
    "pnava@servicioslumbre.es",
    at("2027-01-12", "09:12"),
  ],
  [
    "ortega",
    "Héctor Ortega Ruiz",
    "Héctor Ortega Ruiz",
    "Héctor Ortega Ruiz",
    "hortega@correo.mx",
    at("2027-01-11"),
  ],
  [
    "trevino",
    "Familia Treviño Garza",
    "Familia Treviño Garza",
    "Ana Treviño Garza",
    "atrevino@correo.mx",
    at("2027-01-07"),
  ],
  [
    "anahuac",
    "Logística Anáhuac",
    "Logística Anáhuac, S.A. de C.V.",
    "Jorge Pineda",
    "jpineda@anahuac.mx",
    at("2027-01-06"),
  ],
  [
    "penafiel",
    "Distribuidora Peñafiel",
    "Distribuidora Peñafiel, S. de R.L.",
    "Marcela Solano",
    "msolano@penafiel.mx",
    at("2027-01-05"),
  ],
  [
    "orion",
    "Manufacturas Orión",
    "Manufacturas Orión, S.A. de C.V.",
    "Iván Robles",
    "irobles@orion.mx",
    at("2026-12-16"),
  ],
];
const people = new Set(["ortega", "trevino"]);

type Row = [
  id: string,
  name: string,
  folio: string,
  client: string,
  typeId: string,
  place: string,
  value: string,
  stage: string,
  due: string,
  owner: string,
];
const rows: Row[] = [
  [
    "nebula",
    "Altavista vs. Comercial Nébula",
    "1184/2026",
    "altavista",
    "trade",
    "México · CDMX",
    "MXN 2450000",
    "Pruebas",
    "2027-01-11",
    DI,
  ],
  [
    "amparo",
    "Amparo indirecto 412/2026",
    "2026-0131",
    "orion",
    "amparo",
    "México · federal",
    "",
    "Demanda admitida",
    "2027-01-13",
    DI,
  ],
  [
    "plaza",
    "Arrendamiento Plaza Reforma",
    "2026-0148",
    "altavista",
    "lease",
    "México · CDMX",
    "MXN 185000 m",
    "Negociación",
    "",
    MS,
  ],
  [
    "ortega-m",
    "Laboral Ortega Ruiz",
    "512/2026",
    "ortega",
    "labor",
    "Colombia · Bogotá",
    "COP 86400000",
    "Conciliación",
    "2027-01-19",
    FR,
  ],
  [
    "nordhaven",
    "Altavista c. Nordhaven Ltd.",
    "Arbitraje CCI 27114/2026",
    "altavista",
    "arbitration",
    "París · ley inglesa",
    "USD 4800000",
    "Escritos",
    "2027-01-22",
    DI,
  ],
  [
    "lumbre-m",
    "Servicios Lumbre",
    "2026-0139",
    "lumbre",
    "corporate",
    "España · Madrid",
    "EUR 240000",
    "Revisión",
    "2027-01-25",
    FR,
  ],
  [
    "trevino-m",
    "Sucesión Treviño Garza",
    "2026-0119",
    "trevino",
    "civil",
    "México · N. León",
    "MXN 12300000",
    "Pruebas",
    "2027-01-26",
    DI,
  ],
  [
    "vallejo",
    "Compraventa Bodega Vallejo",
    "2026-0161",
    "anahuac",
    "property",
    "México · CDMX",
    "MXN 18500000",
    "Negociación",
    "2027-01-29",
    MS,
  ],
  [
    "penafiel-m",
    "Cobro Distribuidora Peñafiel",
    "877/2026",
    "penafiel",
    "trade",
    "México · Puebla",
    "MXN 1180000",
    "Sentencia",
    "2027-02-04",
    DI,
  ],
  [
    "nave",
    "Arrendamiento Nave Cuautitlán",
    "2026-0167",
    "altavista",
    "lease",
    "México · Edomex",
    "MXN 142000 m",
    "Firma",
    "2027-02-08",
    MS,
  ],
  [
    "marca",
    "Marca LUMBRE",
    "2026-0176",
    "lumbre",
    "trademark",
    "UE · EUIPO",
    "",
    "Examen",
    "",
    FR,
  ],
  [
    "cardenas",
    "Despido Cárdenas Ibáñez",
    "2026-0172",
    "orion",
    "labor",
    "México · CDMX",
    "",
    "Demanda",
    "",
    LC,
  ],
  [
    "portafolio",
    "Portafolio de arrendamientos Altavista",
    "2026-0152",
    "altavista",
    "lease",
    "México · CDMX",
    "",
    "Revisión",
    "",
    MS,
  ],
  [
    "andina",
    "Adquisición Hilandería Andina",
    "2026-0158",
    "altavista",
    "corporate",
    "Colombia · Bogotá",
    "",
    "Revisión",
    "",
    FR,
  ],
];
const areaOf: Record<string, string> = {
  trade: "Litigio mercantil",
  amparo: "Constitucional",
  lease: "Mercantil",
  labor: "Laboral",
  arbitration: "Arbitraje",
  corporate: "Corporativo",
  civil: "Civil",
  property: "Inmobiliario",
  trademark: "Prop. intelectual",
};
/** The order of `Recientes` in the sidebar. */
const recent = ["plaza", "nebula", "amparo", "lumbre-m", "ortega-m"];

const money = (value: string) => {
  const [currency, amount, monthly] = value.split(" ");
  return value
    ? { currency: currency!, amount: amount!, monthly: !!monthly || undefined }
    : undefined;
};

const details: Record<string, Partial<Matter>> = {
  plaza: {
    counterparty: "Inmobiliaria Reforma 222",
    contact: "Rodrigo Mendoza · Director Jurídico",
    representedParty: "Arrendatario (Grupo Altavista)",
    governingLaw: "México · Ciudad de México",
    venue: "Tribunales de la Ciudad de México",
    language: "Español",
    currency: "MXN",
    opened: "2026-03-02",
    validUntil: "2029-03-14",
    team: [FR, LC],
    access: "team",
    text: "Pena convencional de tres meses.",
    facts: [
      {
        text: "El contrato se firmó el 15 mar 2019, vence el 14 mar 2029 y tiene plazo forzoso hasta el 31 dic 2027.",
        source: 1,
        cite: {
          docId: "contrato",
          page: 3,
          quote: "del 15 de marzo de 2019 al 14 de marzo de 2029",
        },
      },
      {
        text: "La renta vigente es de $185,000.00 mensuales más IVA; el Addendum 2026 propone subirla a $196,100.00.",
        source: 2,
        cite: {
          docId: "contrato",
          page: 2,
          quote: "La renta mensual será de $185,000.00 más IVA",
        },
      },
      {
        text: "La carta de terminación del 5 ene 2027 anuncia la entrega del local el 28 feb 2027.",
        source: 3,
        cite: {
          docId: "carta",
          page: 1,
          quote: "Entregaremos el local el 28 de febrero de 2027.",
        },
      },
      {
        text: "La pena convencional equivale a tres meses de renta vigente.",
        source: 4,
        cite: {
          docId: "contrato",
          page: 7,
          quote: "el equivalente a tres meses de renta vigente",
        },
      },
    ],
    factsNote:
      "Mantenido por el agente · editado por Mariana Solís, 10 ene 2027",
    next: [
      {
        kind: "deadline",
        title: "Responder observaciones al Addendum 2026",
        detail: "Plazo contractual · Cláusula Sexta del addendum",
        due: "2027-01-15",
        action: "Abrir documento",
        target: "addendum",
      },
      {
        kind: "confirm",
        title: "Confirmar fecha límite del aviso de no renovación",
        detail: "Calculada por el agente a partir del contrato · sin confirmar",
        due: "2027-10-01",
        action: "Confirmar",
        target: "t-aviso",
      },
      {
        kind: "review",
        title: "Revisar 2 celdas en la revisión de cláusulas",
        detail: "Pena convencional y fianza · asignado a Mariana Solís",
        due: "2027-01-18",
        action: "Revisar",
        target: "w-clausulas",
      },
      {
        kind: "request",
        title: "Faltan 2 de 4 archivos del cliente",
        detail: "Solicitud a Rodrigo Mendoza enviada el 8 ene",
        due: "2027-01-19",
        action: "Recordar",
      },
      {
        kind: "ocr",
        title: "Acta de entrega 2019.pdf no tiene texto",
        detail: "El agente no puede leerla ni citarla",
        action: "Aplicar OCR",
        target: "acta",
      },
    ],
  },
  nordhaven: {
    counterparty: "Nordhaven Ltd.",
    contact: "Rodrigo Mendoza · Director Jurídico",
    representedParty: "Demandante (Grupo Altavista)",
    governingLaw: "Inglaterra y Gales",
    venue: "Sede: París · CCI",
    language: "Inglés y español",
    currency: "USD",
    opened: "2026-02-03",
    tribunal: "3 árbitros; preside C. Delorme",
    team: [MS, FR],
    access: "team",
    facts: [
      {
        text: "El Supply Agreement se firmó el 4 jun 2023 y se rige por la ley de Inglaterra y Gales (cl. 32.1).",
        source: 1,
        cite: { docId: "supply" },
      },
      {
        text: "La cl. 33 pacta arbitraje CCI con sede en París y tres árbitros.",
        source: 2,
        cite: { docId: "supply" },
      },
      {
        text: "Altavista reclama USD 4,800,000 por entregas incumplidas entre mar y sep 2025.",
        source: 3,
        cite: { docId: "supply" },
      },
      {
        text: "Nordhaven contestó y reconvino por USD 620,000 el 11 dic 2026.",
        source: 4,
        cite: { docId: "supply" },
      },
    ],
    factsNote: "Mantenido por el agente · editado por Diego Ibarra, 9 ene 2027",
    next: [
      {
        kind: "deadline",
        title: "Presentar la réplica sobre el fondo",
        detail: "Calendario procesal · Orden procesal n.º 2",
        due: "2027-01-22",
        action: "Abrir borrador",
        target: "w-9",
      },
      {
        kind: "confirm",
        title: "Confirmar la hora límite de presentación en París",
        detail:
          "Propuesta por el agente desde la Orden procesal n.º 2 · sin confirmar",
        due: "2027-01-22",
        time: "18:00 CET",
        action: "Confirmar",
        target: "a-replica",
      },
      {
        kind: "review",
        title: "Revisar la traducción de 3 anexos",
        detail: "Anexos C-14 a C-16 · asignado a Fernanda Rueda",
        due: "2027-01-18",
        action: "Revisar",
      },
      {
        kind: "request",
        title: "Falta la declaración testimonial de Rodrigo Mendoza",
        detail: "Borrador pedido el 4 ene",
        due: "2027-01-19",
        action: "Recordar",
      },
      {
        kind: "payment",
        title: "Segundo anticipo de costas del arbitraje",
        detail: "Requerimiento de la Secretaría de la CCI · USD 95,000",
        due: "2027-02-05",
        action: "Registrar pago",
      },
    ],
  },
  nebula: { counterparty: "Comercial Nébula, S.A. de C.V." },
};

type Line = [string, string, string, number, string, string, object];
/** Work of the two detailed matters: kind, title, author, when, line, counts. */
const work: Line[] = [
  [
    "review",
    "Revisión de cláusulas · contrato y addendum",
    FR,
    at("2027-01-12", "10:30"),
    "2 documentos × 7 criterios",
    "plaza",
    { verified: 12, review: 2 },
  ],
  [
    "chat",
    "¿Procede la pena convencional por terminación anticipada?",
    MS,
    at("2027-01-11", "17:40"),
    "6 mensajes · 4 citas",
    "plaza",
    { verified: 4, unverified: 1 },
  ],
  [
    "chat",
    "Borrador de carta de respuesta a Inmobiliaria Reforma 222",
    LC,
    at("2027-01-08"),
    "Documento generado: carta.docx",
    "plaza",
    { problem: 1, review: 2 },
  ],
  [
    "review",
    "Obligaciones del arrendatario al terminar",
    LC,
    at("2027-01-07"),
    "3 documentos × 5 criterios",
    "plaza",
    { verified: 9, unverified: 6 },
  ],
  [
    "chat",
    "Vigencia y prórrogas del contrato de 2019",
    FR,
    at("2027-01-06", "12:00"),
    "4 mensajes · 3 citas",
    "plaza",
    { verified: 3 },
  ],
  [
    "review",
    "Garantías: fianza y depósito",
    FR,
    at("2027-01-06", "09:00"),
    "2 documentos × 4 criterios",
    "plaza",
    { verified: 6, review: 2 },
  ],
  [
    "chat",
    "Requisitos de la notificación de terminación",
    MS,
    at("2027-01-05"),
    "8 mensajes · 5 citas",
    "plaza",
    { verified: 5 },
  ],
  [
    "review",
    "Cronología de entregas y avisos de incumplimiento",
    FR,
    at("2027-01-12", "09:40"),
    "12 documentos × 4 criterios",
    "nordhaven",
    { verified: 18, review: 3 },
  ],
  [
    "chat",
    "¿Limita la cláusula 17.2 la recuperación del lucro cesante?",
    DI,
    at("2027-01-11", "16:05"),
    "4 mensajes · 7 citas",
    "nordhaven",
    { verified: 5, unverified: 2 },
  ],
  [
    "chat",
    "Borrador de réplica, sección de daños",
    MS,
    at("2027-01-08"),
    "Documento generado: replica.docx",
    "nordhaven",
    { problem: 1 },
  ],
];

/** Agenda of the lease: name, type, owner, day, source line, confirmed. */
const agenda: [string, string, string, string, string, string, boolean][] = [
  [
    "t-resumen",
    "Enviar a Rodrigo Mendoza el resumen de riesgos de terminación",
    "Tarea",
    MS,
    "2027-01-08",
    "Manual · creada por Mariana Solís el 6 ene",
    true,
  ],
  [
    "t-responder",
    "Responder observaciones al Addendum 2026",
    "Tarea",
    MS,
    "2027-01-15",
    "Calculado desde la Cláusula Sexta del addendum",
    true,
  ],
  [
    "t-corregir",
    "Corregir la fecha de entrega en la carta de terminación",
    "Plazo procesal",
    FR,
    "2027-01-15",
    "Calculado desde la carta del 5 ene y la Cláusula Décima Primera",
    false,
  ],
  [
    "t-anexos",
    "Recabar anexos de la póliza de fianza",
    "Tarea",
    LC,
    "2027-01-15",
    "Manual · creada por Fernanda Rueda el 11 ene",
    true,
  ],
  [
    "t-diligencia",
    "Diligencia de notificación judicial de respuesta",
    "Audiencia",
    FR,
    "2027-01-22",
    "Calculado desde acuerdo publicado el 8 ene",
    true,
  ],
  [
    "t-mediacion",
    "Audiencia de mediación en el Centro de Justicia Alternativa",
    "Audiencia",
    MS,
    "2027-01-28",
    "Manual · creada por Mariana Solís el 11 ene",
    true,
  ],
  [
    "t-aviso",
    "Fecha límite del aviso de no renovación",
    "Plazo procesal",
    MS,
    "2027-10-01",
    "Calculado desde la Cláusula Tercera del contrato",
    false,
  ],
  [
    "t-vigencia",
    "Vencimiento de la vigencia del contrato",
    "Tarea",
    FR,
    "2029-03-14",
    "Calculado desde la firma del 15 mar 2019",
    true,
  ],
];

type Doc = [
  string,
  string,
  string,
  string,
  number,
  "verified" | "review" | "no_text" | "unverified",
  string,
  string,
];
const folders = [
  ["f-contrato", "Contrato y anexos"],
  ["f-garantias", "Garantías y permisos"],
  ["f-correo", "Correspondencia"],
];
const docs: Doc[] = [
  [
    "contrato",
    "Contrato de arrendamiento Plaza Reforma.pdf",
    "f-contrato",
    "18 págs.",
    1,
    "verified",
    "2026-03-02",
    LC,
  ],
  [
    "addendum",
    "Addendum 2026.docx",
    "f-contrato",
    "de la contraparte",
    4,
    "review",
    "2027-01-12",
    MS,
  ],
  [
    "acta",
    "Acta de entrega 2019.pdf",
    "f-contrato",
    "Escaneo",
    1,
    "no_text",
    "2026-12-09",
    LC,
  ],
  [
    "poliza",
    "Póliza de fianza.pdf",
    "f-garantias",
    "",
    1,
    "review",
    "2027-01-06",
    LC,
  ],
  [
    "dictamen",
    "Dictamen de uso de suelo.pdf",
    "f-garantias",
    "",
    2,
    "unverified",
    "2026-12-14",
    LC,
  ],
  [
    "carta",
    "Carta de terminación.pdf",
    "f-correo",
    "",
    1,
    "verified",
    "2027-01-11",
    FR,
  ],
];

type Act = [string, string, string, string, string, string, string];
/** Activity: day, time, actor, verb, object, detail, topic. */
const activity: Act[] = [
  [
    "2027-01-12",
    "10:30",
    "El agente",
    "sugirió 2 cambios en",
    "Addendum 2026.docx",
    "Restaurar el preaviso de sesenta días y añadir «y con acuse de recibo» · Pendientes de revisión",
    "agent",
  ],
  [
    "2027-01-12",
    "10:12",
    "El agente",
    "leyó 5 documentos para",
    "Mariana Solís",
    "Leídos 5 · Omitidos 0 · Fallidos 1 (Acta de entrega 2019.pdf, sin texto)",
    "agent",
  ],
  [
    "2027-01-12",
    "10:05",
    MS,
    "subió",
    "Addendum 2026.docx",
    "v4 · Recibida de Inmobiliaria Reforma 222 · redline sin firmar",
    "documents",
  ],
  [
    "2027-01-12",
    "09:40",
    MS,
    "confirmó el plazo",
    "Responder observaciones al Addendum 2026",
    "15 ene 2027",
    "deadlines",
  ],
  [
    "2027-01-11",
    "18:05",
    LC,
    "comentó en",
    "Póliza de fianza.pdf",
    "Nota interna sobre la vigencia de la fianza",
    "documents",
  ],
  [
    "2027-01-11",
    "17:40",
    "El agente",
    "respondió a Mariana Solís en",
    "¿Procede la pena convencional…?",
    "4 citas verificadas · 1 sin verificar",
    "agent",
  ],
  [
    "2027-01-11",
    "12:15",
    FR,
    "cambió la etapa a",
    "Negociación",
    "Antes: Revisión contractual",
    "",
  ],
  [
    "2027-01-08",
    "16:30",
    "El agente",
    "propuso el plazo",
    "Aviso de no renovación · 1 oct 2027",
    "Pendiente de confirmación",
    "deadlines",
  ],
  [
    "2027-01-08",
    "16:22",
    MS,
    "compartió con el cliente",
    "Solicitud de documentos a Rodrigo Mendoza",
    "Enlace vigente hasta el 19 ene 2027 · 4 archivos solicitados",
    "client",
  ],
];

const archived: [string, string, string, string, string, string][] = [
  [
    "a-insurgentes",
    "Arrendamiento Local Insurgentes",
    "2025-0093",
    "altavista",
    MS,
    "2026-11-14",
  ],
  ["a-aceros", "Cobro Aceros del Bajío", "512/2025", "orion", DI, "2026-09-03"],
  [
    "a-iberia",
    "Constitución Lumbre Iberia",
    "2025-0041",
    "lumbre",
    FR,
    "2026-05-22",
  ],
];

const requestItems: RequestItem[] = [
  {
    id: "q1",
    label: "¿Quién firmará el addendum y con qué cargo?",
    type: "text",
  },
  {
    id: "q2",
    label: "¿Desde qué fecha debe surtir efectos el addendum?",
    type: "date",
  },
  {
    id: "q3",
    label: "¿Habrá fiador solidario?",
    type: "option",
    options: ["Sí", "No"],
  },
  {
    id: "q4",
    label: "¿Conservan los mismos cajones de estacionamiento?",
    type: "option",
    options: ["Sí, los mismos", "Queremos cambios"],
  },
  {
    id: "q5",
    label: "¿Hubo obras o adaptaciones en el local desde 2019? Descríbelas.",
    type: "text",
  },
  {
    id: "acta",
    label: "Acta constitutiva y sus reformas",
    short: "Acta constitutiva",
    type: "file",
  },
  {
    id: "poder",
    label: "Poder del representante legal, vigente",
    short: "Poder del representante",
    type: "file",
  },
  {
    id: "estados",
    label: "Estados de cuenta de renta 2026",
    short: "Estados de cuenta 2026",
    type: "file",
  },
];

/** The draft of the agent that the request builder of the design opens. */
export const requestDraft = JSON.stringify({
  matter: "plaza",
  items: requestItems.map((item, i) => ({
    ...item,
    ...(i === 3 && { draft: true }),
    ...(i === 4 && {
      draft: true,
      label: "¿Hubo obras o adaptaciones en el local desde 2019?",
    }),
  })),
  ids: ["addendum"],
  unverified: "El fiador solidario no es necesario",
});

/** The request already sent, with what the client has answered. */
function sentRequest(items: Entity[]) {
  Object.assign(
    items.find((i) => i.id === "s-ocupacion")!,
    {
      token: "7Kd2-QmX9",
      email: "rmendoza@grupoaltavista.mx",
      company: "Grupo Altavista",
      contact: {
        name: prefs.name,
        title: "Socia",
        email: "msolis@ibarrasolis.mx",
        phone: "55 5207 4419",
      },
      items: requestItems,
      download: true,
      copies: items.find((i) => i.id === "s-addendum" && i.kind === "share")
        ? (items.find((i) => i.id === "s-addendum") as { copies?: Entity[] })
            .copies
        : [],
      sentAt: at("2027-01-08", "10:30"),
      openedAt: at("2027-01-11", "17:04"),
      submitted: { at: at("2027-01-11", "17:16"), done: 5, total: 8 },
    },
  );
  const sent = { matter: "plaza", parent: "s-ocupacion" };
  const answers: [string, string, string][] = [
    ["q1", "Ing. Alejandra Cervantes Ruiz, apoderada legal", "17:08"],
    ["q2", "2027-03-01", "17:09"],
    ["q3", "No", "17:16"],
    ["q4", "Sí, los mismos", "17:16"],
  ];
  for (const [item, text, time] of answers)
    items.push({
      ...sent,
      id: "s-ocupacion:" + item,
      kind: "delivery",
      name: item,
      item,
      text,
      status: "Por revisar",
      at: at("2027-01-11", time),
    });
  const files: [string, string, string, string, number][] = [
    ["r-ene", "estados", "EdoCta_renta_ene-jun_2026.pdf", "17:12", 2_100_000],
    ["r-jul", "estados", "EdoCta_renta_jul-dic_2026.pdf", "17:13", 1_800_000],
    ["r-poder", "poder", "Poder_AlejandraCervantes_2023.pdf", "17:15", 900_000],
  ];
  for (const [id, item, name, time, size] of files)
    items.push({
      ...sent,
      id,
      kind: "delivery",
      name,
      item,
      file: id,
      size,
      format: "PDF",
      status: "Por revisar",
      ...(item === "poder" && {
        issue: "El poder subido no está vigente: venció el 30 nov 2026",
        cite: "Ver cláusula de vigencia, pág. 4",
        review:
          "El archivo anterior venció el 30 nov 2026. Sube un poder vigente.",
      }),
      at: at("2027-01-11", time),
    });
  const log: [string, string, string][] = [
    ["2027-01-08", "10:30", "Mariana Solís envió la solicitud"],
    ["2027-01-11", "17:04", "Abrió el enlace con código"],
    ["2027-01-11", "17:09", "Respondió 4 preguntas"],
    ["2027-01-11", "17:12", "Subió 2 estados de cuenta"],
    ["2027-01-11", "17:15", "Subió el poder del representante"],
  ];
  log.forEach(([day, time, name], i) =>
    items.push({
      ...sent,
      id: "s-ocupacion:e" + i,
      kind: "event",
      name,
      at: at(day, time),
    }),
  );
}

/** What each date of the list stands for. */
const dueNames: Record<string, string> = {
  "trevino-m": "Junta de herederos",
  vallejo: "Firma de la escritura de compraventa",
  "penafiel-m": "Vista de sentencia",
  nave: "Firma del contrato de arrendamiento",
};

export function canon(): Entity[] {
  const items: Entity[] = [];
  for (const [id, name, legal, contact, email, lastContact] of clients)
    items.push({
      id,
      kind: "client",
      name,
      legal,
      contact,
      email,
      lastContact,
      tag: people.has(id) ? "Persona física" : "Persona moral",
      at: lastContact,
    });
  rows.forEach(
    (
      [id, name, folio, client, typeId, place, value, status, due, owner],
      i,
    ) => {
      const order = recent.indexOf(id);
      items.push({
        id,
        kind: "case",
        name,
        folio,
        client,
        typeId,
        place,
        status,
        owner,
        tag: areaOf[typeId],
        value: money(value),
        at: order < 0 ? at("2026-12-01") - i : at("2027-01-12") - order,
        ...details[id],
      });
      if (due)
        items.push({
          id: "due-" + id,
          kind: "task",
          name: dueNames[id] ?? "Siguiente plazo · " + name,
          matter: id,
          date: due + "T12:00",
          status: "Pendiente",
          tag: "Plazo procesal",
          owner,
          confirmed: true,
          at: at("2026-12-01"),
        });
    },
  );
  for (const [id, name, folio, client, by, day] of archived)
    items.push({
      id,
      kind: "case",
      name,
      folio,
      client,
      archived: { by, at: at(day) },
      at: at("2026-01-01"),
    });
  agenda.forEach(([id, name, tag, owner, day, text, confirmed]) =>
    items.push({
      id,
      kind: "task",
      name,
      tag,
      owner,
      date: day + "T12:00",
      text,
      confirmed,
      status: "Pendiente",
      matter: "plaza",
      at: at("2027-01-06"),
    }),
  );
  work.forEach(([kind, name, owner, when, detail, matter, counts], i) => {
    const base = {
      id: i ? "w-" + i : "w-clausulas",
      name,
      owner,
      detail,
      matter,
      counts,
      at: when,
    };
    items.push(
      kind === "chat"
        ? { ...base, kind: "chat", messages: [] as Message[] }
        : { ...base, kind: "review" },
    );
  });
  for (const [id, name] of folders)
    items.push({
      id: id!,
      kind: "folder",
      name: name!,
      matter: "plaza",
      at: at("2026-03-02"),
    });
  for (const [id, name, parent, note, version, review, day, owner] of docs)
    items.push({
      id,
      kind: "doc",
      name,
      parent,
      note: note || undefined,
      review,
      owner,
      matter: "plaza",
      text: name,
      versions: Array.from({ length: version - 1 }, (_, v) => ({
        name,
        text: "",
        at: at("2026-12-01") + v,
      })),
      notes:
        id === "addendum"
          ? [1, 2, 3].map((n) => ({
              body: "Nota interna " + n,
              from: 0,
              to: 1,
              quote: "",
            }))
          : undefined,
      at: at(day),
    });
  activity.forEach(([day, time, owner, verb, object, text, topic], i) =>
    items.push({
      id: "e" + i,
      kind: "event",
      name: verb + " " + object,
      matter: "plaza",
      owner,
      verb,
      object,
      text,
      topic: (topic || undefined) as "agent",
      at: at(day, time),
    }),
  );
  const shares: [string, string, string, string, string, string][] = [
    [
      "s-ocupacion",
      "Addendum al arrendamiento de Plaza Reforma",
      "plaza",
      "5 de 8 puntos · enlace vence 7 feb",
      "2027-02-07",
      "Activo",
    ],
    [
      "s-addendum",
      "Entrega: Addendum 2026 (v3 publicada)",
      "plaza",
      "Vista el 9 ene · enlace vence 14 ene",
      "2027-01-14",
      "Completado",
    ],
    [
      "s-local",
      "Cuestionario sobre el estado del local",
      "plaza",
      "Sin respuesta · enlace venció 2 ene",
      "2027-01-02",
      "Activo",
    ],
    [
      "s-testimonial",
      "Declaración testimonial",
      "nordhaven",
      "Borrador pedido · enlace vence 19 ene",
      "2027-01-19",
      "Activo",
    ],
  ];
  shares.forEach(([id, name, matter, text, expires, status], i) =>
    items.push({
      id,
      kind: "share",
      name,
      matter,
      text,
      expires,
      status,
      recipient: "Rodrigo Mendoza",
      copies:
        id === "s-addendum"
          ? [
              {
                id: "addendum",
                kind: "doc",
                name: "Addendum 2026",
                versions: [
                  { name: "", text: "", at: 1 },
                  { name: "", text: "", at: 2 },
                ],
                text: "ADDENDUM al contrato de arrendamiento (ejemplo).",
                at: at("2027-01-08"),
              },
            ]
          : undefined,
      at: at("2027-01-08") - i,
    }),
  );
  sentRequest(items);
  return items;
}
