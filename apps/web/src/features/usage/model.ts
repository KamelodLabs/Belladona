/**
 * The rules of plan and usage. Everything here previews what the server
 * decides: it charges, sets the reset instant and counts the usage.
 */
import type { FirmData, FirmMember } from "../../contracts";
import { canBuy } from "../firm/model";
import { pricing, type Plan } from "./config";

export const kinds = [
  ["table_review", "Revisión en tabla"],
  ["agent", "Agente"],
  ["drafting", "Redacción"],
  ["scheduled", "Programado"],
  ["document_processing", "Procesamiento de documentos"],
] as const;
export type Kind = (typeof kinds)[number][0];

export type Week = { startedAt: number; used: number; cut?: boolean };
export type Share = {
  name: string;
  percent: number;
};
export type Breakdown = {
  byKind: Record<Kind, number>;
  byMatter: Share[];
  weeks: Week[];
};
export type Billing =
  | { state: "active"; nextCharge: string }
  | { state: "trial"; day: number; days: number; chargeOn: string }
  | { state: "trial_ended"; chargedOn: string; nextCharge: string }
  | { state: "payment_failed"; failedOn: string; graceEnds: string }
  | { state: "read_only"; since: string }
  | { state: "cancelling"; ends: string };
export type Receipt = {
  id: string;
  day: string;
  concept: "subscription" | "reset";
  label: string;
  detail: string;
  total: number;
};
export type UsageData = {
  planId: string;
  cadence: "monthly" | "annual";
  /** Zone of the firm: a week is seven of its days. */
  zone: string;
  week: { startedAt: number; resetsAt: number };
  /** Percent of the firm's weekly limit. */
  used: number;
  /** Percent of the firm's limit each person used. */
  members: Record<string, number>;
  workspace: Breakdown;
  own: Breakdown;
  allocation: {
    period: string;
    rows: { matter: string; client: string; percent: number }[];
  };
  billing: Billing;
  card?: { brand: string; last4: string; expires: string; refuses?: boolean };
  receiptsEmail: string;
  receipts: Receipt[];
  /** When each paid reset of this workspace was bought. */
  resets: number[];
  request?: {
    type: "reset" | "raise_ceiling";
    by: string;
    at: number;
    runId?: string;
    about?: string;
  };
  change?: { planId: string; from: string };
  skipped?: { job: string; at: number; next: number };
  /** Idempotency key of the last purchase. */
  lastKey?: string;
};

export const planOf = (id: string): Plan | undefined =>
  pricing.plans.find((p) => p.id === id);

export const money = (n: number, cents = false) =>
  "USD " +
  n.toLocaleString("en-US", {
    minimumFractionDigits: cents ? 2 : 0,
    maximumFractionDigits: 2,
  });

// Time. Instants are stored; a zone is only given to show them or to count
// calendar days.

/** The wall clock of `zone` at an instant, read as if it were UTC. */
function wall(at: number, zone: string) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: zone,
      hourCycle: "h23",
      year: "numeric",
      month: "numeric",
      day: "numeric",
      hour: "numeric",
      minute: "numeric",
      second: "numeric",
    })
      .formatToParts(at)
      .map((x) => [x.type, Number(x.value)]),
  );
  return Date.UTC(p.year!, p.month! - 1, p.day!, p.hour!, p.minute!, p.second!);
}

/** The same hour of the zone, `days` later, across any clock change. */
export function addDays(at: number, days: number, zone: string) {
  const target = at + days * 864e5;
  const offset = (t: number) => wall(t, zone) - t;
  return target + offset(at) - offset(target);
}

const part = (at: number, options: Intl.DateTimeFormatOptions, zone?: string) =>
  new Intl.DateTimeFormat("es-MX", { ...options, timeZone: zone })
    .format(at)
    .replace(/[.,]/g, "")
    .replace(/ de /g, " ");
export const clock = (at: number, zone?: string) =>
  new Intl.DateTimeFormat("es-MX", {
    hour: "numeric",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: zone,
  })
    .format(at)
    .replace(/^0/, "");
