import { expect, test } from "vitest";
import type { StoredCitation } from "../../contracts";
import { accepts } from "../verification";
import {
  legacyCitation,
  passageFound,
  verifyQuote,
  versionOf,
} from "./citations";

const text =
  "Cláusula 4.\nLa renovación será automática salvo aviso por escrito\ncon 30 días de anticipación.";

test("una cita literal se verifica con su posición", () => {
  const quote = "La renovación será automática";
  expect(verifyQuote(text, quote)).toEqual({
    verified: true,
    range: { from: 12, to: 12 + quote.length },
  });
});

test("los saltos de línea y espacios repetidos no rompen la cita", () => {
  const quote = "aviso por escrito con  30 días";
  const result = verifyQuote(text, quote);
  expect(result.verified).toBe(true);
  expect(text.slice(result.range!.from, result.range!.to)).toBe(
    "aviso por escrito\ncon 30 días",
  );
});

test("una cita inventada o con otras cifras no se verifica", () => {
  expect(verifyQuote(text, "con 60 días de anticipación").verified).toBe(false);
  expect(verifyQuote(text, "LA RENOVACIÓN").verified).toBe(false);
  expect(verifyQuote(text, "   ").verified).toBe(false);
  expect(verifyQuote(undefined, "algo").verified).toBe(false);
});

test("la versión citada se localiza por su marca y se nombra", () => {
  const doc = {
    at: 300,
    text: "actual",
    versions: [
      { name: "a", text: "primera", at: 100 },
      { name: "b", text: "segunda", at: 200 },
    ],
  };
  expect(versionOf(doc, 200)).toEqual({ text: "segunda", label: 2 });
  expect(versionOf(doc, 300)).toEqual({ text: "actual", label: 3 });
  expect(versionOf(doc, 5)).toEqual({ text: "actual", label: 3, stale: true });
});

test("un mensaje antiguo se lee como una cita comprobada contra su texto", () => {
  const doc = {
    id: "d",
    kind: "doc",
    at: 300,
    versions: [{ name: "a", text: "x", at: 100 }],
  };
  const msg = {
    a: "Respuesta",
    source: "d",
    quote: "La renovación",
    sourceText: "La renovación es automática",
    revision: 1,
  };
  const [found] = legacyCitation(msg, doc);
  expect(found).toMatchObject({
    source: { type: "document", docId: "d", version: 300 },
    location: "located",
    human: { state: "unverified" },
    at: 9,
  });
  expect(found.checks.verbatim.result).toBe("passed");
  expect(legacyCitation({ ...msg, revision: 0 }, doc)[0].source).toMatchObject({
    version: 100,
  });
  expect(
    legacyCitation({ ...msg, quote: "otra cosa" }, doc)[0].checks.verbatim
      .result,
  ).toBe("failed");
  expect(legacyCitation(msg, undefined)).toEqual([]);
  expect(legacyCitation({ a: "x" }, doc)).toEqual([]);
});

const cited = (
  source: StoredCitation["source"],
  quote = "tres meses",
): StoredCitation => ({
  id: "c",
  number: 1,
  source,
  quote,
  language: "es",
  location: "located",
  checks: {
    origin: { result: "passed" },
    verbatim: { result: "passed" },
    support: { result: "passed" },
    currency: { result: "passed" },
    at: 0,
  },
  human: { state: "unverified" },
  at: 0,
});
const law = cited({
  type: "authority",
  title: "Código",
  publisher: "DOF",
  jurisdiction: { code: "MX", label: "México" },
});
const page = (n?: number) =>
  cited({ type: "document", docId: "d", version: 1, page: n });
const verifiable = (c: StoredCitation, text?: string, stale?: boolean) =>
  accepts(
    c,
    { state: "verified", by: "m1", at: 1 },
    passageFound(c, { text, stale }),
  );

test("a law with no stored text is not found by comparing it with itself", () => {
  expect(verifiable(law)).toBe(false);
  expect(verifiable(law, "pena de tres meses")).toBe(true);
});

test("a version that cannot be resolved is not found", () => {
  expect(verifiable(page(), "pena de tres meses", true)).toBe(false);
  expect(verifiable(page(), "pena de tres meses")).toBe(true);
});

test("a cited page is the only place the passage counts", () => {
  const paged = "tres meses\fotra cosa";
  expect(verifiable(page(2), paged)).toBe(false);
  expect(verifiable(page(3), paged)).toBe(false);
  expect(verifiable(page(1), paged)).toBe(true);
  // Without page separators, or without a cited page, the whole text counts.
  expect(verifiable(page(3), "tres meses")).toBe(true);
  expect(verifiable(page(), paged)).toBe(true);
});
