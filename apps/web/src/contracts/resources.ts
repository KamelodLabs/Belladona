/**
 * Records a workspace keeps one of, each with its own `id` equal to its kind:
 * `inbox`, `agenda` and `agent`. They are read and written as entities.
 */

export type InboxType =
  | "confirmation"
  | "approval"
  | "review_finished"
  | "client_response"
  | "read_failed"
  | "deadline_soon"
  | "deadline_recalculated"
  | "usage_notice"
  | "usage_warning"
  | "limit_reached"
  | "ceiling_reached"
  | "reset_request"
  | "runs_ready"
  | "schedule_skipped"
  | "payment_failed"
  /** A report the agent left; the local data has these. */
  | "report";

export type InboxItem = {
  id: string;
  type: InboxType;
  group: "decision" | "review";
  /** Values for the text template of the type. */
  values: Record<string, string>;
  matterId?: string;
  from?: { type: "agent" } | { type: "member"; name: string };
  targetId: string;
  at: number;
  /** Only for `runs_ready`: the paused runs this person may resume. */
  runs?: { id: string; name: string; detail?: string }[];
};

export type InboxData = {
  notices: InboxItem[];
  /** Ids of notices, served or derived, this person put away. */
  archived: string[];
};

export type RecalcItem = {
  id: string;
  current: string;
  next: string;
  /** `kept_manual`: a person fixed the date, so it stays. */
  result: "changes" | "same" | "kept_manual";
};

export type Proposals = {
  docId: string;
  document: string;
  matter: string;
  context: string;
  items: {
    id: string;
    title: string;
    day: string;
    time?: string;
    type: string;
    basis: string;
    quote: string;
    page: number;
    unchecked?: boolean;
  }[];
};

export type Recalculation = {
  id: string;
  type: "trigger" | "calendar";
  title: string;
  subtitle: string;
  cause: {
    label: string;
    from: string;
    to: string;
    source: string;
    number?: number;
  };
  items: (RecalcItem & { name: string; why: string })[];
  note: string;
};

export type ForumRules = {
  matter: string;
  trigger: string;
  calendar: string;
  rules: {
    id: string;
    label: string;
    source: string;
    results: Record<string, { day: string; note: string }>;
  }[];
};

export type AgendaData = {
  proposals?: Proposals[];
  recalculations?: Recalculation[];
  forumRules?: ForumRules[];
};

/** A goal the agent works on by itself. */
export type AgentJob = {
  seen?: string[];
  runs?: { id: string; at: string }[];
  manual?: boolean;
  reminder?: boolean;
  monthDay?: number;
  chat?: string;
  id: string;
  goal: string;
  matter: string;
  ids: string[];
  next: string;
  repeat: string;
  paused?: boolean;
  result?: string;
  ran?: string;
};

export type AgentData = {
  jobs?: AgentJob[];
  /** Notes the agent was asked to remember, by matter id ("" for the firm). */
  notes?: Record<string, string[]>;
};

/** Each record's `data`, by its kind. */
export type Records = {
  inbox: InboxData;
  agenda: AgendaData;
  agent: AgentData;
};