export const weekday = (at: number, zone?: string) =>
  part(at, { weekday: "long" }, zone);
/** `13 ene`. */
export const dayMonth = (at: number, zone?: string) =>
  `${part(at, { day: "numeric" }, zone)} ${part(at, { month: "short" }, zone)}`;
/** `miércoles 20 ene`. */
export const longDay = (at: number, zone?: string) =>
  `${weekday(at, zone)} ${dayMonth(at, zone)}`;
/** `mié 13 ene`. */
export const shortDay = (at: number, zone?: string) =>
  `${part(at, { weekday: "short" }, zone)} ${dayMonth(at, zone)}`;
export const month = (at: number, zone?: string) =>
  part(at, { month: "long" }, zone);
/** `el miércoles 20 ene a las 10:40`. */
export const atLong = (at: number) => `el ${longDay(at)} a las ${clock(at)}`;
/** `el lunes a las 9:00`. */
export const atShort = (at: number) => `el ${weekday(at)} a las ${clock(at)}`;

/** A stored day (`2027-02-01`) as an instant of that day. */
export const dayAt = (day: string) => Date.parse(day + "T12:00:00");
export const dayText = (day: string) => dayMonth(dayAt(day));

// Weeks, levels, pauses.

/** An ended week is followed by empty ones of seven days each. */
export function currentWeek(data: UsageData, now: number): UsageData {
  if (now < data.week.resetsAt) return data;
  let { resetsAt } = data.week;
  let startedAt = resetsAt;
  while (now >= resetsAt) {
    startedAt = resetsAt;
    resetsAt = addDays(startedAt, pricing.weekDays, data.zone);
  }
  return {
    ...data,
    week: { startedAt, resetsAt },
    used: 0,
    members: Object.fromEntries(Object.keys(data.members).map((id) => [id, 0])),
  };
}

export type Level = "normal" | "notice" | "warning" | "reached";
export const level = (used: number): Level =>
  used >= pricing.limit
    ? "reached"
    : used >= pricing.warning
      ? "warning"
      : used >= pricing.notice
        ? "notice"
        : "normal";

export function usageNotices(data: UsageData) {
  const at = level(data.used);
  if (at === "normal") return [];
  const reset = `${atShort(data.week.resetsAt)} · esperar no tiene costo`;
  return [
    {
      id: `usage:${data.week.startedAt}:${at}`,
      type: (at === "reached"
        ? "limit_reached"
        : at === "warning"
          ? "usage_warning"
          : "usage_notice") as
        "limit_reached" | "usage_warning" | "usage_notice",
      title:
        at === "reached"
          ? `Alcanzaron el límite semanal. Se restablece ${atShort(data.week.resetsAt)}.`
          : `Uso al ${data.used} %: queda el ${100 - data.used} % del límite semanal`,
      detail: "Se restablece " + reset,
    },
  ];
}

export type PauseReason = "weekly_limit" | "own_ceiling" | "agent_read_only";
/** Why new work waits for this person. Reading and exporting never do. */
export function pauseReason(
  data: UsageData,
  member?: FirmMember,
): PauseReason | undefined {
  if (data.billing.state === "read_only") return "agent_read_only";
  if (data.used >= pricing.limit) return "weekly_limit";
  if (member && (data.members[member.id] ?? 0) >= member.ceiling)
    return "own_ceiling";
}

// Money. Every purchase is refused unless each rule allows it.

const monthKey = (at: number, zone: string) =>
  new Date(wall(at, zone)).toISOString().slice(0, 7);
const dayKey = (at: number, zone: string) =>
  new Date(wall(at, zone)).toISOString().slice(0, 10);

export type ResetOffer =
  | { state: "not_allowed" | "unavailable" | "unavailable_in_trial" }
  | { state: "too_early" }
  | { state: "monthly_maximum"; nextPurchase: string; bought: number }
  | {
      state: "available";
      price: number;
      ordinal: number;
      nextResetsAt: number;
      /** Instant of the latest reset bought this month. */
      previous?: number;
    };

