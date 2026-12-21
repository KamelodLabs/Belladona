import { expect, test } from "vitest";
import { draftText, revisionWarning } from "./engine";

const local = (instruction: string, original = "") =>
  draftText(false, instruction, original, new AbortController().signal);

test("spacing is independent of wording and does not rewrite a legal obligation", async () => {
  const selected =
    " No  deberá de pagar  $3,500.00 con el objeto de  evitar recargos. ";
  expect(await local("Limpia espacios", selected)).toBe(
    " No deberá de pagar $3,500.00 con el objeto de evitar recargos. ",
  );
  expect(await local("Simplifica", selected)).toBe(
    " No  deberá de pagar  $3,500.00 para  evitar recargos. ",
  );
  expect(await local("Simplifica", "CON EL OBJETO DE NO pagar 12.05 %")).toBe(
    "PARA NO pagar 12.05 %",
  );
  expect(await local("Simplifica", "Con el objeto de pagar sin recargo")).toBe(
    "Para pagar sin recargo",
  );
});

test("literal replacement preserves user input beyond one separator", async () => {
  expect(await local("Escribe:   NO,  120.00  ")).toBe("  NO,  120.00  ");
  await expect(local("Escribe:  ")).rejects.toThrow();
});

test("review flags numbers and negatives without matching parts of words", () => {
  expect(
    revisionWarning("Sin pago a los 15 días.", "Pago a los 14 días."),
  ).toMatch(/cifras y negaciones/);
  expect(
    revisionWarning(
      "NO  debe  $1,000.50 al señor.",
      "No debe $1,000.50 al señor.",
    ),
  ).toBe("");
  expect(revisionWarning("Los siniestros del año", "Los casos")).toBe("");
  expect(revisionWarning("Sin pago.", "No hay pago.")).toContain("negaciones");
});
