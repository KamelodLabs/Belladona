/**
 * What a flow keeps between its screens: memory only, never the address, the
 * browser's storage or a log. A reload starts the flow again.
 */
import { apiBase, demoMode } from "../overview/config";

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

// Local mode only remembers whether someone signed in or out: it is not proof
// of anything. The server holds the real session and refuses every request
// without one; this guard only keeps the screens from opening.
const signedKey = "galeeuz-signed-in";

export function signedIn() {
  // With a backend the server answers who is signed in.
  if (apiBase) return true;
  try {
    const stored = localStorage.getItem(signedKey);
    // A demo opens on its sample workspace until someone signs out.
    return stored === "yes" || (stored === null && demoMode());
  } catch {
    return false;
  }
}

function remember(value: "yes" | "no") {
  try {
    localStorage.setItem(signedKey, value);
  } catch {
    // Without storage nobody stays signed in.
  }
}
export const signIn = () => remember("yes");
export const signOut = () => remember("no");
