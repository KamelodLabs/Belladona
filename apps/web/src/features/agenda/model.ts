/** Pure rules of the agenda: dates, groups, gates. No legal date is computed here. */
import type { Matter, Task } from "../../contracts";
import { instants, wall } from "../overview/schedule";
import { fold, type Item } from "../overview/model";

export const types = [
  "Plazo procesal",
  "Audiencia",
  "Venc. contractual",
  "Tarea",
];

const months = "ene feb mar abr may jun jul ago sep oct nov dic".split(" ");
export const monthNames =
  "Enero Febrero Marzo Abril Mayo Junio Julio Agosto Septiembre Octubre Noviembre Diciembre".split(
    " ",
  );
export const weekdays = "dom lun mar mié jue vie sáb".split(" ");
const longWeekdays =
  "domingo lunes martes miércoles jueves viernes sábado".split(" ");

const pad = (n: number) => String(n).padStart(2, "0");
const at = (day: string) => Date.parse(day + "T00:00:00Z");
export const addDays = (day: string, n: number) =>
  new Date(at(day) + n * 864e5).toISOString().slice(0, 10);

/** The parts of a real day between 1970 and 2100; anything else is nothing. */
export function dayParts(day?: string) {
  if (!day || !/^(19[7-9]|20\d)\d-\d\d-\d\d$/.test(day)) return;
  const time = at(day);
  if (Number.isNaN(time) || new Date(time).toISOString().slice(0, 10) !== day)
    return;
  const date = new Date(time);
  return {
    y: date.getUTCFullYear(),
    m: date.getUTCMonth(),
    d: date.getUTCDate(),
    w: date.getUTCDay(),
  };
}
/** `28 ene` */
export function dayMonth(day?: string) {
  const p = dayParts(day);
  return p ? `${p.d} ${months[p.m]}` : "—";
}
/** `vie 8 ene` */
export function shortDay(day?: string) {
  const p = dayParts(day);
  return p ? `${weekdays[p.w]} ${p.d} ${months[p.m]}` : "—";
}
/** `28 ene 2027` */
export function fullDay(day?: string) {
  const p = dayParts(day);
  return p ? `${p.d} ${months[p.m]} ${p.y}` : "—";
}
export const longWeekday = (day: string) =>
  longWeekdays[dayParts(day)?.w ?? 0]!;

const cities: Record<string, string> = {
  "America/Mexico_City": "CDMX",
  "America/Bogota": "Bogotá",
  "Europe/Paris": "París",
  "Europe/Madrid": "Madrid",
};
export const city = (zone: string) =>
  cities[zone] ?? zone.split("/").at(-1)!.replaceAll("_", " ");

export type When = {
  day?: string;
  time?: string;
  /** The same instant in the zone of the matter, when it reads differently. */
  away?: { time: string; city: string };
};

/** The stored date as the reader sees it. A date that is not one is no date. */
export function when(
  task: Pick<Task, "date" | "zone" | "instant">,
  zone: string,
): When {
  const [day, clock] = (task.date ?? "").split("T");
  if (!dayParts(day)) return {};
  if (clock === undefined) return { day };
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(clock)) return {};
  try {
    const home = task.zone || zone;
    const stored = task.instant;
    const ms =
      typeof stored === "number" && stored >= 0 && stored < 4_102_444_800_000
        ? stored
        : instants(task.date!, home)[0];
    // A wall time the zone skipped is shown as written.
    if (ms === undefined) return { day, time: clock };
    const [mine, time] = wall(ms, zone).split("T") as [string, string];
    const there = wall(ms, home).slice(11);
    return {
      day: mine,
      time,
      ...(there !== time && { away: { time: there, city: city(home) } }),
    };
  } catch {
    // An unknown zone name.
    return { day, time: clock };
  }
}

export type Group = {
  key: "none" | "overdue" | "today" | "tomorrow" | "week" | "later";
  title: string;
  note: string;
  tasks: Task[];
};

const sunday = (day: string) => addDays(day, (7 - dayParts(day)!.w) % 7);

