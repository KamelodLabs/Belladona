import type { AgentEvent } from "./agent";
// Wire contract for Galeeuz entities. Framework-free: plain JSON shapes.
// The Go backend implements these shapes; the local adapter stores them as they are.

import type { Citation } from "./verification";

/** Tiptap/ProseMirror document JSON, kept structural so the contract needs no editor import. */
export type RichText = {
  type?: string;
  attrs?: Record<string, unknown>;
  content?: RichText[];
  marks?: { type: string; attrs?: Record<string, unknown> }[];
  text?: string;
};
/**
 * One clause that two people rewrote. The document holds `mine` until someone
 * chooses; the text not chosen stays in the versions.
 */
export type EditConflict = {
  clause: string;
  mine: RichText[];
  theirs: RichText[];
  at: number;
  theirsAt: number;
  theirsBy: string;
};
export type Convention = {
  /** BCP 47. */
  language: "es-MX" | "es-ES" | "en-GB" | "pt-BR";
  numbering: "ordinal" | "decimal" | "article";
  dates: "long" | "medium" | "short";
  /** ISO 4217. */
  currency: "MXN" | "USD" | "EUR" | "GBP";
};
export type Parallel = {
  json: RichText;
  /** Names of the two languages, the prevailing one (`json`) first. */
  labels: string[];
  /** The prevailing language, named in the reader's own words. */
  prevails: string;
  /** The clause that says so. */
  clause: number;
  /** The column left behind by an edit of the other one only: 0 or 1. */
  review?: number;
};
/** Physical page setup in millimetres. */
export type Paper = {
  size: "Carta" | "A4" | "Oficio";
  landscape: boolean;
  top: number;
  bottom: number;
  left: number;
  right: number;
  header: string;
  footer: string;
  numbering: "none" | "left" | "center" | "right";
};
/** An immutable snapshot of a document. `at` identifies the version. */
export type Version = {
  /** Where this version came from, such as `Enviada al cliente`. */
  origin?: string;
  /** One line about what changed in it. */
  summary?: string;
  /** The second language of a bilingual document. */
  parallel?: RichText;
  /** Whether that column was to be checked: 0 it was not. */
  parallelReview?: number;
  paper?: Paper;
  author?: string;
  label?: string;
  name: string;
  text: string;
  json?: RichText;
  at: number;
};
/** A declarative answer component the agent may attach to a message. */
export type Presentation = {
  kind: "table" | "checklist" | "timeline";
  title: string;
  rows: string[][];
};
/** A citation kept with its answer. `at` is the answer offset it follows. */
export type StoredCitation = Citation & {
  at: number;
  /** Short form of the quote for a list of citations. */
  excerpt?: string;
  /** The statement of the answer that cites it. */
  claim?: string;
  /** Text of the cited version, kept when the document may change later. */
  text?: string;
};
/** A proposed text change kept with its answer. */
export type StoredProposal = {
  proposalId: string;
  docId: string;
  before: string;
  after: string;
  rationale: string;
  state?: "accepted" | "rejected";
};
/** One question/answer exchange of a chat. */
export type Message = {
  /** The user stopped the turn; `a` holds the partial answer. */
  stopped?: boolean;
  citations?: StoredCitation[];
  /** Statements without a source, as answer offsets. */
  unsourced?: { from: number; to: number }[];
  proposals?: StoredProposal[];
  generated?: boolean;
  recipe?: string;
  scope?: string;
  job?: string;
  tasks?: string[];
  recall?: string[];
  ui?: Presentation;
  key?: string;
  steps?: string[];
  artifact?: string;
  /** The turn as the agent reported it; replayed to draw its state. */
  events?: AgentEvent[];
  q: string;
  a: string;
  source?: string;
  quote?: string;
  revision?: number;
  sourceText?: string;
};
export type Reply = { body: string; author?: string; at?: number };
/** A comment anchored to a character range of a document. */
export type Note = Reply & {
  from: number;
  to: number;
  quote: string;
  detached?: boolean;
  change?: boolean;
  done?: string;
  replies?: (Reply | string)[];
};

/** Computed by the server for the requesting user. Never sent on writes. */
export type Permissions = {
  canEdit: boolean;
  canDelete: boolean;
  accessRole: "owner" | "editor" | "reader";
};

/**
 * Fields shared by every entity. `at` is the epoch-millisecond time of the last
 * write and doubles as the optimistic-concurrency version. `trash` is a soft delete.
 */
type Base<K extends string> = {
  id: string;
  kind: K;
  name: string;
  at: number;
  trash?: boolean;
  permissions?: Permissions;
};

