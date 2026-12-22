import { expect, test } from "vitest";
import { nextReveal, snapToWord } from "./reveal";

test("con poco texto pendiente avanza a ritmo de lectura", () => {
  const next = nextReveal(0, 10, 0.1);
  expect(next).toBeGreaterThan(0);
  expect(next).toBeLessThanOrEqual(10);
  expect(next).toBeCloseTo(6, 0);
});

test("con mucho retraso acelera para alcanzar al texto recibido", () => {
  const slow = nextReveal(0, 40, 0.1) - 0;
  const fast = nextReveal(0, 4000, 0.1) - 0;
  expect(fast).toBeGreaterThan(slow * 10);
  expect(nextReveal(0, 4000, 1)).toBeGreaterThanOrEqual(2000);
});

test("nunca pasa del texto recibido ni retrocede", () => {
  expect(nextReveal(9.9, 10, 5)).toBe(10);
  expect(nextReveal(12, 10, 0.1)).toBe(10);
  expect(nextReveal(5, 10, 0)).toBe(5);
});

test("con movimiento reducido el texto aparece completo", () => {
  expect(nextReveal(0, 4000, 0.016, true)).toBe(4000);
});

test("el corte se alinea con el final de palabra", () => {
  const text = "La renovación será automática salvo aviso";
  expect(snapToWord(text, 0)).toBe(0);
  expect(snapToWord(text, 5)).toBe(13);
  expect(snapToWord(text, 2)).toBe(2);
  expect(snapToWord(text, 200)).toBe(text.length);
});
