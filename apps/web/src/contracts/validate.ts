// Runtime guards for payloads that cross a trust boundary. The field tables are
// checked against the types at compile time, so the two cannot drift apart.
import { actionTypes, stepKinds, type AgentEvent } from "./agent";
import { errorCodes, type ApiError, type Page } from "./api";
import type { Entity, EntityOf, Kind } from "./entities";
import type { Citation } from "./verification";
import { isTableReview } from "./review-guard";
import { isFirmData } from "./firm";
import { isUsageData } from "./usage";
import { isDeadline } from "./deadline-guard";

const is = {
  string: (v: unknown) => typeof v === "string",
  number: (v: unknown) => typeof v === "number" && Number.isFinite(v),
  boolean: (v: unknown) => typeof v === "boolean",
  strings: (v: unknown) =>
    Array.isArray(v) && v.every((x) => typeof x === "string"),
  array: Array.isArray,
  object: (v: unknown) => !!v && typeof v === "object" && !Array.isArray(v),
  entities: (v: unknown) => Array.isArray(v) && v.every(isEntity),
  error: isApiError,
  table: isTableReview,
  firm: isFirmData,
  usage: isUsageData,
  deadline: isDeadline,
  step: (v: unknown) => stepKinds.includes(v as never),
  reason: (v: unknown) =>
    [
      "complete",
      "stopped",
      "error",
      "awaiting_input",
      "awaiting_confirmation",
      "awaiting_approval",
      "paused",
    ].includes(v as never),
  receipts: (v: unknown) =>
    Array.isArray(v) &&
    v.every((x) =>
      conforms(x, { docId: "string", name: "string", reason: "string?" }),
    ),
  confirmation: isConfirmation,
  pause: (v: unknown) =>
    ["weekly_limit", "own_ceiling", "agent_read_only"].includes(v as never),
  cause: (v: unknown) =>
    ["person", "paid_reset", "ceiling_raised"].includes(v as never),
  range: (v: unknown) => conforms(v, { from: "number", to: "number" }),
  cited: isAgentCitation,
  sheets: (v: unknown) =>
    listOf(v, (s) => {
      const sheet = s as { page?: unknown; blocks?: unknown };
      return (
        conforms(s, { page: "number", blocks: "array" }) &&
        listOf(sheet.blocks, (b) =>
          conforms(b, { clause: "string?", text: "string" }),
        )
      );
    }),
  outline: (v: unknown) =>
    listOf(v, (x) => conforms(x, { label: "string", page: "number" })),
  excerpt: (v: unknown) =>
    conforms(v, { page: "number", paragraphs: "strings" }),
  facts: (v: unknown) =>
    listOf(v, (x) =>
      conforms(x, { label: "string", value: "string", proposed: "boolean?" }),
    ),
  briefing: (v: unknown) =>
    listOf(v, (x) => conforms(x, { clause: "string", text: "string" })),
  redline: (v: unknown) =>
    listOf(v, (x) => {
      const clause = x as { parts?: unknown };
      return (
        conforms(x, { title: "string", parts: "array" }) &&
        listOf(
          clause.parts,
          (p) =>
            typeof p === "string" ||
            conforms(p, { del: "string?", ins: "string?" }),
        )
      );
    }),
  conflicts: (v: unknown) =>
    listOf(v, (x) => {
      const c = x as { mine?: unknown; theirs?: unknown };
      return (
        conforms(x, {
          clause: "string",
          mine: "array",
          theirs: "array",
          at: "number",
          theirsAt: "number",
          theirsBy: "string",
        }) &&
        listOf(c.mine, is.object) &&
        listOf(c.theirs, is.object)
      );
    }),
  versions: (v: unknown) =>
    Array.isArray(v) &&
    v.every((x) => ["number", "undefined"].includes(typeof x?.parallelReview)),
  parallel: (v: unknown) =>
    conforms(v, {
      json: "object",
      labels: "strings",
      prevails: "string",
      clause: "number",
      review: "number?",
    }),
  convention: (v: unknown) => {
    const c = v as Record<string, unknown>;
    return (
      conforms(v, {
        language: "string",
        numbering: "string",
        dates: "string",
        currency: "string",
      }) &&
      ["es-MX", "es-ES", "en-GB", "pt-BR"].includes(c.language as string) &&
      ["ordinal", "decimal", "article"].includes(c.numbering as string) &&
      ["long", "medium", "short"].includes(c.dates as string) &&
      ["MXN", "USD", "EUR", "GBP"].includes(c.currency as string)
    );
  },
  requestItems: (v: unknown) =>
    listOf(v, (x) =>
      conforms(x, {
        id: "string",
        label: "string",
        short: "string?",
        help: "string?",
        type: "string",
        options: "strings?",
        draft: "boolean?",
      }),
    ),
  contact: (v: unknown) =>
    conforms(v, {
      name: "string",
      title: "string",
      email: "string",
      phone: "string",
    }),
  submitted: (v: unknown) =>
    conforms(v, { at: "number", done: "number", total: "number" }),
  stamp: (v: unknown) => conforms(v, { by: "string", at: "number" }),
  stage: (v: unknown) =>
    ["draft", "review", "final", "shared"].includes(v as never),
};
function listOf(v: unknown, item: (x: unknown) => boolean) {
  return Array.isArray(v) && v.every(item);
}
type Type = keyof typeof is;
type Spec = Type | `${Type}?`;