/** Amounts follow the matter. `amount` is a decimal string, never a float. */
export type Money = { amount: string; currency: string; monthly?: boolean };

/**
 * A fact of the summary; `source` numbers the citation behind it and `cite`
 * is where it opens: a document, and the words of one page when known.
 */
export type KeyFact = {
  text: string;
  source?: number;
  cite?: { docId: string; page?: number; quote?: string };
};

/** Something the matter waits for, shown under `Qué sigue`. */
export type NextStep = {
  kind: "deadline" | "confirm" | "review" | "request" | "ocr" | "payment";
  title: string;
  detail: string;
  /** Local day; absent when there is no date. */
  due?: string;
  /** Local time and zone label, for example `18:00 CET`. */
  time?: string;
  action?: string;
  /** Entity the action opens. */
  target?: string;
};

export type ConflictCheck = {
  result: "clear" | "possible" | "not_run" | "waived";
  searched: string[];
  matches: { name: string; role: string; matter?: string }[];
  waiver?: { reason: string; by: string; at: number };
  at?: number;
};

export type Matter = Base<"case"> & {
  /** Matter type; its stages are the ones of this matter. */
  typeId?: string;
  value?: Money;
  counterparty?: string;
  related?: string;
  representedParty?: string;
  contact?: string;
  governingLaw?: string;
  venue?: string;
  /** Working language of the matter. */
  language?: string;
  /** ISO 4217. */
  currency?: string;
  /** Local days. */
  opened?: string;
  validUntil?: string;
  tribunal?: string;
  team?: string[];
  access?: "team" | "firm";
  /** Members who may read and ask, not edit. */
  readers?: string[];
  facts?: KeyFact[];
  factsNote?: string;
  next?: NextStep[];
  conflict?: ConflictCheck;
  /** Matters are archived, never deleted. */
  archived?: { by: string; at: number };

  /** The name in a narrow line. */
  short?: string;
  client?: string;
  folio?: string;
  /** Practice area. */
  tag?: string;
  owner?: string;
  /** Procedural stage. */
  status?: string;
  /** Name of its folder in the library, when shorter than `name`. */
  folderName?: string;
  /** Jurisdiction. */
  place?: string;
  /** Summary. */
  text?: string;
  /** Whether the agent may keep memory for this matter. */
  memory?: boolean;
  ids?: string[];
};
export type Client = Base<"client"> & {
  /** Legal name (razón social) when `name` is the short one. */
  legal?: string;
  /** Main contact. */
  contact?: string;
  lastContact?: number;
  email?: string;
  phone?: string;
  /** Persona física or Persona moral. */
  tag?: string;
  /** Tax id (RFC). */
  folio?: string;
  /** Address and notes. */
  text?: string;
  ids?: string[];
};
export type Document = Base<"doc"> & {
  matter?: string;
  /** Folder id. */
  parent?: string;
  text?: string;
  json?: RichText;
  paper?: Paper;
  versions?: Version[];
  /** Position in `versions` of the text tracking started from, while it runs. */
  baseline?: number;
  /** The same document in a second language, beside `json`. */
  parallel?: Parallel;
  /** How the document writes clauses, dates and amounts. */
  convention?: Convention;
  /** Who wrote the stored text last. */
  savedBy?: string;
  conflicts?: EditConflict[];
  notes?: Note[];
  /** Id of the stored original binary. */
  file?: string;
  size?: number;
  status?: string;
  tag?: string;
  /** Short remark beside the name, such as `18 págs.`. */
  note?: string;
  /** Human review state of the current version. */
  review?: "verified" | "review" | "no_text" | "unverified";
  owner?: string;
  /** Extraction note, for example a partially read PDF. */
  format?: string;
  /** Origin marker such as `agent-report`. */
  type?: string;
  ids?: string[];
  /** Kind of document, such as `Contrato`. */
  docType?: string;
  /** Drafting state shown in the library. */
  stage?: "draft" | "review" | "final" | "shared";
  /** BCP 47 code, set when it is not the firm's language. */
  language?: string;
  tags?: string[];
  /** Where the current version came from. */
  origin?: string;
  summary?: string;
  /** Pages of the original, when the server has counted them. */
  pageCount?: number;
  /** Text by page and paragraph; written by the server. */
  sheets?: Sheet[];
  outline?: { label: string; page: number }[];
  /** Text the preview shows, when it is not the whole page. */
  excerpt?: { page: number; paragraphs: string[] };
  /** Title of the document when the file name does not say it. */
  title?: string;
  /** One line about its content, such as `Vigente hasta 14 mar 2027`. */
  detail?: string;
  /** Data read from the document; a proposal waits for a person. */
  facts?: { label: string; value: string; proposed?: boolean }[];
  /** What the agent says matters in the current version; written by the server. */
  briefing?: { clause: string; text: string }[];
  /** Read-only view of pending tracked changes. */
  redline?: Redline[];
  pending?: number;
  deleted?: { by: string; at: number };
  /** Deleted for good: the name stays so citations keep their reference. */
  purged?: boolean;
};
export type Sheet = {
  page: number;
  blocks: { clause?: string; text: string }[];
};
export type Redline = {
  title: string;
  parts: (string | { del?: string; ins?: string })[];
};
export type Folder = Base<"folder"> & {
  matter?: string;
  parent?: string;
  ids?: string[];
};
/** How many statements of a piece of work are in each state. */
export type Counts = {
  verified?: number;
  review?: number;
  unverified?: number;
  problem?: number;
};
export type Chat = Base<"chat"> & {
  owner?: string;
  /** Line under the title in work lists. */
  detail?: string;
  counts?: Counts;
  matter?: string;
  /** Document the chat belongs to, when opened from the studio. */
  parent?: string;
  /** Documents in scope. */
  ids?: string[];
  messages?: Message[];
  /** Thread role, for example `Objetivo` or `Secundario`. */
  tag?: string;
};
export type Task = Base<"task"> & {
  matter?: string;
  /** Local wall time, `YYYY-MM-DDTHH:mm`. */
  date?: string;
  /** IANA zone of `date`. */
  zone?: string;
  /** Resolved epoch milliseconds of `date` in `zone`. */
  instant?: number;
  series?: string;
  frequency?: string;
  owner?: string;
  tag?: string;
  status?: string;
  text?: string;
  /** A deadline nobody confirmed sends no reminder. */
  confirmed?: boolean;
  /** Origin marker such as `agent-reminder`. */
  type?: string;
  ids?: string[];
  /** What a date with a legal weight adds to a task; `tag` is its kind. */
  deadline?: DeadlineFacts;
};

