import { expect, test } from "vitest";
import { row } from "./model";
import { instants, schedule, shift } from "./schedule";
const zone = "America/Tijuana";
const options = {
  fold: "",
  scope: "one",
  allow: false,
  count: 3,
  repeat: "Mensual",
};
test("las fechas se calculan desde el día de inicio y no se desplazan al mes siguiente", () => {
  expect(shift("2028-01-31T09:15", 0, 1)).toBe("2028-02-29T09:15");
  const first = row("task", "Revisión", { date: "2026-12-31T09:15", zone });
  const series = schedule(first, undefined, [], options);
  expect(series.map((t) => t.date)).toEqual([
    "2026-12-31T09:15",
    "2027-01-31T09:15",
    "2027-02-28T09:15",
  ]);
  series[2].status = "Hecha";
  const next = { ...first, date: "2027-01-01T10:00" };
  expect(schedule(next, first, series, options)).toHaveLength(1);
  expect(
    schedule(next, first, series, { ...options, scope: "series" }).map(
      (t) => t.date,
    ),
  ).toEqual(["2027-01-01T10:00", "2027-02-01T10:00"]);
  expect(series[1].date).toBe("2027-01-31T09:15");
});
test("el cambio de zona identifica huecos, repeticiones y coincidencias entre responsables", () => {
  expect(instants("2026-03-08T02:15", zone)).toEqual([]);
  const date = "2026-11-01T01:30";
  const times = instants(date, zone);
  expect(times.map((t) => new Date(t).toISOString())).toEqual([
    "2026-11-01T08:30:00.000Z",
    "2026-11-01T09:30:00.000Z",
  ]);
  const t = row("task", "Cita", { date, zone });
  expect(() => schedule(t, undefined, [], options)).toThrow(/ambigua/);
  const x = schedule(t, undefined, [], {
    ...options,
    repeat: "",
    fold: "1",
  })[0];
  expect(x.instant).toBe(times[1]);
  expect(() =>
    schedule(
      row("task", "Otra", { date: "2026-11-01T09:30", zone: "UTC" }),
      undefined,
      [x],
      options,
    ),
  ).toThrow(/Conflicto/);
});