function conforms(v: unknown, spec: Record<string, Spec>): boolean {
  if (!is.object(v)) return false;
  const o = v as Record<string, unknown>;
  return (
    Object.keys(o).every((k) => Object.hasOwn(spec, k)) &&
    Object.entries(spec).every(([k, s]) =>
      o[k] === undefined
        ? s.endsWith("?")
        : is[s.replace("?", "") as Type](o[k]),
    )
  );
}

const base = {
  id: "string",
  kind: "string",
  name: "string",
  at: "number",
  trash: "boolean?",
  permissions: "object?",
} as const;
type Fields<T> = Record<Exclude<keyof T, keyof typeof base>, Spec>;

const entities = {
  firm: { data: "firm?" },
  usage: { data: "usage?" },
  // Their readers check each entry: one bad entry must not hide the record.
  inbox: { data: "object?" },
  agenda: { data: "object?" },
  note: { member: "string", matter: "string?", text: "string" },
  job: { member: "string", matter: "string?", job: "object" },
  compared: { member: "string", matter: "string?", changes: "strings" },
  case: {
    short: "string?",
    folderName: "string?",
    client: "string?",
    folio: "string?",
    tag: "string?",
    owner: "string?",
    status: "string?",
    place: "string?",
    text: "string?",
    memory: "boolean?",
    ids: "strings?",
    typeId: "string?",
    value: "object?",
    counterparty: "string?",
    related: "string?",
    representedParty: "string?",
    contact: "string?",
    governingLaw: "string?",
    venue: "string?",
    language: "string?",
    currency: "string?",
    opened: "string?",
    validUntil: "string?",
    tribunal: "string?",
    team: "strings?",
    access: "string?",
    readers: "strings?",
    facts: "array?",
    factsNote: "string?",
    next: "array?",
    conflict: "object?",
    archived: "object?",
  },
  client: {
    legal: "string?",
    contact: "string?",
    lastContact: "number?",
    email: "string?",
    phone: "string?",
    tag: "string?",
    folio: "string?",
    text: "string?",
    ids: "strings?",
  },
  doc: {
    matter: "string?",
    parent: "string?",
    text: "string?",
    json: "object?",
    paper: "object?",
    versions: "versions?",
    baseline: "number?",
    savedBy: "string?",
    convention: "convention?",
    parallel: "parallel?",
    conflicts: "conflicts?",
    notes: "array?",
    file: "string?",
    size: "number?",
    status: "string?",
    tag: "string?",
    note: "string?",
    review: "string?",
    owner: "string?",
    format: "string?",
    type: "string?",
    ids: "strings?",
    docType: "string?",
    stage: "stage?",
    language: "string?",
    tags: "strings?",
    origin: "string?",
    summary: "string?",
    pageCount: "number?",
    sheets: "sheets?",
    outline: "outline?",
    excerpt: "excerpt?",
    facts: "facts?",
    redline: "redline?",
    briefing: "briefing?",
    pending: "number?",
    deleted: "stamp?",
    purged: "boolean?",
    title: "string?",
    detail: "string?",
  },
  folder: { matter: "string?", parent: "string?", ids: "strings?" },
  chat: {
    owner: "string?",
    detail: "string?",
    counts: "object?",
    matter: "string?",
    parent: "string?",
    ids: "strings?",
    messages: "array?",
    tag: "string?",
  },
  task: {
    matter: "string?",
    date: "string?",
    zone: "string?",
    instant: "number?",
    series: "string?",
    frequency: "string?",
    owner: "string?",
    tag: "string?",
    status: "string?",
    text: "string?",
    confirmed: "boolean?",
    type: "string?",
    ids: "strings?",
    deadline: "deadline?",
    unlisted: "boolean?",
  },
  tool: {
    tag: "string?",
    text: "string?",
    place: "string?",
    format: "string?",
    owner: "string?",
    memory: "boolean?",
    parent: "string?",
    type: "string?",
    ids: "strings?",
  },
  template: {
    text: "string?",
    json: "object?",
    paper: "object?",
    tag: "string?",
    ids: "strings?",
  },
  form: { text: "string?", ids: "strings?" },
  guide: {
    tag: "string?",
    text: "string?",
    owner: "string?",
    place: "string?",
    ids: "strings?",
  },
  flow: { text: "string?", ids: "strings?" },
  review: {
    detail: "string?",
    counts: "object?",
    matter: "string?",
    ids: "strings?",
    columns: "strings?",
    cells: "object?",
    checked: "strings?",
    tag: "string?",
    parent: "string?",
    access: "string?",
    type: "string?",
    owner: "string?",
    table: "table?",
    copies: "entities?",
  },
  share: {
    matter: "string?",
    recipient: "string?",
    expires: "string?",
    pin: "string?",
    requiresCode: "boolean?",
    ids: "strings?",
    download: "boolean?",
    upload: "boolean?",
    questions: "string?",
    summary: "string?",
    tag: "string?",
    status: "string?",
    text: "string?",
    copies: "entities?",
    token: "string?",
    email: "string?",
    company: "string?",
    contact: "contact?",
    items: "requestItems?",
    sentAt: "number?",
    openedAt: "number?",
    submitted: "submitted?",
  },
  delivery: {
    matter: "string?",
    parent: "string?",
    text: "string?",
    json: "object?",
    status: "string?",
    review: "string?",
    item: "string?",
    issue: "string?",
    cite: "string?",
    file: "string?",
    size: "number?",
    format: "string?",
  },
  member: { tag: "string?", email: "string?", ids: "strings?" },
  event: {
    verb: "string?",
    object: "string?",
    topic: "string?",

    matter: "string?",
    parent: "string?",
    owner: "string?",
    text: "string?",
  },
} satisfies { [K in Kind]: Fields<EntityOf<K>> };