/** Open dates by day around today. A plain task without a date is not one. */
export function groups(tasks: Task[], today: string, zone: string): Group[] {
  const open = tasks
    .filter((t) => t.status !== "Hecha")
    .map((t) => ({ t, ...when(t, zone) }))
    .filter((x) => x.day || (x.t.tag && x.t.tag !== "Tarea"));
  const key = (x: (typeof open)[number]) =>
    (x.day ?? "") + (x.t.deadline?.display?.rank ?? x.time ?? "");
  open.sort((a, b) => key(a).localeCompare(key(b)));
  const tomorrow = addDays(today, 1),
    end = sunday(today);
  const start = addDays(today, 2);
  const make = (
    id: Group["key"],
    title: string,
    note: (n: number) => string,
    in_: (day: string | undefined) => boolean,
  ): Group => {
    const own = open.filter((x) => in_(x.day)).map((x) => x.t);
    return { key: id, title, note: note(own.length), tasks: own };
  };
  return [
    make(
      "none",
      "Sin fecha",
      (n) => n + " · falta fijarla",
      (d) => !d,
    ),
    make(
      "overdue",
      "Vencidos",
      (n) => n + " · vencieron antes de hoy",
      (d) => !!d && d < today,
    ),
    make(
      "today",
      "Hoy",
      () => longWeekday(today) + " " + dayMonth(today),
      (d) => d === today,
    ),
    make(
      "tomorrow",
      "Mañana",
      () => longWeekday(tomorrow) + " " + dayMonth(tomorrow),
      (d) => d === tomorrow,
    ),
    make(
      "week",
      "Esta semana",
      () => dayParts(start)?.d + " a " + dayMonth(end),
      (d) => !!d && d > tomorrow && d <= end,
    ),
    make(
      "later",
      "Después",
      () => "desde el " + dayMonth(addDays(end > tomorrow ? end : tomorrow, 1)),
      (d) => !!d && d > end && d > tomorrow,
    ),
  ].filter((g) => g.tasks.length);
}

