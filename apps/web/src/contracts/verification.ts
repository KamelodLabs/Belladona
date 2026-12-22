// Verification of citations: what the machine checked and what a person decided.

export type CheckResult = "passed" | "partial" | "failed" | "not_checked";
export type Check = { result: CheckResult; note?: string };

/** Written by the server only. */
export type MachineChecks = {
  /** Origen. */
  origin: Check;
  /** Cita textual. */
  verbatim: Check;
  /** Respaldo. */
  support: Check;
  /** Vigencia. `asOf` is the day it was in force, `YYYY-MM-DD`. */
  currency: Check & { asOf?: string };
  at: number;
};

/** Written by people only. The server rejects any other actor. */
// The server must set `by` (a member id) and `at` from the session.
export type HumanState =
  | { state: "unverified" }
  | {
      state: "verified" | "needs_review" | "problem";
      note?: string;
      by: string;
      at: number;
    };

export type SourceRef =
  | {
      type: "document";
      docId: string;
      /** `at` of the cited version. */
      version: number;
      page?: number;
      clause?: string;
      range?: { from: number; to: number };
    }
  | {
      type: "authority";
      title: string;
      publisher: string;
      /** Picks the tag: a statute reads `LEY`, a judgment `SENT`. */
      kind?: "statute" | "judgment";
      /** Where in it, as printed: article, paragraph or report number. */
      locator?: string;
      published?: string;
      url?: string;
      jurisdiction: { code: string; label: string };
    };

export type Citation = {
  id: string;
  /** Order of appearance inside one answer. */
  number: number;
  source: SourceRef;
  /** Verbatim, in the original language. Absent once the source is purged. */
  quote?: string;
  /** BCP 47 language of `quote`. */
  language: string;
  /** Shown as a translation and never checked as the quote. */
  translation?: { language: string; text: string };
  /** `not_located`: not found in that version. `purged`: deleted for good. */
  location: "located" | "not_located" | "purged";
  checks: MachineChecks;
  human: HumanState;
};
