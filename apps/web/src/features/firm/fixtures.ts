/**
 * The sample firm of the design, marked as example data. Only `import type`
 * here so the visual checks can read it with Node.
 */
import type {
  Deviation,
  FirmData,
  FirmMember,
  Playbook,
  Rule,
  FirmTemplate,
} from "../../contracts";

const at = (stamp: string) => new Date(stamp + ":00").getTime();

const member = (
  id: string,
  name: string,
  email: string,
  values: Partial<FirmMember>,
): FirmMember => ({
  id,
  name,
  email,
  role: "admin",
  external: false,
  billing: false,
  ceiling: 50,
  matters: 14,
  lastSeen: "",
  barriers: [],
  access: [],
  ...values,
});

const topics = [
  "Vigencia",
  "Renta e incrementos",
  "Preaviso de terminación",
  "Pena convencional",
  "Cesión y subarrendamiento",
  "Garantías",
  "Jurisdicción",
];
const plain = (topic: string, i: number): Rule => ({
  id: "r" + (i + 1),
  topic,
  about: "Posición del despacho sobre " + topic.toLowerCase() + ".",
  standard: { text: "[texto de ejemplo]", why: "[texto de ejemplo]" },
  fallbacks: [],
  unacceptable: { text: "[texto de ejemplo]", why: "[texto de ejemplo]" },
  approver: "Socia responsable del expediente",
});
const notice: Rule = {
  id: "r3",
  topic: "Preaviso de terminación",
  about:
    "Plazo y forma del aviso de terminación en locales comerciales. Se evalúa desde nuestra parte: el mínimo de noventa días protege al arrendatario frente al aviso del arrendador.",
  standard: {
    text: "El arrendador solo podrá dar por terminado el contrato mediante aviso por escrito con al menos noventa días naturales de anticipación y acuse de recibo. El aviso del arrendatario no podrá exceder de sesenta días naturales.",
    why: "Noventa días del arrendador dan tiempo a nuestro cliente para reubicar su operación.",
  },
  fallbacks: [
    {
      text: "El aviso del arrendador podrá entregarse por correo electrónico certificado, seguido del escrito con acuse de recibo, conservando los noventa días naturales.",
      why: "Mantiene el mínimo de noventa días; solo flexibiliza la forma de entrega.",
    },
  ],
  unacceptable: {
    text: "El arrendador podrá dar por terminado el contrato en cualquier momento, con aviso de treinta días naturales o sin aviso previo.",
    why: "Treinta días no permiten reubicar un local comercial y la terminación unilateral deja al cliente sin certeza.",
  },
  approver: "Socia responsable del expediente",
  accepted: "Aviso del arrendador aceptado",
};
const lease = topics.map((t, i) => (i === 2 ? notice : plain(t, i)));

const deviation = (
  i: number,
  rule: string,
  date: string,
  matter: string,
  accepted: string,
  by: string,
): Deviation => ({ id: "d" + i, rule, date, matter, accepted, by });
const gave = "75 días · pena de 1 mes";

const book = (
  id: string,
  name: string,
  area: string,
  party: string,
  law: string,
  count: number,
  updated: string,
  owner: string,
  values: Partial<Playbook> = {},
): Playbook => ({
  id,
  name,
  area,
  party,
  law,
  owner,
  version: 1,
  updated,
  publishedBy: owner,
  tested: 0,
  rules: Array.from({ length: count }, (_, i) => plain(`Regla ${i + 1}`, i)),
  deviations: [],
  proposals: [],
  ...values,
});

