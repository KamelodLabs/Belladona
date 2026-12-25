// The firm record of `Despacho`: team, permissions, playbooks, templates,
// scheduled work, jurisdictions and the audit log. One record per workspace, so
// its `at` makes every permission change a compare-and-swap, and `ownerId`
// makes a second owner unrepresentable. The server repeats every check.

export type Role = "admin" | "member" | "restricted";

export type Barrier = { matter: string; reason: string; since: string };
export type Access = { matter: string; write: boolean };

export type FirmMember = {
  id: string;
  name: string;
  email: string;
  role: Role;
  /** Job, such as `Socia`. Not a permission. */
  title?: string;
  /** The email is outside the verified domain. Set on invite, never edited. */
  external: boolean;
  /** `Administrador de facturación`. The owner always can. */
  billing: boolean;
  /** Share of the weekly limit, in percent. */
  ceiling: number;
  matters: number;
  lastSeen: string;
  barriers: Barrier[];
  access: Access[];
};

export type Invitation = {
  id: string;
  token: string;
  email: string;
  role: Role;
  external: boolean;
  by: string;
  at: number;
  expires: number;
  state: "pending" | "accepted";
};

export type Position = { text: string; why: string };
export type Rule = {
  id: string;
  topic: string;
  about: string;
  standard: Position;
  fallbacks: Position[];
  unacceptable: Position;
  approver: string;
  /** What one accepted deviation of this rule is, as its table heads it. */
  accepted?: string;
};
export type Deviation = {
  id: string;
  rule: string;
  date: string;
  matter: string;
  accepted: string;
  by: string;
};
export type Proposal = {
  id: string;
  rule: string;
  before: string;
  after: string;
  /** What the alternative is called: "aviso de 75 días". */
  label: string;
  /** Why it was accepted; it becomes the alternative's "Por qué". */
  why: string;
  count: number;
  state: "pending" | "approved" | "rejected";
};
export type Playbook = {
  id: string;
  name: string;
  area: string;
  party: string;
  law: string;
  owner: string;
  version: number;
  /** Local day of the published version. */
  updated: string;
  publishedBy: string;
  tested: number;
  nonNegotiable?: string;
  rules: Rule[];
  draft?: { rules: Rule[]; by: string; at: number };
  deviations: Deviation[];
  proposals: Proposal[];
};

export type FirmTemplate = {
  id: string;
  name: string;
  type: string;
  area: string;
  law: string;
  languages: string;
  lastUsed: string;
  version: number;
  /** `{{field}}` marks a blank. */
  body: string;
  questions: { text: string; type: string }[];
};

export type Job = {
  id: string;
  name: string;
  about: string;
  scope: string;
  next: string;
  paused: boolean;
  result: string;
  tone: "quiet" | "skipped" | "warning" | "problem";
};

export type AuditEntry = {
  id: string;
  /** Stable member id, or `agent`. */
  by: string;
  /** Name at the time of writing. */
  who: string;
  /** Small line under the name. */
  role?: string;
  at: number;
  verb: string;
  object: string;
  note?: string;
  matter?: string;
  /** What the log filters by: "Agente", "Plazos". */
  kind?: string;
  /** Technical detail of one agent run; only administrators open it. */
  run?: { title: string; rows: { label: string; value: string }[] }[];
};

export type OwnRule = {
  id: string;
  jurisdiction: string;
  name: string;
  /** How the date is counted, in words. */
  how: string;
  source: string;
  by: string;
};

export type FirmData = {
  name: string;
  taxId: string;
  phone: string;
  address: string;
  zone: string;
  retention: string;
  /** BCP 47. Default for new matters and documents. */
  language: string;
  domain?: string;
  /** `ask` asks before every action; `matter` acts inside the matter. */
  autonomy: "ask" | "matter";
  ownerId: string;
  members: FirmMember[];
  invitations: Invitation[];
  playbooks: Playbook[];
  templates: FirmTemplate[];
  jobs: Job[];
  areas: string[];
  /** No longer offered; what already carries one keeps it. */
  archivedAreas?: string[];
  /** A case type or an old name, and the name it has now. */
  renamedAreas?: { from: string; to: string }[];
  rules: OwnRule[];
  audit: AuditEntry[];
};

