import { expect, test } from "vitest";
import { legacyCitation, verifyQuote, versionOf } from "./citations";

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
