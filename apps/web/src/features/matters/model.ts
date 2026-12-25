/** What the matter screens know, without the interface. */
import type {
  Chat,
  ConflictCheck,
  Counts,
  Entity,
  Matter,
  Money,
  NextStep,
  Review,
  Share,
  Task,
} from "../../contracts";

export const fold = (s = "") =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

// ponytail: the firm's catalogue of matter types and forums. The server owns it
// later (data contract, section 1); two countries are enough to show that
// nothing about a matter is assumed.
export const types: Record<
  string,
  { area: string; label: string; stages: string[]; sides: string[] }
> = {
  lease: {
    area: "Mercantil",
    label: "Arrendamiento comercial",
    stages: [
      "Apertura",
      "Revisión contractual",
      "Negociación",
      "Firma",
      "Cierre",
    ],
    sides: ["Arrendatario", "Arrendador"],
  },
  trade: {
    area: "Litigio mercantil",
    label: "Juicio mercantil",
    stages: ["Demanda", "Contestación", "Pruebas", "Alegatos", "Sentencia"],
    sides: ["Actor", "Demandado"],
  },
  amparo: {
    area: "Constitucional",
    label: "Amparo indirecto",
    stages: ["Demanda", "Demanda admitida", "Audiencia", "Sentencia"],
    sides: ["Quejoso", "Tercero interesado"],
  },
  labor: {
    area: "Laboral",
    label: "Conflicto individual",
    stages: ["Demanda", "Conciliación", "Pruebas", "Laudo"],
    sides: ["Trabajador", "Patrón"],
  },
  arbitration: {
    area: "Arbitraje",
    label: "Comercial internacional · suministro",
    stages: [
      "Solicitud",
      "Constitución del tribunal",
      "Acta de misión",
      "Escritos",
      "Audiencia",
      "Laudo",
    ],
    sides: ["Demandante", "Demandada"],
  },
  corporate: {
    area: "Corporativo",
    label: "Operación societaria",
    stages: ["Apertura", "Revisión", "Firma", "Cierre"],
    sides: ["Comprador", "Vendedor"],
  },
  civil: {
    area: "Civil",
    label: "Sucesión",
    stages: ["Denuncia", "Inventario", "Pruebas", "Adjudicación"],
    sides: ["Heredero", "Acreedor"],
  },
  property: {
    area: "Inmobiliario",
    label: "Compraventa",
    stages: ["Revisión", "Negociación", "Firma", "Registro"],
    sides: ["Comprador", "Vendedor"],
  },
  trademark: {
    area: "Prop. intelectual",
    label: "Registro de marca",
    stages: ["Solicitud", "Examen", "Oposición", "Registro"],
    sides: ["Solicitante", "Opositor"],
  },
};

/** Stages of a matter created before types existed. */
const untyped = [
  "En revisión",
  "Negociación",
  "Pruebas",
  "Audiencia",
  "Sentencia",
  "Cerrado",
];

export const stagesOf = (typeId?: string, current?: string) =>
  types[typeId ?? ""]?.stages ??
  (current && !untyped.includes(current) ? [current, ...untyped] : untyped);

export const areas = [...new Set(Object.values(types).map((t) => t.area))];

export const forums: Record<
  string,
  {
    law: string;
    venue: string;
    place: string;
    language: string;
    currency: string;
    coverage: boolean;
  }
> = {
  "mx-cdmx": {
    law: "México · Ciudad de México",
    venue: "Tribunales de la Ciudad de México",
    place: "México · CDMX",
    language: "Español",
    currency: "MXN",
    coverage: true,
  },
  "co-bogota": {
    law: "Colombia",
    venue: "Juzgados de Bogotá",
    place: "Colombia · Bogotá",
    language: "Español",
    currency: "COP",
    coverage: false,
  },
  "es-madrid": {
    law: "España",
    venue: "Juzgados de Madrid",
    place: "España · Madrid",
    language: "Español",
    currency: "EUR",
    coverage: false,
  },
  "fr-paris": {
    law: "Inglaterra y Gales",
    venue: "Sede: París · CCI",
    place: "París · ley inglesa",
    language: "Inglés y español",
    currency: "USD",
    coverage: false,
  },
};
export const defaultsFor = (forum: string) => forums[forum]!;

export const currencyNames: Record<string, string> = {
  MXN: "peso mexicano",
  COP: "peso colombiano",
  EUR: "euro",
  USD: "dólar estadounidense",
};

