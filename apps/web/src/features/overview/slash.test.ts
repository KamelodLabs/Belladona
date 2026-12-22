import { expect, test } from "vitest";
import { slashToken } from "./agent-composer";

test("la barra abre el menú solo al inicio de una palabra", () => {
  expect(slashToken("/", 1)).toEqual({ from: 0, query: "" });
  expect(slashToken("/ana", 4)).toEqual({ from: 0, query: "ana" });
  expect(slashToken("Revisa esto /che", 16)).toEqual({
    from: 12,
    query: "che",
  });
  expect(slashToken("a\n/co", 5)).toEqual({ from: 2, query: "co" });
});

test("una barra dentro de una palabra o ya cerrada no es un comando", () => {
  expect(slashToken("plazo 30/60", 11)).toBeUndefined();
  expect(slashToken("/analizar contrato", 18)).toBeUndefined();
  expect(slashToken("sin barra", 9)).toBeUndefined();
  expect(slashToken("/ana", 2)).toEqual({ from: 0, query: "a" });
});
