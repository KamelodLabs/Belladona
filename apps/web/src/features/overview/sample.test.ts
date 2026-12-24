import { expect, it } from "vitest";
import { inboxItems, text } from "./inbox";
import { sample } from "./sample";

it("opens with the four inbox rows of the frame", () => {
  const rows = inboxItems(sample(), new Date("2027-01-12T11:00:00"));
  expect(rows.map(text)).toEqual([
    "El agente espera tu confirmación para enviar el addendum",
    "Fernanda Rueda pide aprobar un envío a la contraparte",
    "Revisión terminada: 4 celdas por revisar",
    "Grupo Altavista respondió la solicitud",
  ]);
});