export const amount = (value?: Money) =>
  value
    ? value.currency +
      " " +
      Number(value.amount).toLocaleString("en-US") +
      (value.monthly ? "/mes" : "")
    : "—";

const months = "ene feb mar abr may jun jul ago sep oct nov dic".split(" ");
/** `11 ene 2027`, or `11 ene` without the year. */
export function date(day?: string, year = true) {
  if (!day) return "—";
  const [y, m, d] = day.slice(0, 10).split("-");
  return Number(d) + " " + months[Number(m) - 1] + (year ? " " + y : "");
}
export const dayOf = (at: number) => {
  const d = new Date(at);
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
};
export const daysFrom = (day: string, today: string) =>
  Math.round(
    (Date.parse(day.slice(0, 10)) - Date.parse(today.slice(0, 10))) / 86400000,
  );
export const clock = (at: number) => {
  const d = new Date(at);
  return [d.getHours(), d.getMinutes()]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
};
/** `Hoy, 10:30`, `Ayer, 17:40` or the date. */
export function moment(at: number, today: string) {
  const away = daysFrom(dayOf(at), today);
  if (away === 0) return "Hoy, " + clock(at);
  if (away === -1) return "Ayer, " + clock(at);
  return date(dayOf(at));
}

export type Tone = "" | "review" | "issue";
export function dueNote(day: string, today: string): [string, Tone] {
  const n = daysFrom(day, today);
  if (n < 0) return [n === -1 ? "Vencido ayer" : "Vencido", "issue"];
  if (n === 0) return ["Vence hoy", "review"];
  if (n === 1) return ["Vence mañana", "review"];
  return n <= 3 ? [`Vence en ${n} días`, "review"] : [`En ${n} días`, ""];
}

/** The next open date of a matter; an overdue one only when nothing follows. */
export function nextDeadline(matter: string, tasks: Task[], today: string) {
  const open = tasks
    .filter((t) => t.matter === matter && t.date && t.status !== "Hecha")
    .sort((a, b) => a.date!.localeCompare(b.date!));
  return open.find((t) => t.date!.slice(0, 10) >= today) ?? open.at(-1);
}

export type Filters = {
  q: string;
  area: string[];
  place: string[];
  stage: string[];
  owner: string[];
};
/** The country or seat of a jurisdiction label such as `México · CDMX`. */
export const country = (place?: string) => (place ?? "").split(" · ")[0]!;

const any = (chosen: string[], value = "") =>
  !chosen.length || chosen.includes(value);

export function filterMatters(
  rows: Matter[],
  f: Filters,
  extra: (m: Matter) => (string | undefined)[] = () => [],
) {
  const q = fold(f.q.trim());
  return rows.filter(
    (m) =>
      any(f.area, m.tag) &&
      any(f.place, country(m.place)) &&
      any(f.stage, m.status) &&
      any(f.owner, m.owner) &&
      fold(
        [m.name, m.folio, m.counterparty, m.place, ...extra(m)].join(" "),
      ).includes(q),
  );
}

/** For a combination of area and jurisdiction without matters. */
export function noResults(
  rows: Matter[],
  { area, place }: { area: string[]; place: string[] },
) {
  if (area.length !== 1 || place.length !== 1)
    return "Prueba con otra búsqueda o quita algún filtro.";
  const there = rows.filter((m) => m.tag === area[0]);
  const elsewhere = there.length
    ? ` Hay ${there.length} en ${there[0]!.place}.`
    : "";
  return `Ningún expediente de ${area[0]} tiene jurisdicción en ${place[0]}.${elsewhere}`;
}

/** Without the archived matters and everything that belongs to them. */
export function active<T extends Entity>(items: T[]): T[] {
  const gone = new Set(
    items.filter((d) => d.kind === "case" && d.archived).map((d) => d.id),
  );
  if (!gone.size) return items;
  return items.filter(
    (d) =>
      !gone.has(d.id) && !("matter" in d && d.matter && gone.has(d.matter)),
  );
}

/** `Name, S.C. · role` as typed; the name alone. */
const bare = (s: string) => s.split(" · ")[0]!.trim();

