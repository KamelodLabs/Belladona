/** Runtime guard of `Task.deadline`: nested shapes, no unknown keys. */

type Check = (v: unknown) => boolean;

const text: Check = (v) => typeof v === "string";
const count: Check = (v) => Number.isInteger(v) && (v as number) >= 0;
const instant: Check = (v) =>
  typeof v === "number" && v >= 0 && v < 4_102_444_800_000;
/** A real calendar day written `YYYY-MM-DD`. */
const day: Check = (v) => {
  const time = Date.parse(v + "T00:00:00Z");
  return (
    typeof v === "string" &&
    !Number.isNaN(time) &&
    new Date(time).toISOString().slice(0, 10) === v
  );
};
const oneOf =
  (...values: string[]): Check =>
  (v) =>
    values.includes(v as string);
const list =
  (item: Check): Check =>
  (v) =>
    Array.isArray(v) && v.every(item);
const optional =
  (check: Check): Check =>
  (v) =>
    v === undefined || check(v);
const object =
  (spec: Record<string, Check>): Check =>
  (v) =>
    !!v &&
    typeof v === "object" &&
    !Array.isArray(v) &&
    Object.keys(v).every((k) => Object.hasOwn(spec, k)) &&
    Object.entries(spec).every(([k, check]) =>
      check((v as Record<string, unknown>)[k]),
    );

const stamp = object({ by: text, at: instant });
const trigger = object({ label: text, day });

const trace = object({
  trigger,
  effective: optional(object({ day, from: day })),
  rule: object({ label: text, source: text, url: optional(text) }),
  calendar: object({ label: text, verifiedAt: day, url: optional(text) }),
  counting: oneOf("business_days", "calendar_days", "months", "years"),
  countingNote: optional(text),
  lastDay: optional(object({ rule: text, note: text })),
  excluded: list(object({ days: list(day), reason: text })),
  quote: optional(
    object({
      text,
      docId: text,
      document: text,
      page: count,
      number: count,
    }),
  ),
});

export const isDeadline: Check = object({
  source: oneOf("calculated", "manual", "no_rule"),
  label: optional(text),
  place: optional(text),
  trace: optional(trace),
  coverage: optional(
    object({
      authority: text,
      trigger,
      source: optional(text),
      calendarVerifiedAt: optional(day),
      requestedAt: optional(instant),
    }),
  ),
  proposed: optional(stamp),
  confirmedBy: optional(stamp),
  reminders: optional(list(count)),
  remaining: optional(object({ businessDays: count, calendarDays: count })),
  display: optional(
    object({
      matter: optional(text),
      week: optional(text),
      weekNote: optional(text),
      phone: optional(text),
      context: optional(text),
      rank: optional(text),
      minutes: optional(count),
    }),
  ),
});
