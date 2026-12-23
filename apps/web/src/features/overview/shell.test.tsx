import { expect, test } from "vitest";
import { initials } from "@/shared/ui";
import { destination, destinations, destinationsFor } from "./nav";

test("the five destinations of the design, in order", () => {
  expect(destinations.map((d) => d.label)).toEqual([
    "Agente",
    "Expedientes",
    "Documentos",
    "Agenda",
    "Despacho",
  ]);
});

test.each([
  ["/", "Agente"],
  ["/cases/exp0/work", "Expedientes"],
  ["/reviews/new", "Expedientes"],
  ["/studio/doc0", "Documentos"],
  ["/compare/a/b", "Documentos"],
  ["/calendar", "Agenda"],
  ["/firm/playbooks", "Despacho"],
  ["/nothing", undefined],
])("%s belongs to %s", (path, label) => {
  expect(destination(path)?.label).toBe(label);
});

test("a firm mark skips the signs between names", () => {
  expect(initials("Ibarra & Solís Abogados")).toBe("IS");
});

test("a guest is offered Documentos and nothing else", () => {
  expect(destinationsFor("nordhaven").map((d) => d.label)).toEqual([
    "Documentos",
  ]);
  expect(destinationsFor(undefined)).toEqual(destinations);
});