const playbooks: Playbook[] = [
  book(
    "pb-arrendamiento",
    "Arrendamiento comercial",
    "Mercantil",
    "Arrendatario",
    "México · CDMX",
    0,
    "2027-01-12",
    "ms",
    {
      version: 6,
      tested: 14,
      nonNegotiable:
        "Sin garantía personal: ni fiador ni obligado solidario del arrendatario. No admite desviación ni aprobación.",
      rules: lease,
      deviations: [
        deviation(1, "r3", "2026-12-04", "Local comercial Polanco", gave, "ms"),
        deviation(2, "r3", "2026-10-19", "Oficinas Santa Fe", gave, "ms"),
        deviation(3, "r3", "2026-09-02", "Bodega Vallejo", gave, "di"),
        deviation(
          4,
          "r3",
          "2026-05-11",
          "Plaza comercial Satélite",
          gave,
          "ms",
        ),
        deviation(5, "r3", "2026-02-23", "Consultorios Del Valle", gave, "ms"),
        deviation(
          6,
          "r4",
          "2026-11-15",
          "Local comercial Polanco",
          "Pena de 2.5 meses",
          "ms",
        ),
        deviation(
          7,
          "r6",
          "2026-08-07",
          "Bodega Vallejo",
          "Depósito de 3 meses",
          "di",
        ),
        deviation(
          8,
          "r5",
          "2026-03-30",
          "Oficinas Santa Fe",
          "Subarriendo sin aviso",
          "ms",
        ),
      ],
      proposals: [
        {
          id: "p1",
          rule: "r3",
          before:
            "No existe. Hoy 75 días es una desviación que requiere aprobación.",
          after:
            "El arrendador podrá dar por terminado el contrato con aviso escrito de al menos setenta y cinco días naturales, siempre que la pena convencional a cargo del arrendatario no exceda un mes de renta.",
          label: "aviso de 75 días",
          why: "Se aceptó cinco veces entre febrero y diciembre de 2026, siempre con la misma contraprestación.",
          count: 5,
          state: "pending",
        },
      ],
    },
  ),
  book(
    "pb-nda",
    "Confidencialidad (NDA)",
    "Mercantil",
    "Cualquiera",
    "Cualquiera",
    6,
    "2026-12-02",
    "fr",
  ),
  book(
    "pb-laboral",
    "Contrato laboral",
    "Laboral",
    "Empleador",
    "Colombia",
    9,
    "2026-10-30",
    "di",
  ),
  book(
    "pb-spa",
    "Compraventa de acciones (SPA)",
    "Corporativo",
    "Comprador",
    "Inglaterra y Gales",
    16,
    "2026-11-14",
    "ms",
  ),
  book(
    "pb-servicios",
    "Prestación de servicios",
    "Corporativo",
    "Prestador",
    "España",
    11,
    "2026-12-18",
    "ms",
  ),
  book(
    "pb-marca",
    "Licencia de marca",
    "Propiedad intelectual",
    "Licenciante",
    "Unión Europea",
    8,
    "2026-11-06",
    "fr",
  ),
];

const template = (
  id: string,
  name: string,
  area: string,
  law: string,
  languages: string,
  lastUsed: string,
  values: Partial<FirmTemplate> = {},
): FirmTemplate => ({
  id,
  name,
  type: "Contrato",
  area,
  law,
  languages,
  lastUsed,
  version: 1,
  body: "[texto de ejemplo]",
  questions: [],
  ...values,
});
const ask = (text: string, type = "Texto") => ({ text, type });
const templates: FirmTemplate[] = [
  template(
    "t-lease",
    "Arrendamiento comercial",
    "Mercantil",
    "México · CDMX",
    "ES",
    "2027-01-11",
    {
      version: 3,
      body: "CONTRATO DE ARRENDAMIENTO\nQue celebran {{arrendador}} como arrendador, y {{arrendatario}} como arrendatario, respecto del inmueble ubicado en {{domicilio}}.\nPRIMERA. La vigencia será de {{plazo en meses}} contados a partir del {{fecha de inicio}}.\nSEGUNDA. La renta mensual será de {{renta mensual}} más IVA, pagadera los primeros cinco días de cada mes.\nTERCERA. El preaviso de terminación será de {{días de preaviso}} naturales.",
      questions: [
        ask("¿Quién es el arrendador?"),
        ask("¿Quién es el arrendatario?"),
        ask("¿Cuál es el domicilio del inmueble?"),
        ask("¿Cuántos meses durará el contrato?", "Número"),
        ask("¿En qué fecha inicia?", "Fecha"),
        ask("¿Cuál es la renta mensual sin IVA?", "Moneda"),
        ask("¿De cuántos días es el preaviso?", "Número"),
        ask("¿Qué depósito se entrega?", "Moneda"),
        ask("¿Qué uso tendrá el inmueble?"),
        ask("¿Cuál es el incremento anual?"),
        ask("¿Qué tribunales conocen?"),
        ask("¿En qué fecha se firma?", "Fecha"),
      ],
    },
  ),
  template("t-poder", "Carta poder", "Civil", "México", "ES", "2027-01-09"),
  template(
    "t-nda",
    "NDA bilateral",
    "Mercantil",
    "Cualquiera",
    "ES · EN",
    "2026-12-18",
  ),
  template(
    "t-spa",
    "Share purchase agreement",
    "Corporativo",
    "Inglaterra y Gales",
    "EN",
    "2026-12-12",
  ),
  template(
    "t-servicios",
    "Contrato de servicios",
    "Corporativo",
    "España",
    "ES",
    "2026-11-27",
  ),
  template(
    "t-despido",
    "Carta de despido",
    "Laboral",
    "Colombia",
    "ES",
    "2026-11-10",
  ),
  template(
    "t-arbitraje",
    "Request for arbitration",
    "Arbitraje",
    "CCI · cualquiera",
    "EN",
    "2026-11-04",
  ),
  template(
    "t-marca",
    "Oposición a marca",
    "Prop. intelectual",
    "UE · EUIPO",
    "EN · ES",
    "2026-10-21",
  ),
];