/** `2027-01` as whole weeks from Monday. */
export function monthDays(month: string) {
  const first = month + "-01";
  let day = addDays(first, -((dayParts(first)!.w + 6) % 7));
  const out: string[] = [];
  do {
    for (let i = 0; i < 7; i++, day = addDays(day, 1)) out.push(day);
  } while (day.slice(0, 7) === month);
  return out;
}
export const addMonths = (month: string, n: number) => {
  const [y, m] = month.split("-").map(Number) as [number, number];
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return d.getUTCFullYear() + "-" + pad(d.getUTCMonth() + 1);
};
export function weekDays(day: string) {
  const monday = addDays(day, -((dayParts(day)!.w + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

/* Gates. Every one of them only hides or disables: the server repeats it. */

export type Who = {
  role?: string;
  external?: string;
  guest?: string;
  name?: string;
  email?: string;
};

/** The one rule of who may change the agenda. */
export const canWrite = (p: Who, matter?: Partial<Matter>) =>
  p.role !== "Lector" &&
  p.external !== "Sí" &&
  !p.guest &&
  !matter?.readers?.includes(p.name ?? "") &&
  !matter?.archived;

/**
 * The dates a person may see: all for the firm, none for a link guest, and for
 * an external only those of matters their member id belongs to. The server
 * must filter the same way and derive the identity from the session.
 */
export function agendaFor(p: Who, items: Item[]): Task[] {
  if (p.guest) return [];
  const tasks = items.filter(
    (d): d is Item & Task => d.kind === "task" && !d.trash,
  );
  if (p.external !== "Sí") return tasks;
  const members = items.filter((d) => d.kind === "member" && !d.trash);
  // A name two members share, or that nobody has, is nobody's.
  const only = (found: Item[]) =>
    found.length === 1 ? found[0]!.id : undefined;
  const me = only(
    members.filter((m) => (p.email ? m.email === p.email : m.name === p.name)),
  );
  if (!me) return [];
  const isMe = (entry?: string) =>
    !!entry &&
    (entry === me || only(members.filter((m) => m.name === entry)) === me);
  const mine = new Set(
    items
      .filter(
        (d) =>
          d.kind === "case" &&
          !d.trash &&
          [d.owner, ...(d.team ?? []), ...(d.readers ?? [])].some(isMe),
      )
      .map((d) => d.id),
  );
  return tasks.filter((t) => (t.matter && mine.has(t.matter)) || isMe(t.owner));
}

export const remindersOf = (t: Task) =>
  t.confirmed === false ? [] : (t.deadline?.reminders ?? []);

export const confirm = (t: Task, by: string, at: number): Task => ({
  ...t,
  confirmed: true,
  ...(t.deadline && {
    deadline: { ...t.deadline, confirmedBy: { by, at } },
  }),
});

/** A date a person writes: it becomes `Manual` and is never recalculated. */
export function manual(t: Task, day: string): Task {
  const { display, place, reminders, proposed, confirmedBy } = t.deadline ?? {};
  return {
    ...t,
    date: day,
    instant: undefined,
    deadline: {
      source: "manual",
      ...(display && { display }),
      ...(place && { place }),
      ...(reminders && { reminders }),
      ...(proposed && { proposed }),
      ...(confirmedBy && { confirmedBy }),
    },
  };
}

export type RecalcItem = {
  id: string;
  current: string;
  next: string;
  /** `kept_manual`: a person fixed the date, so it stays. */
  result: "changes" | "same" | "kept_manual";
};

/**
 * The deadlines a recalculation moves, back as proposals. A manual date, or
 * one that is no longer what the comparison showed, stays.
 */
export function applyRecalc(tasks: Task[], items: RecalcItem[]): Task[] {
  return items.flatMap((item) => {
    const t = tasks.find((x) => x.id === item.id);
    if (
      !t ||
      item.result !== "changes" ||
      t.deadline?.source === "manual" ||
      t.status === "Hecha" ||
      t.date?.slice(0, 10) !== item.current ||
      !dayParts(item.next)
    )
      return [];
    // The old count of days would read as current.
    const { remaining, confirmedBy, ...facts } = t.deadline ?? {};
    void remaining;
    void confirmedBy;
    return [
      {
        ...t,
        date: item.next + t.date.slice(10),
        instant: undefined,
        confirmed: false,
        ...(t.deadline && { deadline: facts as Task["deadline"] }),
      },
    ];
  });
}

/** `5 ene 2027`, `5 ene` or `2027-01-05`; without a year, the closest one. */
export function parseTyped(text: string, today: string) {
  const s = fold(text.trim());
  if (dayParts(s)) return s;
  const m = /^(\d{1,2}) (\p{L}{3})\p{L}*(?: (\d{4}))?$/u.exec(s);
  const month = m ? months.indexOf(m[2]!) : -1;
  if (!m || month < 0) return;
  const of = (y: number) => `${y}-${pad(month + 1)}-${pad(Number(m[1]))}`;
  const year = Number(today.slice(0, 4));
  const day = m[3]
    ? of(Number(m[3]))
    : [year - 1, year, year + 1]
        .map(of)
        .sort(
          (a, b) => Math.abs(at(a) - at(today)) - Math.abs(at(b) - at(today)),
        )[0]!;
  return dayParts(day) ? day : undefined;
}

/** What a typed sentence says; every part can be corrected afterwards. */
export function parseSentence(
  text: string,
  matters: { id: string; name: string }[],
  today: string,
) {
  const s = fold(text);
  const words = (name: string) =>
    fold(name)
      .split(/\W+/)
      .filter((w) => w.length >= 5);
  const all = matters.flatMap((m) => words(m.name));
  const said = new Set(s.split(/\W+/));
  const matter = matters.find((m) =>
    words(m.name).some(
      (w) => said.has(w) && all.filter((x) => x === w).length === 1,
    ),
  )?.id;
  const date =
    /\b(\d{1,2} (?:ene|feb|mar|abr|may|jun|jul|ago|sep|oct|nov|dic)\p{L}*(?: \d{4})?)/u.exec(
      s,
    )?.[1];
  const day = date ? parseTyped(date, today) : undefined;
  const type = /audiencia/.test(s)
    ? "Audiencia"
    : /contestaci|demanda|recurso|oposici|notific|plazo|apelaci/.test(s)
      ? "Plazo procesal"
      : "Tarea";
  return { type, ...(day && { day }), ...(matter && { matter }) };
}

/** A stored list, keeping only the entries that pass their guard. */
export function parseStored<T>(
  json: string | undefined,
  guard: (v: unknown) => v is T,
): T[] {
  try {
    const value: unknown = JSON.parse(json || "[]");
    return Array.isArray(value) ? value.filter(guard) : [];
  } catch {
    return [];
  }
}
