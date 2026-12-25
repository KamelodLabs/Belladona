/**
 * Every rule about who may do what in a firm, and the only way its record
 * changes. A change that is not allowed throws and nothing is written.
 *
 * These are client checks. The server repeats every one of them, decides who is
 * asking from the session and writes the audit log itself.
 */
import type {
  FirmData,
  FirmMember,
  Playbook,
  Position,
  Role,
  Rule,
  FirmTemplate,
} from "../../contracts";

export class FirmError extends Error {}
const deny = (message = "No tienes permiso para hacer esto."): never => {
  throw new FirmError(message);
};

const day = 86400000;

export const roleLabel = (data: FirmData, m: FirmMember) =>
  m.id === data.ownerId
    ? "Propietario"
    : { admin: "Administrador", member: "Miembro", restricted: "Restringido" }[
        m.role
      ];

/**
 * The person behind a session. Only the stable member id counts: a name or an
 * address typed somewhere never identifies anyone. The server repeats this.
 */
export function actorOf(
  data: FirmData,
  session: Record<string, string | undefined>,
): FirmMember | undefined {
  if (session.guest || session.role === "Lector") return;
  const found = data.members.find((m) => m.id === session.memberId);
  return found && session.external === "Sí"
    ? { ...found, external: true }
    : found;
}

export const isOwner = (data: FirmData, m?: FirmMember) =>
  !!m && !m.external && m.id === data.ownerId;
/** Owner or administrator, from inside the firm. The server repeats it. */
export const isAdmin = (data: FirmData, m?: FirmMember) =>
  !!m && !m.external && (m.id === data.ownerId || m.role === "admin");
/** The owner always can buy; an administrator only with the permission. */
export const canBuy = (data: FirmData, m?: FirmMember) =>
  isAdmin(data, m) && (m!.id === data.ownerId || m!.billing);
export const canDraft = (data: FirmData, m?: FirmMember) =>
  !!m && !m.external && (isAdmin(data, m) || m.role === "member");

export const actions = [
  ["client", "Enviar al cliente"],
  ["counterpart", "Enviar a la contraparte"],
  ["playbook", "Cambiar un playbook"],
  ["deadline", "Confirmar un plazo"],
  ["share", "Compartir un expediente"],
  ["buy", "Comprar un restablecimiento"],
] as const;
export type Action = (typeof actions)[number][0];
export type Authority = "confirm" | "ask" | "none";

const matrix: Record<Action, [Authority, Authority, Authority]> = {
  client: ["confirm", "confirm", "ask"],
  counterpart: ["confirm", "ask", "none"],
  playbook: ["confirm", "ask", "none"],
  deadline: ["confirm", "confirm", "ask"],
  share: ["confirm", "ask", "none"],
  buy: ["confirm", "ask", "ask"],
};
export const roles: Role[] = ["admin", "member", "restricted"];
export const roleAuthority = (role: Role, action: Action) =>
  matrix[action][roles.indexOf(role)]!;

/** What this person may do with an action. The server repeats it. */
export function authority(
  data: FirmData,
  m: FirmMember,
  action: Action,
): Authority {
  // Externals confirm nothing, whatever role they hold.
  if (m.external) {
    const own = roleAuthority("restricted", action);
    return own === "confirm" ? "ask" : own;
  }
  if (action === "buy") return canBuy(data, m) ? "confirm" : "ask";
  return roleAuthority(m.id === data.ownerId ? "admin" : m.role, action);
}

export function emailDomain(email: string) {
  return /^[^\s@]+@([a-z0-9-]+\.)+[a-z]{2,}$/i.test(email)
    ? email.slice(email.lastIndexOf("@") + 1).toLowerCase()
    : "";
}
// ponytail: the common public mailboxes; the server keeps the full list.
const mailboxes = new Set(
  "gmail.com googlemail.com outlook.com outlook.es hotmail.com hotmail.es live.com live.com.mx msn.com yahoo.com yahoo.com.mx yahoo.es icloud.com me.com mac.com aol.com proton.me protonmail.com gmx.com gmx.net zoho.com yandex.com mail.com prodigy.net.mx".split(
    " ",
  ),
);
/** The domain a firm can be verified with. A public mailbox verifies none. */
export function verifiableDomain(email: string) {
  const domain = emailDomain(email);
  return domain && !mailboxes.has(domain) ? domain : undefined;
}

