import { expect, test } from "vitest";
import {
  columnTitle,
  guidePositions,
  moveColumn,
  presets,
  removeColumn,
  replaceColumn,
} from "./review-columns";

const table = {
  columns: ["A", "B", "C"],
  cells: { "d:0": "a", "d:1": "b", "d:1-note": "nota", "d:2": "c" },
  checked: ["d:1", "d:2"],
};

test("los preajustes cubren los criterios habituales de un contrato mexicano", () => {
  expect(presets.map((p) => p.title)).toEqual([
    "Partes",
    "Vigencia",
    "Renovación",
    "Penalización",
    "Jurisdicción",
    "Ley aplicable",
    "Terminación anticipada",
    "Confidencialidad",
  ]);
  expect(columnTitle(presets[1].column)).toBe("Vigencia");
});

test("el título sale de una columna libre o de una regla de guía", () => {
  expect(columnTitle("Vigencia · Texto · Plazo")).toBe("Vigencia");
  expect(columnTitle("Penalización | Máximo 5 %")).toBe("Penalización");
  expect(guidePositions("Vigencia")).toBeUndefined();
  expect(guidePositions("Renovación | Expresa | Aviso | Escalar")).toEqual({
    title: "Renovación",
    positions: [
      { label: "Preferida", text: "Expresa" },
      { label: "Alternativa", text: "Aviso" },
      { label: "Escalamiento", text: "Escalar" },
    ],
  });
});

test("mover una columna arrastra respuestas, notas y verificaciones", () => {
  const moved = moveColumn(table, 0, 2);
  expect(moved.columns).toEqual(["B", "C", "A"]);
  expect(moved.cells).toEqual({
    "d:2": "a",
    "d:0": "b",
    "d:0-note": "nota",
    "d:1": "c",
  });
  expect(moved.checked).toEqual(["d:0", "d:1"]);
  expect(moveColumn(moveColumn(table, 0, 2), 2, 0).columns).toEqual(
    table.columns,
  );
});

test("eliminar una columna recorre las siguientes y descarta lo suyo", () => {
  const removed = removeColumn(table, 1);
  expect(removed.columns).toEqual(["A", "C"]);
  expect(removed.cells).toEqual({ "d:0": "a", "d:1": "c" });
  expect(removed.checked).toEqual(["d:1"]);
});

test("editar una columna olvida solo lo calculado para ella", () => {
  const edited = replaceColumn(table, 1, "B2");
  expect(edited.columns).toEqual(["A", "B2", "C"]);
  expect(edited.cells).toEqual({ "d:0": "a", "d:2": "c" });
  expect(edited.checked).toEqual(["d:2"]);
});
