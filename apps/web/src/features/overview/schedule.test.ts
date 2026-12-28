import { expect, test } from "vitest";
import { instants } from "./schedule";
const zone = "America/Tijuana";
test("el cambio de zona identifica huecos y repeticiones", () => {
  expect(instants("2026-03-08T02:15", zone)).toEqual([]);
  const date = "2026-11-01T01:30";
  const times = instants(date, zone);
  expect(times.map((t) => new Date(t).toISOString())).toEqual([
    "2026-11-01T08:30:00.000Z",
    "2026-11-01T09:30:00.000Z",
  ]);
});
