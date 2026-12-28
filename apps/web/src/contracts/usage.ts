// The usage of the firm's plan. The server counts it, charges and sets every
// instant; a client reads the record and sends commands.

export type UsageKind =
  "table_review" | "agent" | "drafting" | "scheduled" | "document_processing";

/** Body of `POST /v1/usage/commands`. */
export type UsageCommand =
  /** `key` makes a repeated request buy once. `runId`: that paused run resumes. */
  | { type: "buy-reset"; key: string; runId?: string }
  | { type: "plan"; planId: string }
  | { type: "cancel-change" }
  | { type: "annual" }
  | { type: "cancel" }
  | { type: "activate" }
  | { type: "request"; request: "reset" | "raise_ceiling"; runId?: string }
  | { type: "withdraw" };

export type Week = { startedAt: number; used: number; cut?: boolean };
export type UsageShare = {
  name: string;
  percent: number;
};
export type Breakdown = {
  byKind: Record<UsageKind, number>;
  byMatter: UsageShare[];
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

const planId = str;
const breakdown = shape({
  byKind: shape({
    table_review: num,
    agent: num,
    drafting: num,
    scheduled: num,
    document_processing: num,
  }),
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
export const isUsageData: Check = shape({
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