/**
 * Calculated by the server, never by the client. `date` without a time means
 * the whole day; `zone` is the zone of the matter.
 */
export type DeadlineFacts = {
  source: "calculated" | "manual" | "no_rule";
  /** What follows `Calculado ·` or `Manual ·` in a list. */
  label?: string;
  /** Jurisdiction, as `México · CDMX`. */
  place?: string;
  trace?: CalculationTrace;
  /** Why there is no calculated date. */
  coverage?: {
    authority: string;
    trigger: { label: string; day: string };
    source?: string;
    calendarVerifiedAt?: string;
    requestedAt?: number;
  };
  proposed?: { by: string; at: number };
  confirmedBy?: { by: string; at: number };
  /** Days before. None is sent while `confirmed` is false. */
  reminders?: number[];
  remaining?: { businessDays: number; calendarDays: number };
  /** Names for narrow places, when they differ from the record's. */
  display?: {
    matter?: string;
    week?: string;
    weekNote?: string;
    phone?: string;
    context?: string;
    /** Length in the week; a short one shows its title alone. */
    minutes?: number;
    /** Time it sorts by in a list, when not its own. */
    rank?: string;
  };
};

export type CalculationTrace = {
  trigger: { label: string; day: string };
  effective?: { day: string; from: string };
  rule: { label: string; source: string; url?: string };
  calendar: { label: string; verifiedAt: string; url?: string };
  counting: "business_days" | "calendar_days" | "months" | "years";
  countingNote?: string;
  lastDay?: { rule: string; note: string };
  excluded: { days: string[]; reason: string }[];
  quote?: {
    text: string;
    docId: string;
    document: string;
    page: number;
    number: number;
  };
};
export type Tool = Base<"tool"> & {
  tag?: string;
  text?: string;
  place?: string;
  format?: string;
  owner?: string;
  memory?: boolean;
  /** Chat reply the tool was saved from. */
  parent?: string;
  /** Origin marker such as `skill`. */
  type?: string;
  ids?: string[];
};
export type Template = Base<"template"> & {
  text?: string;
  json?: RichText;
  paper?: Paper;
  tag?: string;
  ids?: string[];
};
export type Form = Base<"form"> & { text?: string; ids?: string[] };
export type Guide = Base<"guide"> & {
  tag?: string;
  /** One rule per line: `clause | standard | fallback | escalation`. */
  text?: string;
  owner?: string;
  place?: string;
  ids?: string[];
};
export type Flow = Base<"flow"> & { text?: string; ids?: string[] };
export type Review = Base<"review"> & {
  matter?: string;
  ids?: string[];
  columns?: string[];
  cells?: Record<string, string>;
  checked?: string[];
  tag?: string;
  /** Tool or guide the review was created from. */
  parent?: string;
  access?: string;
  type?: string;
  owner?: string;
  detail?: string;
  counts?: Counts;
  /** Documents frozen when the review last ran. */
  copies?: Document[];
  /** Typed columns and cells; replaces `columns` and `cells`. */
  table?: import("./review").TableReview;
};
export type RequestItem = {
  id: string;
  label: string;
  /** Short name for receipts and activity, such as "Acta constitutiva". */
  short?: string;
  help?: string;
  type: "text" | "date" | "option" | "file";
  options?: string[];
  /** Drafted by the agent and not accepted yet. Never visible to the client. */
  draft?: boolean;
};
export type Share = Base<"share"> & {
  /**
   * The secret of the link. The server issues it, stores only its hash,
   * expires it and rate-limits code attempts. It never goes into page text,
   * logs or analytics.
   */
  token?: string;
  email?: string;
  /** Client firm, as the request addresses it. */
  company?: string;
  /** Person of the firm the client can write to. */
  contact?: { name: string; title: string; email: string; phone: string };
  items?: RequestItem[];
  sentAt?: number;
  openedAt?: number;
  submitted?: { at: number; done: number; total: number };
  matter?: string;
  recipient?: string;
  /** Last valid local calendar day, `YYYY-MM-DD`. */
  expires?: string;
  pin?: string;
  /** Opens only after a code the server emails to the recipient. */
  requiresCode?: boolean;
  ids?: string[];
  download?: boolean;
  upload?: boolean;
  questions?: string;
  summary?: string;
  /** Form id the questions came from. */
  tag?: string;
  status?: string;
  text?: string;
  /** Text snapshots published to the recipient. */
  copies?: Document[];
};
export type Delivery = Base<"delivery"> & {
  matter?: string;
  /** Share id. */
  parent?: string;
  text?: string;
  json?: RichText;
  status?: string;
  /** Reviewer note sent back to the client. */
  review?: string;
  /** Request item this answers. */
  item?: string;
  /** A problem found in what was received. Internal. */
  issue?: string;
  /** Where the problem was found, as the firm reads it. Internal. */
  cite?: string;
  file?: string;
  size?: number;
  format?: string;
};
export type Member = Base<"member"> & {
  /** Role label. */
  tag?: string;
  email?: string;
  ids?: string[];
};
/** Audit trail entry. */
export type Event = Base<"event"> & {
  /** With `verb`, the entry reads `owner verb object`. */
  verb?: string;
  object?: string;
  topic?: "documents" | "agent" | "client" | "deadlines";
  matter?: string;
  /** Entity the event is about. */
  parent?: string;
  owner?: string;
  text?: string;
};