export const jobs: FirmData["jobs"] = [
  {
    id: "j1",
    name: "Vigilar acuerdos del expediente 1184/2026",
    about:
      "Revisa el boletín judicial cada día hábil a las 8:00 y avisa si hay un acuerdo nuevo.",
    scope: "Altavista vs. Comercial Nébula",
    next: "13 ene, 8:00",
    paused: false,
    result: "Sin acuerdos nuevos · hoy 8:00",
    tone: "quiet",
  },
  {
    id: "j2",
    name: "Resumen semanal de plazos",
    about: "Cada lunes a las 7:30 reúne los plazos de los próximos 14 días.",
    scope: "Todo el despacho",
    next: "18 ene, 7:30",
    paused: false,
    result: "Omitido: límite semanal",
    tone: "skipped",
  },
  {
    id: "j3",
    name: "Avisar vencimiento de la póliza de fianza",
    about: "Cada día compara la vigencia de la póliza con la fecha de hoy.",
    scope: "Arrendamiento Plaza Reforma",
    next: "13 ene, 9:00",
    paused: false,
    result: "Vence en 61 días · hoy 9:00",
    tone: "warning",
  },
  {
    id: "j4",
    name: "Revisar documentos que entrega el cliente",
    about: "Cada tarde lee lo nuevo de la solicitud y marca lo que falta.",
    scope: "Servicios Lumbre",
    next: "13 ene, 18:00",
    paused: false,
    result: "No se pudo leer 1 archivo · ayer 18:00",
    tone: "problem",
  },
  {
    id: "j5",
    name: "Seguimiento de la audiencia incidental",
    about: "Cada viernes revisa fechas de audiencia en el expediente.",
    scope: "Amparo indirecto 412/2026",
    next: "En pausa",
    paused: true,
    result: "Sin cambios · 18 dic 2026",
    tone: "quiet",
  },
];

type Line = [
  stamp: string,
  who: string,
  role: string,
  verb: string,
  object: string,
  matter: string,
  note?: string,
];
const plaza = "Arrendamiento Plaza Reforma";
const nebula = "Altavista vs. Comercial Nébula";
const kept = "No salió del expediente";
const kinds: Record<string, string> = {
  Agente: "Agente",
  "Vigilancia programada": "Agente",
};
const section = (title: string, ...rows: [string, string][]) => ({
  title,
  rows: rows.map(([label, value]) => ({ label, value })),
});
// Example detail of the one agent run the frame opens.
const sample = [
  section(
    "Ejecución",
    ["Identificador", "run-2027-0112-10-40-7F3A"],
    ["Inicio y duración", "12 ene 2027, 10:40 · 41 s"],
    ["Derecho aplicado", "México · Ciudad de México"],
    ["Alcance", "Solo exp. 2026-0148"],
  ),
  section(
    "Datos",
    ["Región de procesamiento", "América del Norte"],
    ["Retención del registro", "10 años"],
    ["Retención por el proveedor", "No conserva el contenido"],
  ),
  section(
    "Herramientas usadas",
    ["Buscar en el expediente", "3 consultas"],
    ["Leer documento", "2 lecturas"],
    ["Redactar correo", "1 borrador, sin enviar"],
  ),
  section(
    "Documentos leídos",
    ["Addendum 2026.docx (v4)", "6 págs."],
    ["Contrato de arrendamiento Plaza Reforma.pdf", "18 págs."],
  ),
];
// Oldest first: the log only grows.
const log: Line[] = [
  [
    "2027-01-11T12:16",
    "Mariana Solís",
    "",
    "agregó una barrera de acceso a",
    "Luis Carranza",
    "Amparo indirecto 412/2026",
  ],
  [
    "2027-01-11T17:15",
    "Rodrigo Mendoza",
    "cliente · portal",
    "entregó 3 archivos en",
    "Solicitud de documentos",
    plaza,
  ],
  [
    "2027-01-11T18:04",
    "Lectura de documentos",
    "automática, para Fernanda Rueda",
    "no pudo leer",
    "Acta de entrega 2019.pdf",
    plaza,
    "Lectura de archivo, sin derecho aplicado · " + kept,
  ],
  [
    "2027-01-12T08:00",
    "Vigilancia programada",
    "para Diego Ibarra",
    "consultó el boletín judicial de",
    "juicio 1184/2026",
    nebula,
    "Derecho aplicado: México · federal y CDMX · " + kept,
  ],
  [
    "2027-01-12T08:55",
    "Luis Carranza",
    "",
    "abrió",
    "Carta de terminación.pdf",
    plaza,
  ],
  [
    "2027-01-12T09:00",
    "Vigilancia programada",
    "para Mariana Solís",
    "comprobó la vigencia de",
    "Póliza de fianza.pdf",
    plaza,
    "Derecho aplicado: ninguno, solo documentos · " + kept,
  ],
  [
    "2027-01-12T09:12",
    "Diego Ibarra",
    "",
    "cambió el plazo",
    "Contestación de demanda",
    nebula,
  ],
  [
    "2027-01-12T10:30",
    "Mariana Solís",
    "",
    "subió la v4 de la contraparte:",
    "Addendum 2026.docx (v4)",
    plaza,
  ],
  [
    "2027-01-12T10:40",
    "Agente",
    "a solicitud de Mariana Solís",
    "preparó el correo para",
    "Rodrigo Mendoza",
    plaza,
    "Derecho aplicado: México · Ciudad de México · " + kept,
  ],
];