/** Longest first, so `sa de cv` is not read as a name ending in `sa de`. */
const legalForms = [
  "s de rl de cv",
  "sapi de cv",
  "sab de cv",
  "sa de cv",
  "s de rl",
  "sapi",
  "sab",
  "sas",
  "sa",
  "sc",
  "sl",
  "ltda",
  "ltd",
  "llc",
  "inc",
  "corp",
  "gmbh",
];

/** The words that name a party: no case, accents, punctuation or legal form. */
function key(name: string) {
  let plain = fold(bare(name))
    .replace(/\./g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    // `s a de c v`, typed with spaces.
    .replace(/\b\p{L}(?: \p{L}\b)+/gu, (letters) => letters.replace(/ /g, ""));
  for (let form; plain; plain = plain.slice(0, -form.length).trim()) {
    form = legalForms.find((f) => (" " + plain).endsWith(" " + f));
    if (!form) break;
  }
  return plain.split(" ").filter(Boolean);
}

/** One name's words all inside the other. Nothing matches an empty name. */
function alike(a: string[], b: string[]) {
  const [short, long] = a.length < b.length ? [a, b] : [b, a];
  return short.length > 0 && short.every((word) => long.includes(word));
}

/**
 * Advisory only: the server must repeat this check when the matter is created,
 * against matters this person cannot see.
 */
export function checkConflict(
  form: { client: string; counterparty: string; related: string },
  matters: Matter[],
  clients: string[],
  now = Date.now(),
): ConflictCheck {
  const searched = [form.client, form.counterparty, ...form.related.split(";")]
    .map(bare)
    .filter(Boolean);
  if (!bare(form.client) || !bare(form.counterparty))
    return { result: "not_run", searched, matches: [] };
  const parties = matters.flatMap((m) =>
    [
      [m.counterparty ?? "", "contraparte"],
      ...(m.related ?? "").split(";").map((r) => [r, "parte relacionada"]),
    ].map(([name, role]) => ({
      words: key(name!),
      role: role!,
      matter: m.name,
    })),
  );
  const matches: ConflictCheck["matches"] = [];
  searched.forEach((name, i) => {
    const words = key(name);
    // A legal form alone cannot be searched, so it cannot be clear.
    if (!words.length)
      return void matches.push({ name, role: "nombre incompleto" });
    const hits = parties.filter((p) => alike(words, p.words));
    for (const { role, matter } of hits) matches.push({ name, role, matter });
    // Acting against a client of the firm; the new client being one is fine.
    if (!hits.length && i > 0 && clients.some((c) => alike(words, key(c))))
      matches.push({ name, role: "cliente" });
  });
  return {
    result: matches.length ? "possible" : "clear",
    searched,
    matches,
    at: now,
  };
}

export const canCreate = (check: ConflictCheck) =>
  check.result === "clear" ||
  (check.result === "waived" && !!check.waiver?.reason.trim());

export function nextSteps(matter: Matter, tasks: Task[]): NextStep[] {
  // A step about a date stops waiting when the date is done or confirmed.
  const settled = (s: NextStep) => {
    const task = tasks.find((t) => t.id === s.target);
    return (
      !!task &&
      (task.status === "Hecha" ||
        (s.kind === "confirm" && task.confirmed !== false))
    );
  };
  return (
    matter.next?.filter((s) => !settled(s)) ??
    tasks
      .filter((t) => t.matter === matter.id && t.status !== "Hecha")
      .sort((a, b) => (a.date ?? "z").localeCompare(b.date ?? "z"))
      .map((t) => ({
        kind: "deadline",
        title: t.name,
        detail: t.text || t.tag || "Tarea",
        due: t.date?.slice(0, 10),
        target: t.id,
      }))
  );
}

export function workCounts(
  work: Pick<Chat, "messages" | "counts"> | Pick<Review, "counts">,
): Counts {
  const cites =
    "messages" in work
      ? (work.messages ?? []).flatMap((m) => m.citations ?? [])
      : [];
  if (work.counts || !cites.length) return work.counts ?? {};
  const of = (state: string) =>
    cites.filter((c) => c.human.state === state).length;
  return {
    verified: of("verified"),
    review: of("needs_review"),
    unverified: of("unverified"),
    problem: of("problem"),
  };
}

export function shareState(share: Share, today: string) {
  if (share.status === "Completado") return "delivered";
  return share.status === "Revocado" || (share.expires && share.expires < today)
    ? "expired"
    : "open";
}

export const extension = (name: string) =>
  (/\.(\w+)$/.exec(name)?.[1] ?? "doc").toUpperCase();