/** The one record of `Despacho`. */
export type Firm = Base<"firm"> & { data?: import("./firm").FirmData };
/** Read through the entities; changed only by `/v1/usage/commands`. */
export type Usage = Base<"usage"> & {
  data?: import("./usage").UsageData;
};

/** One per workspace; see `resources.ts`. */
export type Inbox = Base<"inbox"> & {
  data?: import("./resources").InboxData;
};
export type Agenda = Base<"agenda"> & {
  data?: import("./resources").AgendaData;
};
/** A thing the agent was asked to remember. Only its `member` reads it. */
export type AgentNote = Base<"note"> & {
  member: string;
  /** The server applies the matter's access rules to it. */
  matter?: string;
  text: string;
};
/** Work the agent repeats for one `member`. */
export type AgentJobRecord = Base<"job"> & {
  member: string;
  matter?: string;
  job: import("./resources").AgentJob;
};

/**
 * The changes one member marked as reviewed in one comparison. The id names the
 * member and the two versions compared.
 */
export type ComparedRecord = Base<"compared"> & {
  member: string;
  matter?: string;
  changes: string[];
};

export type Entity =
  | ComparedRecord
  | Inbox
  | Agenda
  | AgentNote
  | AgentJobRecord
  | Firm
  | Usage
  | Matter
  | Client
  | Document
  | Folder
  | Chat
  | Task
  | Tool
  | Template
  | Form
  | Guide
  | Flow
  | Review
  | Share
  | Delivery
  | Member
  | Event;
export type Kind = Entity["kind"];
export type EntityOf<K extends Kind> = Extract<Entity, { kind: K }>;
/** Workspace settings as string pairs. */
export type Preferences = Record<string, string>;