export type Settings = Partial<
  Pick<
    FirmData,
    | "name"
    | "taxId"
    | "phone"
    | "address"
    | "zone"
    | "retention"
    | "language"
    | "autonomy"
  >
>;
const settings: (keyof Settings)[] = [
  "name",
  "taxId",
  "phone",
  "address",
  "zone",
  "retention",
  "language",
  "autonomy",
];

export type Command =
  | { type: "invite"; email: string; role: Role }
  | { type: "rename"; name: string }
  | { type: "role"; id: string; role: Role }
  | { type: "ceiling"; id: string; ceiling: number }
  | { type: "billing"; id: string; on: boolean }
  /** A purchase or plan change: nothing changes here but the audit log. */
  | { type: "billed"; verb: string; object: string }
  | { type: "remove"; id: string }
  | { type: "transfer"; to: string; typedName: string }
  | { type: "unbar"; id: string; matter: string }
  | { type: "revoke"; id: string; matter: string }
  | { type: "firm"; values: Settings }
  | { type: "new-playbook"; name: string }
  | { type: "draft"; id: string; rules: Rule[] }
  | { type: "publish"; id: string; draftAt: number }
  | { type: "proposal"; id: string; proposal: string; approve: boolean }
  | { type: "facts"; id: string; area: string; party: string; law: string }
  | { type: "new-template"; name: string; body: string }
  | { type: "used-template"; id: string }
  | { type: "job"; id: string; paused: boolean }
  | { type: "run-job"; id: string }
  | { type: "new-job"; name: string; about: string }
  | { type: "area"; name: string }
  | { type: "area-rename"; name: string; to: string }
  | { type: "area-archive"; name: string }
  | {
      type: "rule";
      jurisdiction: string;
      name: string;
      how: string;
      source: string;
    };

type Entry = {
  verb: string;
  object: string;
  note?: string;
  matter?: string;
};
type Change = [Partial<FirmData>, Entry];

const text = (value: string, what: string) =>
  value.trim() || deny(`Falta ${what}.`);
const admin = (data: FirmData, m: FirmMember) => isAdmin(data, m) || deny();
/** A member someone else may manage: never yourself, never the owner. */
function managed(data: FirmData, actor: FirmMember, id: string) {
  admin(data, actor);
  if (id === actor.id) deny("No puedes cambiar tu propio acceso.");
  if (id === data.ownerId) deny("El propietario no se puede cambiar así.");
  return data.members.find((m) => m.id === id) ?? deny("Esa persona no está.");
}
const patch = <T extends { id: string }>(
  all: T[],
  id: string,
  values: Partial<T>,
) => all.map((x) => (x.id === id ? { ...x, ...values } : x));
const found = <T extends { id: string }>(all: T[], id: string) =>
  all.find((x) => x.id === id) ?? deny("El registro ya no existe.");
const names = (m: FirmMember) => m.name || m.email;