export function resetOffer(
  data: UsageData,
  firm: FirmData,
  member: FirmMember | undefined,
  now: number,
): ResetOffer {
  if (!canBuy(firm, member)) return { state: "not_allowed" };
  if (data.billing.state === "trial") return { state: "unavailable_in_trial" };
  const price = planOf(data.planId)?.reset;
  if (!price || !data.card || data.billing.state === "read_only")
    return { state: "unavailable" };
  const current = currentWeek(data, now);
  const month = monthKey(now, data.zone);
  const bought = data.resets.filter((t) => monthKey(t, data.zone) === month);
  if (bought.length >= pricing.maxResetsPerMonth) {
    const [y, m] = month.split("-").map(Number);
    return {
      state: "monthly_maximum",
      bought: bought.length,
      nextPurchase: new Date(Date.UTC(y!, m!, 1)).toISOString().slice(0, 10),
    };
  }
  if (current.used < pricing.resetFrom) return { state: "too_early" };
  return {
    state: "available",
    price,
    ordinal: bought.length + 1,
    previous: bought.at(-1),
    nextResetsAt: addDays(now, pricing.weekDays, data.zone),
  };
}

/**
 * The record after one paid reset, or nothing when it is refused, by a rule or
 * by the bank: nothing changes then. `key` makes a repeated request buy once.
 */
export function buyReset(
  data: UsageData,
  firm: FirmData,
  member: FirmMember | undefined,
  now: number,
  key: string,
): UsageData | undefined {
  if (data.lastKey === key) return data;
  const offer = resetOffer(data, firm, member, now);
  if (offer.state !== "available" || data.card!.refuses) return;
  const before = currentWeek(data, now);
  const cut = {
    startedAt: before.week.startedAt,
    used: before.used,
    cut: true,
  };
  return {
    ...before,
    week: { startedAt: now, resetsAt: offer.nextResetsAt },
    used: 0,
    members: Object.fromEntries(
      Object.keys(before.members).map((id) => [id, 0]),
    ),
    workspace: {
      ...before.workspace,
      weeks: [...before.workspace.weeks, cut],
    },
    resets: [...before.resets, now],
    receipts: [
      {
        id: key,
        day: dayKey(now, data.zone),
        concept: "reset",
        label: "Restablecimiento de uso",
        detail: "Comprado por " + member!.name,
        total: offer.price,
      },
      ...before.receipts,
    ],
    request: before.request?.type === "reset" ? undefined : before.request,
    skipped: undefined,
    lastKey: key,
  };
}

export type PlanPreview =
  | {
      applies: "now";
      day: string;
      charge: number;
      lines: [string, number][];
      usedAfter: number;
      nextCharge: string;
    }
  | { applies: "period_end"; day: string; charge: 0 };

/** The first day of the month after `now`, and the days left including it. */
function period(now: number, zone: string) {
  const d = new Date(wall(now, zone));
  const days = new Date(
    Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0),
  ).getUTCDate();
  return {
    days,
    left: days - d.getUTCDate() + 1,
    next: new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1))
      .toISOString()
      .slice(0, 10),
  };
}
const cents = (n: number) => Math.round(n * 100) / 100;

/** Up applies now with its proration; down waits for the end of the period. */
export function previewPlan(
  data: UsageData,
  planId: string,
  now: number,
): PlanPreview | undefined {
  const from = planOf(data.planId),
    to = planOf(planId);
  if (!from || !to || from === to) return;
  const { days, left, next } = period(now, data.zone);
  if (to.monthly < from.monthly)
    return { applies: "period_end", day: next, charge: 0 };
  const added = cents((to.monthly * left) / days),
    unused = cents((from.monthly * left) / days);
  return {
    applies: "now",
    day: dayKey(now, data.zone),
    charge: cents(added - unused),
    lines: [
      [`${to.name}, ${left} de ${days} días`, added],
      [`Menos ${from.name} sin usar`, -unused],
    ],
    usedAfter: Math.round((data.used * from.multiplier) / to.multiplier),
    nextCharge: next,
  };
}

