import { expect, test } from "vitest";
import type { ReviewEvent } from "../../contracts";
import {
  cellKey,
  csvRows,
  flagLabel,
  flagOfRisk,
  idle,
  matchesFlag,
  pushHistory,
  readHistory,
  reduce,
  splitQuote,
} from "./review-cells";

const start: ReviewEvent = {
  type: "run_start",
  seq: 1,
  runId: "r1",
  cells: [
    { docId: "a", column: 0 },
    { docId: "a", column: 1 },
  ],
};
const update = (seq: number, column: number, extra = {}): ReviewEvent => ({
  type: "cell_update",
  seq,
  runId: "r1",
  docId: "a",
  column,
  status: "done",
  answer: "doce meses",
  flag: "yellow",
  ...extra,
});

test("la ejecución marca las celdas como pendientes y las llena en orden", () => {
  let s = reduce(idle, start);
  expect(s.running).toBe(true);
  expect(s.cells[cellKey("a", 0)]?.status).toBe("pending");
  s = reduce(s, update(2, 0, { status: "generating", answer: undefined }));
  expect(s.cells[cellKey("a", 0)]?.status).toBe("generating");
  s = reduce(s, update(3, 0));
  expect(s.cells[cellKey("a", 0)]).toMatchObject({
    status: "done",
    answer: "doce meses",
    flag: "yellow",
  });
  expect(s.cells[cellKey("a", 1)]?.status).toBe("pending");
});

test("ignora eventos repetidos, atrasados o de otra ejecución", () => {
  let s = reduce(reduce(idle, start), update(3, 0));
  const before = s;
  s = reduce(s, update(2, 1));
  s = reduce(s, update(3, 1));
  s = reduce(s, { ...update(9, 1), runId: "otra" });
  expect(s).toBe(before);
});

test("una celda con error conserva el motivo y termina la ejecución", () => {
  let s = reduce(idle, start);
  s = reduce(
    s,
    update(2, 0, { status: "error", answer: undefined, message: "Sin texto" }),
  );
  expect(s.cells[cellKey("a", 0)]).toMatchObject({
    status: "error",
    message: "Sin texto",
  });
  s = reduce(s, { type: "run_done", seq: 3, runId: "r1", reason: "complete" });
  expect(s.running).toBe(false);
});

test("cancelar devuelve las celdas en curso a pendientes", () => {
  let s = reduce(idle, start);
  s = reduce(s, update(2, 0, { status: "generating", answer: undefined }));
  s = reduce(s, { type: "run_done", seq: 3, runId: "r1", reason: "cancelled" });
  expect(s.running).toBe(false);
  expect(s.cells[cellKey("a", 0)]?.status).toBe("pending");
});

test("cada nivel de riesgo tiene una bandera y una etiqueta", () => {
  expect(flagOfRisk("Aceptable")).toBe("green");
  expect(flagOfRisk("Negociar")).toBe("yellow");
  expect(flagOfRisk("Requiere revisión")).toBe("yellow");
  expect(flagOfRisk("Inaceptable")).toBe("red");
  expect(flagOfRisk("Ausente")).toBe("grey");
  expect(flagOfRisk("algo inesperado")).toBe("grey");
  expect(flagLabel).toEqual({
    green: "Conforme",
    yellow: "Revisar",
    red: "Riesgo",
    grey: "Sin dato",
  });
});

test("el filtro de bandera deja pasar la fila si alguna celda coincide", () => {
  expect(matchesFlag("todas", ["green"])).toBe(true);
  expect(matchesFlag("red", ["green", "red"])).toBe(true);
  expect(matchesFlag("red", ["green", "grey"])).toBe(false);
});

test("la exportación CSV incluye documento, respuesta y estado por columna", () => {
  const rows = csvRows(
    ["Vigencia · Texto · Plazo", "Penalización | Máximo 5 %"],
    [{ id: "a", name: "Contrato.docx" }],
    () => ({ answer: "doce meses", flag: "yellow" }),
  );
  expect(rows).toEqual([
    [
      "Documento",
      "Vigencia",
      "Vigencia · Estado",
      "Penalización",
      "Penalización · Estado",
    ],
    ["Contrato.docx", "doce meses", "Revisar", "doce meses", "Revisar"],
  ]);
});

test("el historial de correcciones se lee, se acumula y tolera datos dañados", () => {
  expect(readHistory(undefined)).toEqual([]);
  expect(readHistory("no es json")).toEqual([]);
  const first = pushHistory(undefined, {
    at: 1,
    by: "Ana",
    before: "doce meses",
    after: "Doce meses",
  });
  const second = pushHistory(first, {
    at: 2,
    by: "Ana",
    before: "Doce meses",
    after: "12 meses",
  });
  expect(readHistory(second).map((h) => h.after)).toEqual([
    "12 meses",
    "Doce meses",
  ]);
});

test("la cita se resalta dentro del documento o no se resalta nada", () => {
  expect(splitQuote("Uno.\nDos meses.\nTres.", "Dos meses.")).toEqual([
    "Uno.\n",
    "Dos meses.",
    "\nTres.",
  ]);
  expect(splitQuote("Uno.", "Sin evidencia")).toEqual(["Uno.", "", ""]);
  expect(splitQuote("Uno.", "")).toEqual(["Uno.", "", ""]);
});