function change(
  data: FirmData,
  actor: FirmMember,
  command: Command,
  now: number,
): Change {
  const members = (id: string, values: Partial<FirmMember>) => ({
    members: patch(data.members, id, values),
  });
  const books = (id: string, values: Partial<Playbook>) => ({
    playbooks: patch(data.playbooks, id, values),
  });
  switch (command.type) {
    case "invite": {
      admin(data, actor);
      const email = command.email.trim().toLowerCase();
      const domain = emailDomain(email);
      if (!domain) deny("Escribe un correo válido.");
      if (!roles.includes(command.role)) deny();
      if (data.members.some((m) => m.email.toLowerCase() === email))
        deny("Esa persona ya está en el despacho.");
      const external = domain !== data.domain;
      if (external && command.role === "admin")
        deny("Una persona externa no puede ser administradora.");
      const invitation = {
        id: crypto.randomUUID(),
        token: crypto.randomUUID(),
        email,
        role: command.role,
        external,
        by: actor.id,
        at: now,
        expires: now + 7 * day,
        state: "pending" as const,
      };
      return [
        {
          invitations: [
            ...data.invitations.filter((i) => i.email !== email),
            invitation,
          ],
        },
        { verb: "invitó a", object: email },
      ];
    }
    case "rename": {
      // Your own name, and only from inside the firm.
      if (actor.external) deny();
      const name = text(command.name, "el nombre");
      return [
        members(actor.id, { name }),
        { verb: "cambió su nombre a", object: name },
      ];
    }
    case "role": {
      const m = managed(data, actor, command.id);
      if (!roles.includes(command.role)) deny();
      if (m.external && command.role === "admin")
        deny("Una persona externa no puede ser administradora.");
      return [
        members(m.id, {
          role: command.role,
          billing: command.role === "admin" && m.billing,
        }),
        { verb: "cambió el rol de", object: names(m) },
      ];
    }
    case "ceiling": {
      const m = managed(data, actor, command.id);
      const c = command.ceiling;
      if (!(Number.isInteger(c) && c > 0 && c <= 100)) deny("Tope no válido.");
      return [
        members(m.id, { ceiling: c }),
        { verb: `cambió el tope a ${c} % de`, object: names(m) },
      ];
    }
    case "billed":
      if (!canBuy(data, actor)) deny();
      return [{}, { verb: command.verb, object: command.object }];
    case "billing": {
      // Only someone who holds the permission hands it out or takes it.
      if (!canBuy(data, actor)) deny();
      const m = managed(data, actor, command.id);
      if (command.on && (m.external || m.role !== "admin"))
        deny("Solo un administrador del despacho puede llevar la facturación.");
      return [
        members(m.id, { billing: command.on }),
        {
          verb: command.on ? "dio facturación a" : "quitó facturación a",
          object: names(m),
        },
      ];
    }
    case "remove": {
      const m = managed(data, actor, command.id);
      return [
        { members: data.members.filter((x) => x.id !== m.id) },
        { verb: "quitó del despacho a", object: names(m) },
      ];
    }
    case "transfer": {
      if (!isOwner(data, actor)) deny("Solo el propietario puede transferir.");
      if (command.typedName !== data.name)
        deny("El nombre del despacho no coincide.");
      const m = found(data.members, command.to);
      if (m.id === actor.id || m.external) deny("No puede ser el propietario.");
      return [
        {
          ownerId: m.id,
          members: patch(
            patch(data.members, m.id, { role: "admin", billing: true }),
            actor.id,
            { role: "admin", billing: true },
          ),
        },
        { verb: "transfirió la propiedad a", object: names(m) },
      ];
    }
    case "unbar":
    case "revoke": {
      const m = managed(data, actor, command.id);
      const bar = command.type === "unbar";
      return [
        members(
          m.id,
          bar
            ? {
                barriers: m.barriers.filter((b) => b.matter !== command.matter),
              }
            : { access: m.access.filter((a) => a.matter !== command.matter) },
        ),
        {
          verb: bar ? "quitó una barrera de acceso a" : "quitó el acceso de",
          object: names(m),
          matter: command.matter,
        },
      ];
    }
    case "firm": {
      admin(data, actor);
      const keys = Object.keys(command.values) as (keyof Settings)[];
      if (keys.some((k) => !settings.includes(k))) deny();
      if ("name" in command.values) text(command.values.name!, "el nombre");
      if (
        "autonomy" in command.values &&
        !["ask", "matter"].includes(command.values.autonomy!)
      )
        deny();
      return [
        command.values,
        { verb: "cambió los ajustes del despacho:", object: keys.join(", ") },
      ];
    }
    case "new-playbook": {
      admin(data, actor);
      const name = text(command.name, "el nombre");
      return [
        {
          playbooks: [
            ...data.playbooks,
            {
              id: crypto.randomUUID(),
              name,
              area: "Mercantil",
              party: "Cualquiera",
              law: "Cualquiera",
              owner: actor.id,
              version: 0,
              updated: "",
              publishedBy: "",
              tested: 0,
              rules: [],
              deviations: [],
              proposals: [],
            },
          ],
        },
        { verb: "creó el playbook", object: name },
      ];
    }
    case "draft": {
      if (!canDraft(data, actor)) deny();
      const book = found(data.playbooks, command.id);
      return [
        books(book.id, {
          draft: { rules: command.rules, by: actor.id, at: now },
        }),
        { verb: "guardó un borrador de", object: book.name },
      ];
    }
    case "publish": {
      if (authority(data, actor, "playbook") !== "confirm") deny();
      const book = found(data.playbooks, command.id);
      // The draft that was on screen, not one saved after it.
      if (!book.draft || book.draft.at !== command.draftAt)
        deny("El borrador cambió. Revísalo antes de publicar.");
      return [
        books(book.id, {
          rules: book.draft!.rules,
          draft: undefined,
          version: book.version + 1,
          updated: localDay(now),
          publishedBy: actor.id,
        }),
        {
          verb: `publicó la versión ${book.version + 1} de`,
          object: book.name,
        },
      ];
    }
    case "proposal": {
      if (authority(data, actor, "playbook") !== "confirm") deny();
      const book = found(data.playbooks, command.id);
      const p = found(book.proposals, command.proposal);
      if (p.state !== "pending") deny("La propuesta ya se decidió.");
      // A new fallback, never a new standard. The draft keeps its other edits.
      const add = (rules: Rule[]) =>
        patch(rules, p.rule, {
          fallbacks: [
            ...found(rules, p.rule).fallbacks,
            { text: p.after, why: p.why } satisfies Position,
          ],
        });
      return [
        books(book.id, {
          proposals: patch(book.proposals, p.id, {
            state: command.approve ? "approved" : "rejected",
          }),
          ...(command.approve && {
            rules: add(book.rules),
            ...(book.draft && {
              draft: { ...book.draft, rules: add(book.draft.rules) },
            }),
            version: book.version + 1,
            updated: localDay(now),
            publishedBy: actor.id,
          }),
        }),
        {
          verb: command.approve
            ? `publicó la versión ${book.version + 1} de`
            : "rechazó un cambio propuesto en",
          object: book.name,
        },
      ];
    }
    case "facts": {
      if (authority(data, actor, "playbook") !== "confirm") deny();
      const book = found(data.playbooks, command.id);
      return [
        books(book.id, {
          area: text(command.area, "el área"),
          party: text(command.party, "la parte representada"),
          law: text(command.law, "la ley aplicable"),
        }),
        { verb: "cambió el área, la parte o la ley de", object: book.name },
      ];
    }
    case "new-template": {
      if (!canDraft(data, actor)) deny();
      const name = text(command.name, "el nombre");
      const template: FirmTemplate = {
        id: crypto.randomUUID(),
        name,
        type: "Documento",
        area: "Mercantil",
        law: "Cualquiera",
        languages: "ES",
        lastUsed: "",
        version: 1,
        body: command.body,
        questions: blanks(command.body).map((b) => ({
          text: `¿${b}?`,
          type: "Texto",
        })),
      };
      return [
        { templates: [...data.templates, template] },
        { verb: "creó la plantilla", object: name },
      ];
    }
    case "used-template": {
      if (!canDraft(data, actor)) deny();
      const t = found(data.templates, command.id);
      return [
        {
          templates: patch(data.templates, t.id, { lastUsed: localDay(now) }),
        },
        { verb: "usó la plantilla", object: t.name },
      ];
    }
    case "job": {
      if (!canDraft(data, actor)) deny();
      const job = found(data.jobs, command.id);
      return [
        { jobs: patch(data.jobs, job.id, { paused: command.paused }) },
        { verb: command.paused ? "pausó" : "reanudó", object: job.name },
      ];
    }
    case "run-job": {
      if (!canDraft(data, actor)) deny();
      const job = found(data.jobs, command.id);
      return [
        {
          jobs: patch(data.jobs, job.id, {
            result: "En espera de ejecución",
            tone: "quiet" as const,
          }),
        },
        { verb: "pidió ejecutar", object: job.name },
      ];
    }
    case "new-job": {
      if (!canDraft(data, actor)) deny();
      const name = text(command.name, "el nombre");
      return [
        {
          jobs: [
            ...data.jobs,
            {
              id: crypto.randomUUID(),
              name,
              about: command.about,
              scope: "Todo el despacho",
              next: "Sin programar",
              paused: false,
              result: "Sin ejecuciones",
              tone: "quiet" as const,
            },
          ],
        },
        { verb: "programó", object: name },
      ];
    }
    case "area": {
      admin(data, actor);
      const name = text(command.name, "el nombre del área");
      if (data.areas.includes(name)) deny("Esa área ya existe.");
      return [
        {
          areas: [...data.areas, name],
          archivedAreas: (data.archivedAreas ?? []).filter((a) => a !== name),
        },
        { verb: "agregó el área", object: name },
      ];
    }
    case "area-rename": {
      admin(data, actor);
      const to = text(command.to, "el nombre del área");
      const from = command.name;
      if (!data.areas.includes(from)) deny("Esa área ya no está.");
      if ([...data.areas, ...(data.archivedAreas ?? [])].includes(to))
        deny("Esa área ya existe.");
      const next = <T extends { area: string }>(all: T[]) =>
        all.map((x) => (x.area === from ? { ...x, area: to } : x));
      return [
        {
          areas: data.areas.map((a) => (a === from ? to : a)),
          playbooks: next(data.playbooks),
          templates: next(data.templates),
          renamedAreas: [
            ...(data.renamedAreas ?? [])
              .map((r) => (r.to === from ? { ...r, to } : r))
              .filter((r) => r.from !== from && r.from !== to),
            { from, to },
          ],
        },
        { verb: `cambió el nombre del área ${from} a`, object: to },
      ];
    }
    case "area-archive": {
      admin(data, actor);
      const { name } = command;
      if (!data.areas.includes(name)) deny("Esa área ya no está.");
      return [
        {
          areas: data.areas.filter((a) => a !== name),
          archivedAreas: [...(data.archivedAreas ?? []), name],
        },
        { verb: "archivó el área", object: name },
      ];
    }
    case "rule": {
      admin(data, actor);
      const name = text(command.name, "el nombre de la regla");
      const source = text(command.source, "el fundamento");
      const how = text(command.how, "cómo se calcula");
      const { jurisdiction } = command;
      return [
        {
          rules: [
            ...data.rules,
            {
              id: crypto.randomUUID(),
              jurisdiction,
              name,
              how,
              source,
              by: actor.id,
            },
          ],
        },
        { verb: "agregó la regla propia", object: name },
      ];
    }
    default:
      return deny("Acción desconocida.");
  }
}