type Of<T> = Extract<AgentEvent, { type: T }>;
const events = {
  turn_start: { chatId: "string", question: "string" },
  step_start: { stepId: "string", kind: "step", label: "string" },
  step_done: { stepId: "string", ok: "boolean", detail: "string?" },
  content_delta: { text: "string" },
  cited: { citation: "cited" },
  unsourced: { from: "number", to: "number" },
  edit_proposal: {
    proposalId: "string",
    docId: "string",
    before: "string",
    after: "string",
    rationale: "string",
  },
  ask_input: {
    inputId: "string",
    prompt: "string",
    choices: "strings?",
    context: "string?",
    details: "strings?",
    verb: "string?",
  },
  progress: {
    label: "string",
    elapsed: "number?",
    read: "number?",
    total: "number?",
    running: "number?",
    queued: "number?",
    failed: "number?",
    next: "strings?",
    found: "string?",
  },
  source_read: {
    docId: "string",
    name: "string",
    percent: "number",
    error: "string?",
    terms: "strings?",
  },
  to_verify: { items: "strings" },
  scope_receipt: {
    read: "receipts",
    skipped: "receipts",
    failed: "receipts",
    searched: "strings?",
  },
  applied_law: { text: "string" },
  no_coverage: { jurisdiction: "string", detail: "string" },
  confirmation: { confirmation: "confirmation" },
  draft: {
    docId: "string",
    title: "string",
    version: "string",
    sources: "strings",
    paragraphs: "strings",
    pending: "strings",
  },
  paused: { reason: "pause", done: "strings", pending: "strings" },
  resumed: { cause: "cause" },
  error: { error: "error" },
  turn_done: { reason: "reason" },
} satisfies {
  [T in AgentEvent["type"]]: Record<
    Exclude<keyof Of<T>, "seq" | "turnId" | "type">,
    Spec
  >;
};

