import { shareState } from "../matters/model";
import { tracks, baselineOf } from "../editor/tracked";
import type {
  Entity,
  EntityOf,
  Kind,
  Preferences,
  RichText,
  Version,
} from "../../contracts";
export type {
  EntityOf,
  Kind,
  Message,
  Note,
  Reply,
  Version,
} from "../../contracts";
type Keys<T> = T extends unknown ? keyof T : never;
type Loose<T> = T extends unknown
  ? T & { [K in Exclude<Keys<Entity>, keyof T>]?: never }
  : never;
/**
 * A record whose kind is not known yet. Any contract field can be read from it
 * and is `undefined` on the kinds that lack it. Writes are checked per kind.
 */
export type Item = Loose<Entity>;
type IsUnion<T, U = T> = T extends unknown
  ? [U] extends [T]
    ? false
    : true
  : never;
/** The strict contract entity for one kind, or loose records for several. */
export type ItemOf<K extends Kind> =
  IsUnion<K> extends true ? Extract<Item, { kind: K }> : EntityOf<K>;
export type DB = { items: Item[]; prefs: Preferences };
export const uid = () => crypto.randomUUID();
export const row = <K extends Kind>(
  kind: K,
  name: string,
  fields: Partial<Omit<ItemOf<K>, "kind">> = {},
) => ({ id: uid(), kind, name, at: Date.now(), ...fields }) as ItemOf<K>;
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
export const snapshot = (
  d: Pick<EntityOf<"doc">, "name" | "text" | "json" | "paper" | "parallel">,
  author: string,
  label?: string,
): Version => ({
  author,
  label: label?.trim() || undefined,
  name: d.name,
  text: d.text || "",
  json: d.json,
  ...(d.parallel && {
    parallel: d.parallel.json,
    parallelReview: d.parallel.review ?? 0,
  }),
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
/** What describes one text of a document and lies about any other. */
export const derived = {
  facts: undefined,
  redline: undefined,
  briefing: undefined,
  sheets: undefined,
  excerpt: undefined,
  outline: undefined,
  pageCount: undefined,
  pending: undefined,
  review: undefined,
};
/** `fields` plus the clearing of what the old text described. */
export function withoutStale(d: Item, fields: Partial<Item>): Partial<Item> {
  return d.kind === "doc" && "text" in fields && fields.text !== d.text
    ? ({ ...derived, ...fields } as Partial<Item>)
    : fields;
}
const textOf = (n: RichText): string =>
  n.text ?? (n.content ?? []).map(textOf).join(n.type === "doc" ? "\n" : "");
/**
 * Who may see what the firm keeps to itself: comments, versions, change authors
 * and agent reasons. This only hides them on screen: the server must strip
 * `notes` (and the rest) from documents it returns to guests and externals.
 */
export const seesInternal = (p: { guest?: string; external?: string }) =>
  !p.guest && p.external !== "Sí";

/** The only fields an outsider gets; a new field is hidden until listed. */
const outsiderFields = {
  case: ["id", "kind", "name", "at", "short", "owner", "folio"],
  doc: [
    ...["id", "kind", "name", "at", "matter", "docType", "type", "size"],
    ...["owner", "status", "stage", "language", "convention", "paper"],
  ],
  // No notes, linked documents or how a deadline was calculated.
  task: [
    ...["id", "kind", "name", "at", "matter", "date", "zone", "instant"],
    ...["series", "frequency", "owner", "tag", "status"],
  ],
} as const;
/** Read from the current text, so only theirs while nothing is pending. */
const currentText = [
  ...["text", "json", "file", "sheets", "excerpt", "outline", "pageCount"],
  ...["title", "detail", "note", "format"],
] as const;

const pick = (from: object, keys: readonly string[]) =>
  Object.fromEntries(
    keys
      .filter((k) => k in from)
      .map((k) => [k, (from as Record<string, unknown>)[k]]),
  );

/*
 * The one rule for people outside the firm. A link guest sees no task; an
 * external sees the confirmed tasks and deadlines of their matters. They see a
 * document only when it
 * was shared with them, and never anything pending in it (the agreed baseline,
 * or no text at all). Shared means, for a link guest, the copy inside an open
 * share (never the live document), and for an external, the matters their
 * member id is assigned to. No signal means not visible. The server must
 * enforce the same rule and field allowlist and derive identity from the
 * session: this client view is not the control.
 */

/** A document as an outsider may read it: listed fields only. */
export function shown<T extends Item | Entity>(
  p: { guest?: string; external?: string },
  d: T,
): T {
  if (seesInternal(p) || d.kind !== "doc") return d;
  const doc = d as EntityOf<"doc">;
  const tracked = (json?: RichText) => !!json && tracks(json);
  const pending =
    doc.baseline !== undefined ||
    tracked(doc.json) ||
    tracked(doc.parallel?.json) ||
    (doc.pending ?? 0) > 0 ||
    !!doc.redline?.length ||
    !!doc.conflicts?.length;
  const base = pending ? baselineOf(doc) : undefined;
  const agreed = base && !tracked(base.json) ? base : undefined;
  return {
    ...pick(doc, outsiderFields.doc),
    ...(!pending
      ? pick(doc, currentText)
      : agreed
        ? { text: agreed.text, json: agreed.json }
        : { stage: "review" }),
    // Only how many there are: that is the version number.
    versions: doc.versions?.map((v) => ({
      name: doc.name,
      text: "",
      at: v.at,
    })),
  } as T;
}

/**
 * What an outsider's screens are given: what was shared with them and its
 * matter, and for an external its dates. Every other kind, known or not, is not there.
 */
export function visible<T extends Item | Entity>(
  p: { guest?: string; external?: string; name?: string; email?: string },
  items: T[],
): T[] {
  if (seesInternal(p)) return items;
  const live = items.filter((d) => !d.trash);
  const members = live.filter((d) => d.kind === "member") as {
    id: string;
    name: string;
    email?: string;
  }[];
  // Matters store names today: one that two members share, or that nobody has,
  // is nobody's.
  const only = (found: { id: string }[]) =>
    found.length === 1 ? found[0]!.id : undefined;
  const me = only(
    members.filter((m) => (p.email ? m.email === p.email : m.name === p.name)),
  );
  const isMe = (entry?: string) =>
    !!me &&
    !!entry &&
    (entry === me || only(members.filter((m) => m.name === entry)) === me);
  const matters = new Set(
    (live.filter((d) => d.kind === "case") as EntityOf<"case">[])
      .filter((m) =>
        p.guest
          ? m.id === p.guest
          : [m.owner, ...(m.team ?? []), ...(m.readers ?? [])].some(isMe),
      )
      .map((m) => m.id),
  );
  // A link guest gets what the share copied. There is no code to enter in here,
  // so a share that asks for one stays shut: only the portal can satisfy it. A
  // share with a link secret asks for one even if it does not say so.
  const today = day();
  const shares = (
    live.filter((d) => d.kind === "share") as EntityOf<"share">[]
  ).filter(
    (s) =>
      s.matter === p.guest &&
      !s.pin &&
      !s.requiresCode &&
      !s.token &&
      shareState(s, today) === "open",
  );
  return live.flatMap((d) => {
    if (d.kind === "case")
      return matters.has(d.id) ? [pick(d, outsiderFields.case) as T] : [];
    if (d.kind === "task") {
      const task = d as EntityOf<"task">;
      // A date nobody confirmed is pending, so it is not theirs yet.
      return !p.guest &&
        task.confirmed !== false &&
        task.matter &&
        matters.has(task.matter)
        ? [pick(task, outsiderFields.task) as T]
        : [];
    }
    if (d.kind !== "doc") return [];
    const doc = d as EntityOf<"doc">;
    if (doc.type === "agent-report" || doc.tag === "Seguimiento") return [];
    if (!p.guest)
      return doc.matter && matters.has(doc.matter) ? [shown(p, d)] : [];
    if (doc.matter !== p.guest) return [];
    const copy = shares
      .flatMap((s) => (s.ids?.includes(doc.id) ? (s.copies ?? []) : []))
      .filter((c) => c.id === doc.id)
      .sort((a, b) => b.at - a.at)[0];
    return copy
      ? [
          {
            id: doc.id,
            kind: "doc",
            name: copy.name,
            matter: doc.matter,
            text: copy.text,
            at: copy.at,
          } as T,
        ]
      : [];
  });
}

/** A new first text leaves an untouched second column to be checked. */
export function stale<T extends Item | Entity>(
  before: Item | undefined,
  next: T,
): T {
  if (before?.kind !== "doc" || next.kind !== "doc") return next;
  const same = (a: unknown, b: unknown) =>
    JSON.stringify(a) === JSON.stringify(b);
  if (
    !next.parallel ||
    !same(before.parallel, next.parallel) ||
    (same(before.json, next.json) && before.text === next.text)
  )
    return next;
  return { ...next, parallel: { ...next.parallel, review: 1 } };
}

export function publish(items: Item[], share: Pick<Item, "matter" | "ids">) {
  return items
    .filter(
      (d) =>
        d.kind === "doc" &&
        d.tag !== "Seguimiento" &&
        !(d.json && tracks(d.json)) &&
        !d.conflicts?.length &&
        !(d.parallel && tracks(d.parallel.json)) &&
        d.parallel?.review === undefined &&
        !d.trash &&
        d.matter === share.matter &&
        share.ids?.includes(d.id),
    )
    .map((d) =>
      row("doc", d.name, {
        id: d.id,
        // Both languages go out; `parallel` is a text of its own.
        text: d.parallel
          ? [d.text, textOf(d.parallel.json)].join("\n")
          : d.text,
        at: d.at,
      }),
    );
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
      memory: true,
      at,
    });
    add("doc", docs[i] + ".docx", {
      id: "doc" + i,
      matter,
      text: docs[i] + "\n" + texts[i],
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

/** A label is metadata: it never moves the "Modificado" date. */
export const keepsDate = (fields: object) =>
  Object.keys(fields).join() === "tags";