function localDay(at: number) {
  const d = new Date(at);
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()]
    .map((n) => String(n).padStart(2, "0"))
    .join("-");
}
/** The blanks of a template, in order and without repeats. */
export const blanks = (body: string) => [
  ...new Set([...body.matchAll(/\{\{([^{}]+)\}\}/g)].map((m) => m[1]!.trim())),
];

function entry(
  data: FirmData,
  who: FirmMember,
  now: number,
  e: Entry,
): FirmData["audit"] {
  return [
    ...data.audit,
    {
      id: crypto.randomUUID(),
      by: who.id,
      who: names(who),
      at: now,
      kind: "Despacho",
      ...e,
    },
  ];
}

/** Applies one change for one person, with its audit entry. */
export function run(
  data: FirmData,
  actorId: string,
  command: Command,
  now = Date.now(),
): FirmData {
  const actor = data.members.find((m) => m.id === actorId) ?? deny();
  const [next, e] = change(data, actor, command, now);
  return { ...data, ...next, audit: entry(data, actor, now, e) };
}

/** An invitation is opened once, by its address, before it expires. */
export function acceptInvite(
  data: FirmData,
  token: string,
  email: string,
  now = Date.now(),
): FirmData {
  const invite = data.invitations.find((i) => i.token === token);
  if (
    !invite ||
    invite.state !== "pending" ||
    now >= invite.expires ||
    email.trim().toLowerCase() !== invite.email
  )
    return deny("La invitación ya no es válida.");
  const member: FirmMember = {
    id: invite.id,
    name: "",
    email: invite.email,
    role: invite.role,
    external: invite.external,
    billing: false,
    ceiling: 50,
    matters: 0,
    lastSeen: "",
    barriers: [],
    access: [],
  };
  return {
    ...data,
    members: [...data.members, member],
    invitations: patch(data.invitations, invite.id, { state: "accepted" }),
    audit: entry(data, member, now, {
      verb: "aceptó la invitación de",
      object: invite.email,
    }),
  };
}