export type FirmSettings = Partial<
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
/** Body of `POST /v1/firm/commands`: one change, decided by the server. */
export type FirmCommand =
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
  | { type: "firm"; values: FirmSettings }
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

type Check = (v: unknown) => boolean;
const str: Check = (v) => typeof v === "string";
const num: Check = (v) => typeof v === "number" && Number.isFinite(v);
const bool: Check = (v) => typeof v === "boolean";
const day: Check = (v) =>
  typeof v === "string" &&
  (v === "" || (/^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v))));
const one =
  (...values: string[]): Check =>
  (v) =>
    values.includes(v as string);
const list =
  (item: Check): Check =>
  (v) =>
    Array.isArray(v) && v.every(item);
/** `?` marks an optional key. Unknown keys are refused. */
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

const role = one("admin", "member", "restricted");
const position = shape({ text: str, why: str });
const rule = shape({
  id: str,
  topic: str,
  about: str,
  standard: position,
  fallbacks: list(position),
  unacceptable: position,
  approver: str,
  "accepted?": str,
});

export const isFirmData: Check = shape({
  name: str,
  taxId: str,
  phone: str,
  address: str,
  zone: str,
  retention: str,
  language: str,
  "domain?": str,
  autonomy: one("ask", "matter"),
  ownerId: str,
  members: list(
    shape({
      id: str,
      name: str,
      email: str,
      role,
      "title?": str,
      external: bool,
      billing: bool,
      ceiling: num,
      matters: num,
      lastSeen: str,
      barriers: list(shape({ matter: str, reason: str, since: day })),
      access: list(shape({ matter: str, write: bool })),
    }),
  ),
  invitations: list(
    shape({
      id: str,
      token: str,
      email: str,
      role,
      external: bool,
      by: str,
      at: num,
      expires: num,
      state: one("pending", "accepted"),
    }),
  ),
  playbooks: list(
    shape({
      id: str,
      name: str,
      area: str,
      party: str,
      law: str,
      owner: str,
      version: num,
      updated: day,
      publishedBy: str,
      tested: num,
      "nonNegotiable?": str,
      rules: list(rule),
      "draft?": shape({ rules: list(rule), by: str, at: num }),
      deviations: list(
        shape({
          id: str,
          rule: str,
          date: day,
          matter: str,
          accepted: str,
          by: str,
        }),
      ),
      proposals: list(
        shape({
          id: str,
          rule: str,
          before: str,
          after: str,
          label: str,
          why: str,
          count: num,
          state: one("pending", "approved", "rejected"),
        }),
      ),
    }),
  ),
  templates: list(
    shape({
      id: str,
      name: str,
      type: str,
      area: str,
      law: str,
      languages: str,
      lastUsed: day,
      version: num,
      body: str,
      questions: list(shape({ text: str, type: str })),
    }),
  ),
  jobs: list(
    shape({
      id: str,
      name: str,
      about: str,
      scope: str,
      next: str,
      paused: bool,
      result: str,
      tone: one("quiet", "skipped", "warning", "problem"),
    }),
  ),
  areas: list(str),
  "archivedAreas?": list(str),
  "renamedAreas?": list(shape({ from: str, to: str })),
  rules: list(
    shape({
      id: str,
      jurisdiction: str,
      name: str,
      how: str,
      source: str,
      by: str,
    }),
  ),
  audit: list(
    shape({
      id: str,
      by: str,
      who: str,
      "role?": str,
      at: num,
      verb: str,
      object: str,
      "note?": str,
      "matter?": str,
      "kind?": str,
      "run?": list(
        shape({
          title: str,
          rows: list(shape({ label: str, value: str })),
        }),
      ),
    }),
  ),
});
