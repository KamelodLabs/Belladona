// Wire contract for Galeeuz entities. Framework-free: no imports, plain JSON shapes.
// The Go backend implements these shapes; the local adapter stores them as they are.

/** Tiptap/ProseMirror document JSON, kept structural so the contract needs no editor import. */
export type RichText = {
  type?: string;
  attrs?: Record<string, unknown>;
  content?: RichText[];
  marks?: { type: string; attrs?: Record<string, unknown> }[];
  text?: string;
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
export type StoredCitation = {
  citationId: string;
  /** Document, or task, that holds the quote. */
  docId: string;
  /** `at` of the cited version. */
  version: number;
  quote: string;
  verified: boolean;
  range?: { from: number; to: number };
  at: number;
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

export type Matter = Base<"case"> & {
  client?: string;
  folio?: string;
  /** Practice area. */
  tag?: string;
  owner?: string;
  /** Procedural stage. */
  status?: string;
  /** Jurisdiction. */
  place?: string;
  /** Summary. */
  text?: string;
  /** Whether the agent may keep memory for this matter. */
  memory?: boolean;
  ids?: string[];
};
export type Client = Base<"client"> & {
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
  notes?: Note[];
  /** Id of the stored original binary. */
  file?: string;
  size?: number;
  status?: string;
  tag?: string;
  /** Extraction note, for example a partially read PDF. */
  format?: string;
  /** Origin marker such as `agent-report`. */
  type?: string;
  ids?: string[];
};
export type Folder = Base<"folder"> & {
  matter?: string;
  parent?: string;
  ids?: string[];
};
export type Chat = Base<"chat"> & {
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
  /** Origin marker such as `agent-reminder`. */
  type?: string;
  ids?: string[];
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
  /** Documents frozen when the review last ran. */
  copies?: Document[];
};
export type Share = Base<"share"> & {
  matter?: string;
  recipient?: string;
  /** Last valid local calendar day, `YYYY-MM-DD`. */
  expires?: string;
  pin?: string;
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
  matter?: string;
  /** Entity the event is about. */
  parent?: string;
  owner?: string;
  text?: string;
};

export type Entity =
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