/** What publishing the draft would change, as rows of the confirmation. */
export function changes(book: Playbook): [label: string, value: string][] {
  return (book.draft?.rules ?? []).flatMap((r) => {
    const old = book.rules.find((o) => o.id === r.id);
    if (!old) return [["Regla nueva", r.topic] as [string, string]];
    const rows: [string, string][] = [];
    if (r.standard.text !== old.standard.text)
      rows.push([r.topic, "Postura preferida: " + r.standard.text]);
    for (const f of r.fallbacks)
      if (!old.fallbacks.some((o) => o.text === f.text))
        rows.push(["Alternativa", "Se agrega: " + f.text]);
    for (const f of old.fallbacks)
      if (!r.fallbacks.some((o) => o.text === f.text))
        rows.push(["Alternativa", "Se quita: " + f.text]);
    if (r.unacceptable.text !== old.unacceptable.text)
      rows.push(["Inaceptable", r.unacceptable.text]);
    // Reasons, approver or description: named, not spelled out.
    if (!rows.length && JSON.stringify(r) !== JSON.stringify(old))
      rows.push([r.topic, "Cambios en la regla"]);
    return rows;
  });
}

/** `days` counts back from `now`; an empty value filters nothing. */
export const filterAudit = (
  log: FirmData["audit"],
  by: { who?: string; matter?: string; kind?: string; days?: number },
  now: number,
) =>
  log.filter(
    (e) =>
      (!by.who || e.who === by.who) &&
      (!by.matter || e.matter === by.matter) &&
      (!by.kind || e.kind === by.kind) &&
      (!by.days || e.at > now - by.days * 864e5),
  );

/** The name a classification goes by now. */
export const currentArea = (data: FirmData, area: string) =>
  data.renamedAreas?.find((r) => r.from === area)?.to ?? area;
/** What a new matter is classified as; nothing when the area is archived. */
export function offeredArea(data: FirmData, area: string) {
  const now = currentArea(data, area);
  return data.archivedAreas?.includes(now) ? undefined : now;
}
export const areaCount = (
  data: FirmData,
  area: string,
  tags: (string | undefined)[],
) => tags.filter((t) => t && currentArea(data, t) === area).length;
/** Accepted deviations of one rule, and everything else. */
export function splitDeviations(book: Playbook, rule?: string) {
  const main = book.deviations.filter((d) => d.rule === rule);
  return [main, book.deviations.filter((d) => d.rule !== rule)] as const;
}