export function firmCanon(): FirmData {
  return {
    name: "Ibarra & Solís Abogados",
    taxId: "ISA150312KB4",
    phone: "55 5207 4419",
    address: "Paseo de la Reforma 265, piso 9, Cuauhtémoc, 06500, CDMX",
    zone: "Ciudad de México (UTC−6)",
    retention: "10 años",
    language: "es-MX",
    domain: "ibarrasolis.mx",
    autonomy: "ask",
    ownerId: "ms",
    members: [
      member("ms", "Mariana Solís", "msolis@ibarrasolis.mx", {
        title: "Socia",
        lastSeen: "Ahora",
      }),
      member("di", "Diego Ibarra", "dibarra@ibarrasolis.mx", {
        title: "Socio",
        billing: true,
        lastSeen: "Hoy, 9:12",
      }),
      member("fr", "Fernanda Rueda", "frueda@ibarrasolis.mx", {
        title: "Asociada",
        role: "member",
        ceiling: 40,
        matters: 11,
        lastSeen: "Ayer, 19:40",
      }),
      member("lc", "Luis Carranza", "lcarranza@ibarrasolis.mx", {
        title: "Pasante",
        role: "restricted",
        matters: 4,
        lastSeen: "Hoy, 8:55",
        barriers: [
          {
            matter: "Amparo indirecto 412/2026",
            reason: "Conflicto de interés",
            since: "2027-01-11",
          },
          {
            matter: "Laboral Ortega Ruiz",
            reason: "Datos sensibles",
            since: "2026-11-18",
          },
        ],
        access: [
          { matter: plaza, write: true },
          { matter: nebula, write: false },
          { matter: "Servicios Lumbre", write: true },
          { matter: "Constitución Grupo Vértice", write: false },
        ],
      }),
      member("jo", "Julián Ocampo", "julian@ocampoperitos.mx", {
        role: "restricted",
        external: true,
        matters: 1,
        lastSeen: "Pendiente",
      }),
    ],
    invitations: [],
    playbooks,
    templates,
    jobs,
    areas: [
      "Mercantil",
      "Civil",
      "Corporativo",
      "Laboral",
      "Fiscal",
      "Propiedad intelectual",
      "Constitucional",
      "Administrativo y regulatorio",
      "Litigio",
      "Arbitraje",
      "Familia",
      "Inmobiliario",
    ],
    archivedAreas: ["Agrario"],
    renamedAreas: [
      { from: "Litigio mercantil", to: "Litigio" },
      { from: "Prop. intelectual", to: "Propiedad intelectual" },
    ],
    rules: [],
    audit: log.map(([stamp, who, role, verb, object, matter, note], i) => ({
      id: "a" + i,
      by: who === "Agente" ? "agent" : "sample",
      who,
      ...(role && { role }),
      at: at(stamp),
      verb,
      object,
      matter,
      ...(note && { note }),
      kind:
        kinds[who] ??
        (verb.includes("barrera")
          ? "Acceso"
          : verb.includes("plazo")
            ? "Plazos"
            : "Documentos"),
      ...(who === "Agente" && { run: sample }),
    })),
  };
}
