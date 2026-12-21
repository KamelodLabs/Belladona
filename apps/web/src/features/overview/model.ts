import type { Paper } from "./paper";
import type { JSONContent } from "@tiptap/core";

export type Kind =
  | "case"
  | "client"
  | "doc"
  | "folder"
  | "chat"
  | "task"
  | "tool"
  | "template"
  | "form"
  | "guide"
  | "flow"
  | "review"
  | "share"
  | "delivery"
  | "member"
  | "event";
export type Version = {
  paper?: Paper;
  author?: string;
  label?: string;
  name: string;
  text: string;
  json?: JSONContent;
  at: number;
};
export type Message = {
  recipe?: string;
  scope?: string;
  job?: string;
  tasks?: string[];
  recall?: string[];
  ui?: import("./planner").Presentation;
  key?: string;
  steps?: string[];
  artifact?: string;
  q: string;
  a: string;
  source?: string;
  quote?: string;
  revision?: number;
  sourceText?: string;
};
export type Reply = { body: string; author?: string; at?: number };
export type Note = Reply & {
  from: number;
  to: number;
  quote: string;
  detached?: boolean;
  change?: boolean;
  done?: string;
  replies?: (Reply | string)[];
};
export type Item = {
  paper?: Paper;
  id: string;
  kind: Kind;
  name: string;
  at: number;
  matter?: string;
  client?: string;
  tag?: string;
  folio?: string;
  text?: string;
  status?: string;
  star?: boolean;
  trash?: boolean;
  email?: string;
  phone?: string;
  date?: string;
  zone?: string;
  instant?: number;
  series?: string;
  frequency?: string;
  owner?: string;
  place?: string;
  memory?: boolean;
  access?: string;
  parent?: string;
  file?: string;
  size?: number;
  versions?: Version[];
  json?: JSONContent;
  messages?: Message[];
  notes?: Note[];
  ids?: string[];
  columns?: string[];
  cells?: Record<string, string>;
  checked?: string[];
  format?: string;
  expires?: string;
  download?: boolean;
  upload?: boolean;
  questions?: string;
  summary?: string;
  pin?: string;
  refs?: string[];
  recipient?: string;
  copies?: Item[];
  review?: string;
  type?: string;
  deadline?: string;
};
export type DB = { items: Item[]; prefs: Record<string, string> };
export const uid = () => crypto.randomUUID();
export const row = (
  kind: Kind,
  name: string,
  fields: Partial<Item> = {},
): Item => ({ id: uid(), kind, name, at: Date.now(), ...fields });
export function day(offset = 0, d = new Date()) {
  const date = new Date(d);
  date.setDate(date.getDate() + offset);
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}
export const dateLabel = (d?: string | number) =>
  d
    ? new Date(
        typeof d === "string" && d.length === 10 ? d + "T12:00" : d,
      ).toLocaleDateString("es-MX", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "—";
export const fold = (s = "") =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
export function matchesRecord(
  query: string,
  item: Item,
  linked?: Item,
  extra: (string | undefined)[] = [],
) {
  const client =
    item.kind === "case" &&
    linked?.kind === "client" &&
    !linked.trash &&
    linked.id === item.client
      ? linked
      : undefined;
  const key = fold(query.trim());
  const fields = [
    item.name,
    item.folio,
    item.tag,
    item.owner,
    item.place,
    item.email,
    item.phone,
    client?.name,
    client?.email,
    client?.phone,
    ...extra,
  ];
  if (fold(fields.join(" ")).includes(key)) return true;
  const digits = key.replace(/\D/g, "");
  return (
    !!digits &&
    /^[+\d\s().-]+$/.test(key) &&
    [item.phone, client?.phone].some((phone) =>
      phone?.replace(/\D/g, "").includes(digits),
    )
  );
}
export const lines = (text = "") =>
  text
    .split("\n")
    .map((x) => x.trim())
    .filter(Boolean);
export const snapshot = (d: Item, author: string, label?: string): Version => ({
  author,
  label: label?.trim() || undefined,
  name: d.name,
  text: d.text || "",
  json: d.json,
  paper: d.paper,
  at: Date.now(),
});
export const linkStatus = (d?: Item) =>
  !d
    ? "Inválido"
    : d.status === "Revocado"
      ? "Revocado"
      : d.expires && d.expires < day()
        ? "Caducado"
        : d.status || "Activo";
export function caseCopy(doc: Item, matter: string) {
  // A new case receives the selected document, never its internal work history.
  return row("doc", doc.name, {
    matter,
    text: doc.text,
    json: doc.json,
    file: doc.file,
    size: doc.size,
    status: doc.file && !doc.json ? "Original" : "Borrador",
  });
}
export function publish(items: Item[], share: Pick<Item, "matter" | "ids">) {
  return items
    .filter(
      (d) =>
        d.kind === "doc" &&
        d.tag !== "Seguimiento" &&
        !d.trash &&
        d.matter === share.matter &&
        share.ids?.includes(d.id),
    )
    .map((d) => row("doc", d.name, { id: d.id, text: d.text, at: d.at }));
}
export function seed(): DB {
  const items: Item[] = [];
  const add = (kind: Kind, name: string, fields: Partial<Item> = {}) =>
    items.push(row(kind, name, fields));
  const clients = [
    "Constructora del Norte",
    "Elena Morales",
    "Clínica San Mateo",
    "Luis Torres",
    "Grupo Vial",
  ];
  const titles = [
    "Contrato de suministro",
    "Sucesión intestamentaria",
    "Amparo indirecto",
    "Rescisión laboral",
    "Arrendamiento comercial",
  ];
  const tags = ["Mercantil", "Familiar", "Constitucional", "Laboral", "Civil"];
  const docs = [
    "Contrato de suministro",
    "Inventario de bienes",
    "Escrito de amparo",
    "Convenio laboral",
    "Arrendamiento de oficinas",
  ];
  const deadlines = [
    "Contestar vista sobre pericial",
    "Audiencia de herederos",
    "Presentar alegatos",
    "Conciliación laboral",
    "Revisar renovación",
  ];
  const texts = [
    "PRIMERA. Objeto\nEl proveedor entregará materiales a Constructora del Norte en Monterrey.\nSEGUNDA. Vigencia\nEl contrato tendrá una vigencia de doce meses desde el 1 de marzo de 2026.\nTERCERA. Renovación\nLa renovación será automática salvo aviso por escrito con 30 días de anticipación.\nCUARTA. Penalización\nEl incumplimiento genera una penalización del 12 % del importe.\nQUINTA. Jurisdicción\nLas partes se someten a los tribunales de Nuevo León.\nSEXTA. Firma\nLas partes firmaron el 1 de marzo de 2026.",
    "Bienes declarados\nVivienda en Puebla y dos cuentas bancarias.\nPendientes\nFalta incorporar el avalúo del inmueble.",
    "Acto reclamado\nSuspensión de la licencia sanitaria.\nPetición\nSe solicita la suspensión provisional del acto.",
    "Antecedentes\nLas partes reconocen la relación laboral desde 2020.\nAcuerdo\nLa empresa cubrirá la liquidación en una sola exhibición.",
    "Vigencia de 24 meses.\nRenovación mediante acuerdo expreso.\nPenalización del 5 % por demora.\nJurisdicción de la Ciudad de México.",
  ];
  clients.forEach((name, i) => {
    const matter = "exp" + i,
      client = "cli" + i,
      at = Date.now() - (i + 1) * 3600000;
    add("client", name, {
      id: client,
      email: "contacto" + i + "@example.test",
      tag: i === 1 || i === 3 ? "Persona física" : "Persona moral",
      at,
    });
    add("case", titles[i], {
      id: matter,
      client,
      folio: "EXP-2026/0" + [418, 382, 509, 294, 522][i],
      tag: tags[i],
      owner: i % 2 ? "Diego Ruiz" : "Ana Torres",
      status: [
        "En revisión",
        "Audiencia",
        "Pruebas",
        "Negociación",
        "En revisión",
      ][i],
      place: ["Monterrey", "Puebla", "Guadalajara", "Monterrey", "CDMX"][i],
      text: texts[i].split("\n")[1],
      star: i === 0,
      memory: true,
      at,
    });
    add("doc", docs[i] + ".docx", {
      id: "doc" + i,
      matter,
      text: docs[i] + "\n" + texts[i],
      star: i === 0,
      at,
      versions: i
        ? []
        : [
            {
              name: docs[i] + ".docx",
              text:
                docs[i] +
                "\n" +
                texts[i].replace("30 días", "60 días").replace("12 %", "5 %"),
              at: at - 86400000,
            },
          ],
    });
    add("task", deadlines[i], {
      matter,
      date: day([1, 0, 3, 6, 9][i]) + "T" + (i ? "12:30" : "14:00"),
      tag: i % 2 ? "Audiencia" : "Término",
      status: i === 2 ? "En curso" : "Pendiente",
      owner: "Ana Torres",
    });
  });
  add("doc", "Anexo de condiciones.docx", {
    matter: "exp0",
    id: "annex",
    text: "Anexo de condiciones\nPlazo de entrega de 15 días.\nPenalización máxima del 5 %.\nRenovación por convenio escrito.\nJurisdicción de Nuevo León.",
  });
  add("chat", "Condiciones de renovación", {
    id: "recent",
    matter: "exp0",
    ids: ["doc0"],
    messages: [
      {
        q: "¿Cómo se renueva el suministro?",
        a: "La renovación es automática. Para evitarla debe enviarse aviso por escrito con 30 días de anticipación.",
        source: "doc0",
        quote:
          "La renovación será automática salvo aviso por escrito con 30 días de anticipación.",
      },
    ],
  });
  add("template", "Escrito inicial", {
    text: "C. JUEZ DE {{jurisdicción}}\nExpediente {{folio}}\n\n{{cliente}}, por mi propio derecho, comparezco para exponer\n\nI. HECHOS\n{{hechos}}\n\nII. PETICIONES\nSolicito se tenga por presentado este escrito.\n\nPROTESTO LO NECESARIO\n{{cliente}}",
  });
  add("form", "Datos del asunto", {
    text: "¿Qué sucedió?\n¿Cuándo ocurrió?\n¿Qué documentación tiene?",
  });
  add("guide", "Contratos de suministro", {
    tag: "Mercantil",
    text: "Penalización | Máximo 5 % | Negociar hasta 10 % | Escalar si supera el 10 %\nRenovación | Expresa | Aviso de 60 días | Evitar renovación automática\nJurisdicción | Nuevo León | Previa autorización | Consultar al socio",
    owner: "Comprador",
    place: "México",
  });
  [
    "Resumir expediente",
    "Preparar cronología",
    "Revisar contrato",
    "Extraer obligaciones",
    "Preparar escrito",
    "Investigar fundamentos",
  ].forEach((n, i) =>
    add("tool", n, {
      tag: i === 3 ? "Tabular" : i === 4 ? "Redacción" : "Asistente",
      text:
        i === 3
          ? "Vigencia\nRenovación\nPenalización\nJurisdicción"
          : n + " con referencias documentales",
      place: "México",
      format: "Español",
      star: [0, 2, 4].includes(i),
    }),
  );
  add("flow", "Revisión de contrato", {
    text: "Resumir expediente\nRevisar contrato\nExtraer obligaciones",
  });
  add("member", "Ana Torres", {
    tag: "Propietario",
    email: "ana@example.test",
  });
  add("member", "Diego Ruiz", { tag: "Editor", email: "diego@example.test" });
  return {
    items,
    prefs: {
      name: "Ana Torres",
      firm: "Torres Legal",
      role: "Propietario",
      theme: "light",
      density: "standard",
      memory: "Sí",
      email: "ana@example.test",
    },
  };
}
export function extract(text: string, label: string) {
  const key = fold(label)
    .split(/[ |·:]/)[0]
    .slice(0, 6);
  const all = lines(text);
  const i = all.findIndex((l) => fold(l).includes(key));
  return i < 0
    ? "Sin evidencia"
    : /^(PRIMERA|SEGUNDA|TERCERA|CUARTA|QUINTA|SEXTA|[IVX]+|[0-9]+)\./.test(
          all[i],
        ) &&
        all[i].length < 50 &&
        all[i + 1]
      ? all[i + 1]
      : all[i];
}
export function evaluate(rule: string, quote: string) {
  if (quote === "Sin evidencia") return "Ausente";
  const pct = Number(quote.match(/([\d.]+)\s*%/)?.[1]);
  const limit = rule.match(/([\d.]+)\s*%/g)?.map((x) => parseFloat(x));
  if (limit && pct)
    return pct > Math.max(...limit)
      ? "Inaceptable"
      : pct > limit[0]
        ? "Negociar"
        : "Aceptable";
  return "Requiere revisión";
}
export const dataKey = "galeeuz-workspace-v1";

export const stages = [
  "En revisión",
  "Negociación",
  "Pruebas",
  "Audiencia",
  "Sentencia",
  "Cerrado",
];