const oneOf = (values: string[], v: unknown) => values.includes(v as string);
const isCheck = (v: unknown) =>
  conforms(v, { result: "string", note: "string?", asOf: "string?" }) &&
  oneOf(
    ["passed", "partial", "failed", "not_checked"],
    (v as { result: string }).result,
  );
const checkNames = ["origin", "verbatim", "support", "currency"] as const;
const isChecks = (v: unknown) =>
  conforms(v, {
    origin: "object",
    verbatim: "object",
    support: "object",
    currency: "object",
    at: "number",
  }) && checkNames.every((k) => isCheck((v as Record<string, unknown>)[k]));
/** A real calendar day written `YYYY-MM-DD`, or nothing. */
const isDay = (v: unknown) => {
  if (v === undefined) return true;
  const time = Date.parse(v + "T00:00:00Z");
  return (
    typeof v === "string" &&
    !Number.isNaN(time) &&
    new Date(time).toISOString().slice(0, 10) === v
  );
};
/** A well-formed BCP 47 tag. */
const isLanguage = (v: string) => {
  try {
    return Intl.getCanonicalLocales(v).length === 1;
  } catch {
    return false;
  }
};
const isSource = (v: unknown) =>
  kindOf(v, "type") === "document"
    ? conforms(v, {
        type: "string",
        docId: "string",
        version: "number",
        page: "number?",
        clause: "string?",
        range: "range?",
      })
    : kindOf(v, "type") === "authority" &&
      conforms(v, {
        type: "string",
        title: "string",
        publisher: "string",
        kind: "string?",
        locator: "string?",
        published: "string?",
        url: "string?",
        jurisdiction: "object",
      });

const has = (v: unknown, key: string, values: string[]) =>
  oneOf(values, (v as Record<string, unknown>)[key]);
const every = (v: unknown, check: (x: unknown) => boolean) =>
  Array.isArray(v) && v.every(check);
const isPair = (v: unknown) => is.strings(v) && (v as string[]).length === 2;
const isItem = (v: unknown) =>
  conforms(v, {
    id: "string",
    name: "string",
    date: "string",
    owner: "string",
    source: "string",
  }) && isDay((v as { date: string }).date);
function isOutbound(v: unknown): boolean {
  if (
    !conforms(v, {
      recipients: "array",
      leaves: "string",
      stays: "string",
      warnings: "array",
    })
  )
    return false;
  const o = v as Record<string, unknown>;
  return (
    every(o.recipients, (r) =>
      conforms(r, { name: "string", address: "string" }),
    ) &&
    every(o.warnings, (w) =>
      conforms(w, { text: "string", blocking: "boolean" }),
    )
  );
}
function isApproval(v: unknown): boolean {
  const effects = (v as { effects?: unknown })?.effects;
  return (
    conforms(v, {
      approver: "string",
      title: "string",
      reason: "string",
      state: "string",
      sent: "string?",
      effects: "array?",
    }) &&
    has(v, "state", ["needed", "pending", "withdrawn"]) &&
    (effects === undefined || every(effects, isPair))
  );
}

