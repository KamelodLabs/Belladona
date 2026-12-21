import { expect, test } from "vitest";
import { dueUrgency, emptyVariant } from "./list-state";

test("el vencimiento vencido o de hoy es urgente", () => {
  expect(dueUrgency("2026-12-20", "2026-12-21")).toBe("overdue");
  expect(dueUrgency("2026-12-21", "2026-12-21")).toBe("today");
  expect(dueUrgency("2026-12-21T09:30", "2026-12-21")).toBe("today");
});

test("el vencimiento en tres días o menos avisa y después es neutro", () => {
  expect(dueUrgency("2026-12-22", "2026-12-21")).toBe("soon");
  expect(dueUrgency("2026-12-24", "2026-12-21")).toBe("soon");
  expect(dueUrgency("2026-12-25", "2026-12-21")).toBe("none");
  expect(dueUrgency("2027-01-02", "2026-12-21")).toBe("none");
});

test("el cambio de mes y de año cuenta días naturales", () => {
  expect(dueUrgency("2027-01-01", "2026-12-30")).toBe("soon");
  expect(dueUrgency("2027-03-01", "2027-02-27")).toBe("soon");
});

test("sin fecha no hay urgencia", () => {
  expect(dueUrgency(undefined, "2026-12-21")).toBe("none");
  expect(dueUrgency("", "2026-12-21")).toBe("none");
});

test("un espacio vacío sin búsqueda es de primer uso", () => {
  expect(emptyVariant(false)).toBe("first-run");
});

test("un espacio vacío con filtros o búsqueda no tiene resultados", () => {
  expect(emptyVariant(true)).toBe("no-results");
  expect(emptyVariant(true)).toBe("no-results");
});

test("sin elementos y sin filtros nunca se dice que no hay resultados", () => {
  expect(emptyVariant(false)).toBe("first-run");
});
