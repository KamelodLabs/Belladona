// The two layers: what the machine checked, and what a person decided. Only a
// person sets the second one, and never over a statement without a source. The
// server enforces it, sets who and when from the session, and keeps the text of
// each cited law and judgment.
import type {
  Citation,
  HumanState,
  Message,
  StoredCitation,
} from "../../contracts";

type Actor =
  | { type: "member"; id: string }
  | { type: "agent"; onBehalfOf: string }
  | { type: "client"; name: string };

export const unverified = { state: "unverified" } as const;

export const failedCheck = ({ checks }: Citation) =>
  [checks.origin, checks.verbatim, checks.support, checks.currency].some(
    (c) => c.result === "failed",
  );

/** A source a person can open: without it the statement is `Sin fuente`. */
export const hasSource = (c: Citation) =>
  c.checks.origin.result !== "failed" && c.location !== "purged";

/** Only a passage that is there to be read can be verified. */
const readable = (c: Citation, found: boolean) =>
  found && c.location === "located" && hasSource(c);

/** Re-checked on saving: no path stores `verified` over a missing passage. */
export const accepts = (
  citation: Citation,
  human: HumanState,
  found: boolean,
) => human.state !== "verified" || readable(citation, found);

/**
 * The new human state, or `undefined` when the change is not allowed: the actor
 * is not a person, the passage was not found, or a check failed and no note
 * says why.
 */
export function review(
  citation: Citation | undefined,
  state: HumanState["state"],
  actor: Actor,
  at: number,
  note?: string,
  found = true,
): HumanState | undefined {
  if (!citation || actor.type !== "member") return undefined;
  if (state === "unverified") return unverified;
  if (
    state === "verified" &&
    (!readable(citation, found) || (failedCheck(citation) && !note?.trim()))
  )
    return undefined;
  return { state, by: actor.id, at, ...(note && { note }) };
}

type Person = { id: string; name: string; email?: string };
type Self = { name?: string; email?: string };

/** A stable id for who is reviewing; alone in the workspace it is `self`. */
export const memberId = (self: Self, members: Person[]) =>
  members.find((m) =>
    self.email ? m.email === self.email : m.name === self.name,
  )?.id ?? "self";

export const memberName = (by: string, self: Self, members: Person[]) =>
  by === memberId(self, members)
    ? (self.name ?? "Miembro")
    : (members.find((m) => m.id === by)?.name ?? "Miembro");

export const stateNames = {
  unverified: "Sin verificar",
  verified: "Verificada",
  needs_review: "Por revisar",
  problem: "Problema",
} as const;

/** The activity line a change of state leaves behind. */
export const reviewEvent = (citation: Citation, { state }: HumanState) =>
  "Cita " + citation.number + " marcada: " + stateNames[state];

type Legacy = {
  citationId: string;
  docId: string;
  version: number;
  quote: string;
  verified: boolean;
  range?: { from: number; to: number };
  at: number;
  text?: string;
};
const notChecked = { result: "not_checked" } as const;

/**
 * Citations saved with the old `verified` flag. That flag only meant the quote
 * was found, so it becomes a machine check and never a human verification.
 */
function migrate(old: Legacy, i: number): StoredCitation {
  const { citationId, docId, version, quote, verified, range, at, text } = old;
  return {
    id: citationId,
    number: i + 1,
    source: { type: "document", docId, version, ...(range && { range }) },
    quote,
    language: "es",
    location: verified ? "located" : "not_located",
    checks: {
      origin: notChecked,
      verbatim: { result: verified ? "passed" : "failed" },
      support: notChecked,
      currency: notChecked,
      at: version,
    },
    human: unverified,
    at,
    ...(text !== undefined && { text }),
  };
}

/** The same array when nothing needed migrating. */
export function migrateChecks(messages: Message[]): Message[] {
  const old = (c: object) => "verified" in c;
  if (!messages.some((m) => m.citations?.some(old))) return messages;
  return messages.map((m) =>
    m.citations?.some(old)
      ? {
          ...m,
          citations: m.citations.map((c, i) =>
            old(c) ? migrate(c as unknown as Legacy, i) : c,
          ),
        }
      : m,
  );
}