/**
 * A card a person can confirm, so every nested value is checked: a warning that
 * is not shaped like one must not turn into a warning that does not block.
 */
function isConfirmation(v: unknown): boolean {
  if (
    !conforms(v, {
      id: "string",
      action: "string",
      title: "string",
      verb: "string",
      will: "strings",
      wont: "strings",
      items: "array?",
      option: "string?",
      outbound: "object?",
      authority: "string",
      approval: "object?",
      state: "string",
      result: "object?",
    })
  )
    return false;
  const c = v as Record<string, unknown>;
  const leaves = oneOf(["send", "share", "export"], c.action);
  const recipients = (c.outbound as { recipients?: unknown[] })?.recipients;
  return (
    has(v, "action", [...actionTypes]) &&
    has(v, "authority", ["confirm", "request", "denied"]) &&
    has(v, "state", ["pending", "working", "done", "cancelled", "failed"]) &&
    (c.items === undefined || every(c.items, isItem)) &&
    (c.outbound === undefined || isOutbound(c.outbound)) &&
    (!leaves || (!!recipients?.length && c.option === undefined)) &&
    (c.approval === undefined || isApproval(c.approval)) &&
    (c.result === undefined ||
      conforms(c.result, {
        summary: "string",
        note: "string",
        undo: "string?",
      }))
  );
}

/**
 * A citation as an agent or server event may send it. The human state can only
 * be `unverified`: no event can say that a person verified something.
 */
function isAgentCitation(v: unknown): boolean {
  if (
    !conforms(v, {
      id: "string",
      number: "number",
      source: "object",
      quote: "string?",
      language: "string",
      translation: "object?",
      location: "string",
      checks: "object",
      human: "object",
    })
  )
    return false;
  const c = v as Citation;
  return (
    isSource(c.source) &&
    isChecks(c.checks) &&
    isLanguage(c.language) &&
    isDay(c.checks.currency.asOf) &&
    (c.source.type !== "authority" || isDay(c.source.published)) &&
    oneOf(["located", "not_located", "purged"], c.location) &&
    conforms(c.human, { state: "string" }) &&
    c.human.state === "unverified"
  );
}

const kindOf = (v: unknown, key: string) =>
  is.object(v) ? String((v as Record<string, unknown>)[key]) : "";

export function isEntity(v: unknown): v is Entity {
  const kind = kindOf(v, "kind");
  return (
    Object.hasOwn(entities, kind) &&
    conforms(v, { ...base, ...entities[kind as Kind] }) &&
    namesVersion(v as { baseline?: number; versions?: unknown[] })
  );
}
/** A baseline is one of the versions of its own document. */
const namesVersion = (d: { baseline?: number; versions?: unknown[] }) =>
  d.baseline === undefined ||
  (Number.isInteger(d.baseline) &&
    d.baseline >= 0 &&
    d.baseline < (d.versions?.length ?? 0));
export function isPage(v: unknown): v is Page<Entity> {
  const cursor = (v as Page<Entity> | null)?.nextCursor;
  return (
    conforms(
      { ...(v as object), nextCursor: "" },
      {
        items: "entities",
        nextCursor: "string",
      },
    ) &&
    (cursor === null || typeof cursor === "string")
  );
}
export function isApiError(v: unknown): v is ApiError {
  return (
    conforms(v, { code: "string", message: "string", requestId: "string" }) &&
    errorCodes.includes((v as ApiError).code)
  );
}
export function isAgentEvent(v: unknown): v is AgentEvent {
  const type = kindOf(v, "type");
  return (
    Object.hasOwn(events, type) &&
    conforms(v, {
      seq: "number",
      turnId: "string",
      type: "string",
      ...events[type as AgentEvent["type"]],
    })
  );
}
