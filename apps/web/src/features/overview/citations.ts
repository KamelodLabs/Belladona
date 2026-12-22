// Verifying that a quoted passage exists in the cited version of a document.
import type { Message, StoredCitation, Version } from "../../contracts";

type Range = { from: number; to: number };
const space = /\s/;

/** Whitespace runs collapse to one space; `map[i]` is the source index of char i. */
function squeeze(text: string) {
  let out = "";
  const map: number[] = [];
  for (let i = 0; i < text.length; i++) {
    if (space.test(text[i])) {
      if (out.endsWith(" ")) continue;
      out += " ";
    } else out += text[i];
    map.push(i);
  }
  return { out, map };
}

/** A quote is verified only when it appears verbatim, ignoring spacing and line breaks. */
export function verifyQuote(
  text: string | undefined,
  quote: string,
): { verified: boolean; range?: Range } {
  const needle = squeeze(quote.trim()).out;
  if (!text || !needle) return { verified: false };
  const hay = squeeze(text);
  const at = hay.out.indexOf(needle);
  if (at < 0) return { verified: false };
  const from = hay.map[at];
  const to = hay.map[at + needle.length - 1] + 1;
  return { verified: true, range: { from, to } };
}

type Source = { at?: number; text?: string; versions?: Version[] };
/** The text behind a citation, and which numbered version of the document it is. */
export function versionOf(doc: Source, version: number) {
  const history = doc.versions ?? [];
  const found = history.findIndex((v) => v.at === version);
  if (found >= 0) return { text: history[found].text, label: found + 1 };
  const label = history.length + 1;
  return doc.at === version
    ? { text: doc.text ?? "", label }
    : { text: doc.text ?? "", label, stale: true };
}

/** Messages saved before citations were stored carry one in their source fields. */
export function legacyCitation(
  msg: Pick<Message, "a" | "source" | "quote" | "sourceText" | "revision">,
  doc: (Source & { id: string; kind: string }) | undefined,
): StoredCitation[] {
  if (!doc || !msg.source || !msg.quote) return [];
  // A task holds no text to compare: it is its own source.
  const found =
    doc.kind !== "doc" || verifyQuote(msg.sourceText, msg.quote).verified;
  const version = doc.versions?.[msg.revision ?? -1]?.at ?? doc.at ?? 0;
  return [
    {
      id: "c1",
      number: 1,
      source: { type: "document", docId: doc.id, version },
      quote: msg.quote,
      language: "es",
      location: found ? "located" : "not_located",
      checks: {
        origin: { result: "passed" },
        verbatim: { result: found ? "passed" : "failed" },
        support: { result: "not_checked" },
        currency: { result: "not_checked" },
        at: version,
      },
      human: { state: "unverified" },
      at: msg.a.length,
    },
  ];
}
