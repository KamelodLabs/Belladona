/**
 * What a flow keeps between its screens: memory only, never the address, the
 * browser's storage or a log. A reload starts the flow again.
 */
export type Pending = {
  email: string;
  sentAt: number;
  purpose: "login" | "signup" | "invite";
  /** A path already checked by `safeReturn`. */
  next: string;
};

export type Draft = {
  firm: string;
  name: string;
  job: string;
  email: string;
  verified: boolean;
};

export const flow: { pending?: Pending; draft?: Draft } = {};

export function keepDraft(draft: Draft) {
  flow.draft = draft;
}

/** The code matched: it is spent, and a signup has verified its address. */
export function spendCode() {
  if (flow.pending?.purpose === "signup" && flow.draft)
    flow.draft.verified = true;
  flow.pending = undefined;
}

/** The server sends the code; it answers the same for any address. */
export function sendCode(
  email: string,
  purpose: Pending["purpose"],
  next = "/",
) {
  flow.pending = { email, purpose, next, sentAt: Date.now() };
}
