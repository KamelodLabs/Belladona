// Strict runtime guard of a table review: every nested object rejects unknown
// keys, so no extra field can ride along with a verification.
import type { TableReview } from "./review";

type Guard = (v: unknown) => boolean;
const str: Guard = (v) => typeof v === "string";
const num: Guard = (v) => typeof v === "number" && Number.isFinite(v);
const bool: Guard = (v) => typeof v === "boolean";
const one =
  (...values: string[]): Guard =>
  (v) =>
    values.includes(v as string);
const list =
  (item: Guard): Guard =>
  (v) =>
    Array.isArray(v) && v.every(item);
const opt =
  (g: Guard): Guard =>
  (v) =>
    v === undefined || g(v);
const object = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);
const shape =
  (fields: Record<string, Guard>): Guard =>
  (v) =>
    object(v) &&
    Object.keys(v).every((k) => Object.hasOwn(fields, k)) &&
    Object.entries(fields).every(([k, g]) => g(v[k]));
/** Picks the shape by the value of `key`. */
const tagged =
  (key: string, shapes: Record<string, Record<string, Guard>>): Guard =>
  (v) => {
    if (!object(v)) return false;
    const tag = v[key] as string;
    return (
      Object.hasOwn(shapes, tag) && shape({ [key]: str, ...shapes[tag] })(v)
    );
  };

const stamp = shape({ by: str, at: num });
const person = { by: str, at: num, note: opt(str) };
const human = tagged("state", {
  unverified: {},
  verified: person,
  needs_review: person,
  problem: person,
});
const check = {
  result: one("passed", "partial", "failed", "not_checked"),
  note: opt(str),
};
const source = tagged("type", {
  document: {
    docId: str,
    version: num,
    page: opt(num),
    clause: opt(str),
    range: opt(shape({ from: num, to: num })),
  },
  authority: {
    title: str,
    publisher: str,
    published: opt(str),
    url: opt(str),
    jurisdiction: object,
  },
});
const citation = shape({
  id: str,
  number: num,
  source,
  quote: opt(str),
  language: str,
  translation: opt(shape({ language: str, text: str })),
  location: one("located", "not_located", "purged"),
  checks: shape({
    origin: shape(check),
    verbatim: shape(check),
    support: shape(check),
    currency: shape({ ...check, asOf: opt(str) }),
    at: num,
  }),
  human,
  at: num,
  excerpt: opt(str),
  claim: opt(str),
  text: opt(str),
});

const verdict = one("complies", "deviation", "unacceptable", "missing_data");
const answer = tagged("type", {
  text: { value: str },
  option: { value: str },
  date: { value: str },
  amount: { value: num },
  number: { value: num },
  yes_no: { value: bool },
  verdict: { value: verdict },
});
const run = tagged("state", {
  not_run: {},
  running: {},
  answered: {
    answer,
    text: str,
    citationIds: list(str),
    why: opt(str),
  },
  not_found: { terms: list(str), pagesRead: num, pagesTotal: num },
  failed: { reason: str },
});
const column = shape({
  id: str,
  name: str,
  instruction: str,
  type: one("text", "date", "amount", "number", "yes_no", "verdict", "option"),
  revision: num,
  changedAt: opt(num),
  compare: opt(str),
  width: opt(num),
  hidden: opt(bool),
});
const cell = shape({
  docId: str,
  columnId: str,
  revision: num,
  run,
  edited: opt(stamp),
  human,
  locked: opt(stamp),
  history: list(
    shape({
      change: one("answered", "edited", "verified", "needs_review", "problem"),
      by: str,
      at: num,
      detail: opt(str),
    }),
  ),
});
const strings: Guard = (v) => object(v) && Object.values(v).every(str);
const table = shape({
  documentIds: list(str),
  columns: list(column),
  cells: list(cell),
  citations: list(citation),
  groups: opt(strings),
  groupBy: opt(str),
  playbook: opt(shape({ id: str, version: num, name: str, party: opt(str) })),
  law: opt(str),
  currency: opt(str),
  note: opt(str),
  state: one("draft", "running", "stopped", "finished", "closed"),
  startedAt: opt(num),
  finishedAt: opt(num),
  by: opt(str),
  asked: opt(
    shape({
      question: str,
      trace: str,
      intro: str,
      points: list(
        shape({
          title: str,
          text: str,
          link: str,
          cells: list(shape({ docId: str, columnId: str })),
        }),
      ),
      caveats: list(str),
      hidden: opt(list(str)),
    }),
  ),
});

export const isTableReview = (v: unknown): v is TableReview => table(v);
