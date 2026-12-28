import { expect, test } from "vitest";
import { isTableReview } from "../../contracts/review-guard";
import { migrateReview } from "./migrate";

const old = {
  id: "r",
  kind: "review" as const,
  name: "Vieja",
  at: 5,
  ids: ["d1"],
  columns: ["Vigencia · Fecha", "Renovación", "Pena"],
  cells: { "d1:0": "1 de enero de 2027", "d1:1": "Sin evidencia" },
  checked: ["d1:0"],
};

test("string cells become a table, and none of them is verified", () => {
  const { table } = migrateReview(old);
  expect(isTableReview(table)).toBe(true);
  expect(table!.columns.map((c) => c.name)).toEqual([
    "Vigencia",
    "Renovación",
    "Pena",
  ]);
  expect(table!.cells.map((c) => c.run.state)).toEqual([
    "answered",
    "not_found",
    "not_run",
  ]);
  expect(table!.cells.every((c) => c.human.state === "unverified")).toBe(true);
});

test("a review that already has a table, or no columns, stays as it is", () => {
  const moved = migrateReview(old);
  expect(migrateReview(moved)).toBe(moved);
  const empty = { ...old, columns: undefined };
  expect(migrateReview(empty)).toBe(empty);
});
