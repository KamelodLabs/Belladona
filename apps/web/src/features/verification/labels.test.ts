import { expect, test } from "vitest";
import type { Citation, MachineChecks } from "../../contracts";
import { checkRows, contextOf, place } from "./labels";

// Stored data may predate the guard: the words never throw over it.
test("a malformed language or date is shown as it came", () => {
  expect(contextOf({ language: "x y" } as Citation)).toBe(
    "Cita en el idioma original (x y)",
  );
  const passed = { result: "passed" } as const;
  const checks = {
    origin: passed,
    verbatim: passed,
    support: passed,
    currency: { ...passed, asOf: "ayer" },
  } as MachineChecks;
  expect(checkRows(checks).at(-1)!.value).toBe("Vigente al ayer");
  expect(
    place(
      {
        source: { type: "authority", publisher: "DOF", published: "nunca" },
      } as Citation,
      1,
    ),
  ).toBe("DOF · nunca");
});
