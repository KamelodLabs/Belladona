import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { conventionOf, FormatDialog } from "./format";
import { formatField, withConvention } from "../overview/legal-fields";

const out = (writable: boolean) =>
  renderToStaticMarkup(
    <FormatDialog
      size="Carta"
      convention={conventionOf()}
      writable={writable}
      preview={() => []}
      apply={() => {}}
      close={() => {}}
    />,
  );

test("draws language, numbering, dates, currency and paper", () => {
  const html = out(true);
  for (const text of [
    "Idioma del documento",
    "Español (México)",
    "Cláusulas ordinales (PRIMERA, SEGUNDA)",
    "14 de marzo de 2029",
    "MXN · $196,100.00",
    "Oficio",
    "Ver vista previa",
  ])
    expect(html).toContain(text);
});

test("a document that cannot be written cannot be changed", () => {
  expect(out(false)).toMatch(/<fieldset[^>]*disabled/);
});

test("a change of format never turns an amount into another money", () => {
  const usd = { ...conventionOf(), currency: "USD" as const };
  const filled = { name: "Renta", kind: "currency" as const, value: "10" };
  expect(formatField(withConvention(filled, usd))).toBe("$10.00");
  expect(withConvention(filled, usd).currency).toBeUndefined();
  expect(withConvention({ ...filled, value: "" }, usd).currency).toBe("USD");
});