export function changePlan(
  data: UsageData,
  firm: FirmData,
  member: FirmMember | undefined,
  planId: string,
  now = Date.now(),
): UsageData | undefined {
  if (!canBuy(firm, member)) return;
  const preview = previewPlan(data, planId, now);
  if (!preview) return;
  if (preview.applies === "period_end")
    return { ...data, change: { planId, from: preview.day } };
  if (data.card?.refuses) return;
  const scale = preview.usedAfter / (data.used || 1);
  return {
    ...data,
    planId,
    change: undefined,
    used: preview.usedAfter,
    members: Object.fromEntries(
      Object.entries(data.members).map(([id, n]) => [
        id,
        Math.round(n * scale),
      ]),
    ),
  };
}

// The stored record, as untrusted as any response: unknown keys are refused.

type Check = (v: unknown) => boolean;
const str: Check = (v) => typeof v === "string";
const num: Check = (v) => typeof v === "number" && Number.isFinite(v);
const bool: Check = (v) => typeof v === "boolean";
const day: Check = (v) =>
  typeof v === "string" &&
  /^\d{4}-\d{2}(-\d{2})?$/.test(v) &&
  !Number.isNaN(Date.parse(v));
const one =
  (...values: string[]): Check =>
  (v) =>
    values.includes(v as string);
const list =
  (item: Check): Check =>
  (v) =>
    Array.isArray(v) && v.every(item);
const record =
  (item: Check): Check =>
  (v) =>
    !!v && typeof v === "object" && Object.values(v).every(item);
/** `?` marks an optional key. */
const shape =
  (spec: Record<string, Check>): Check =>
  (v) => {
    if (!v || typeof v !== "object" || Array.isArray(v)) return false;
    const o = v as Record<string, unknown>;
    const keys = Object.keys(spec);
    return (
      Object.keys(o).every((k) => keys.includes(k) || keys.includes(k + "?")) &&
      keys.every((k) => {
        const name = k.replace("?", "");
        return (k.endsWith("?") && o[name] === undefined) || spec[k]!(o[name]);
      })
    );
  };

const planId: Check = (v) => !!planOf(v as string);
const breakdown = shape({
  byKind: shape(Object.fromEntries(kinds.map(([k]) => [k, num]))),
  byMatter: list(shape({ name: str, percent: num })),
  weeks: list(shape({ startedAt: num, used: num, "cut?": bool })),
});
const states: Record<Billing["state"], Record<string, Check>> = {
  active: { nextCharge: day },
  trial: { day: num, days: num, chargeOn: day },
  trial_ended: { chargedOn: day, nextCharge: day },
  payment_failed: { failedOn: day, graceEnds: day },
  read_only: { since: day },
  cancelling: { ends: day },
};
const billing: Check = (v) => {
  const state = (v as Billing | null)?.state;
  return (
    !!state &&
    Object.hasOwn(states, state) &&
    shape({ state: str, ...states[state] })(v)
  );
};
const isUsage = shape({
  planId,
  cadence: one("monthly", "annual"),
  zone: (v) => {
    try {
      return !!new Intl.DateTimeFormat("es", { timeZone: v as string });
    } catch {
      return false;
    }
  },
  week: shape({ startedAt: num, resetsAt: num }),
  used: num,
  members: record(num),
  workspace: breakdown,
  own: breakdown,
  allocation: shape({
    period: day,
    rows: list(shape({ matter: str, client: str, percent: num })),
  }),
  billing,
  "card?": shape({ brand: str, last4: str, expires: str, "refuses?": bool }),
  receiptsEmail: str,
  receipts: list(
    shape({
      id: str,
      day,
      concept: one("subscription", "reset"),
      label: str,
      detail: str,
      total: num,
    }),
  ),
  resets: list(num),
  "request?": shape({
    type: one("reset", "raise_ceiling"),
    by: str,
    at: num,
    "runId?": str,
    "about?": str,
  }),
  "change?": shape({ planId, from: day }),
  "skipped?": shape({ job: str, at: num, next: num }),
  "lastKey?": str,
});

export function parseUsage(text: string): UsageData | undefined {
  try {
    const value: unknown = JSON.parse(text);
    return isUsage(value) ? (value as UsageData) : undefined;
  } catch {
    return;
  }
}
