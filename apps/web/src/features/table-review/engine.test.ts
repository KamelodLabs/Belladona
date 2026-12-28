import { expect, test } from "vitest";
import { row } from "../overview/model";
import { analyze } from "./engine";

const doc = row("doc", "Contrato.docx", {
  text: "PRIMERA. Vigencia\nEl contrato dura doce meses.\nLa penalización será del 12 %.",
});

test("answers a column with the passage it found, or says there is none", () => {
  expect(analyze(doc, "Vigencia")).toEqual({
    ok: true,
    answer: "El contrato dura doce meses.",
    quote: "El contrato dura doce meses.",
  });
  expect(analyze(doc, "Jurisdicción")).toMatchObject({
    answer: "Sin evidencia",
  });
  expect(analyze(row("doc", "Escaneo.pdf", { text: " " }), "Vigencia").ok).toBe(
    false,
  );
});
