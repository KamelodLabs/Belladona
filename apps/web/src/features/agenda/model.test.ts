import { describe, expect, test } from "vitest";
import { isEntity } from "../../contracts";
import { row, visible } from "../overview/model";
import {
  applyRecalc,
  liveRecalc,
  canWrite,
  confirm,
  dayParts,
  groups,
  monthDays,
  parseSentence,
  parseStored,
  parseTyped,
  remindersOf,
  shortDay,
  weekDays,
  when,
} from "./model";

const MX = "America/Mexico_City";
const task = (fields: object = {}) =>
  row("task", "Plazo", { id: "t1", ...fields });

describe("contract", () => {
  test("accepts a deadline and rejects unknown keys and impossible days", () => {
    const ok = task({ date: "2027-01-12", deadline: { source: "manual" } });
    expect(isEntity(ok)).toBe(true);
    expect(isEntity(task({ deadline: { source: "manual", x: 1 } }))).toBe(
      false,
    );
    expect(isEntity(task({ deadline: { source: "guess" } }))).toBe(false);
    expect(
      isEntity(
        task({
          deadline: {
            source: "calculated",
            trace: { trigger: { label: "a", day: "2027-02-30" } },
          },
        }),
      ),
    ).toBe(false);
  });
});

describe("dates", () => {
  test("a stored date that is not one never throws and has no day", () => {
    for (const date of ["nope", "2027-02-30", "9999-01-01", "2027-01-01T99:99"])
      expect(when(task({ date }), MX).day).toBeUndefined();
    expect(shortDay("garbage")).toBe("—");
    expect(dayParts("2027-13-01")).toBeUndefined();
  });
  test("an instant shows in the reader's zone and the matter's below", () => {
    // 18:00 in Paris is 11:00 in Mexico City.
    const t = task({
      date: "2027-01-15T18:00",
      zone: "Europe/Paris",
      instant: Date.parse("2027-01-15T17:00:00Z"),
    });
    expect(when(t, MX)).toMatchObject({
      day: "2027-01-15",
      time: "11:00",
      away: { time: "18:00", city: "París" },
    });
  });
  test("crossing midnight moves the day", () => {
    const t = task({ date: "2027-01-16T01:00", zone: "Europe/Paris" });
    expect(when(t, MX)).toMatchObject({ day: "2027-01-15", time: "18:00" });
  });
  test("daylight saving gives the right hour in the other zone", () => {
    const at = (date: string) =>
      when(task({ date, zone: "Europe/Madrid" }), MX).time;
    // Spain changes on 28 March 2027; Mexico City does not.
    expect(at("2027-03-27T12:00")).toBe("05:00");
    expect(at("2027-03-29T12:00")).toBe("04:00");
  });
  test("same wall time in both zones shows one line", () => {
    const t = task({ date: "2027-01-12T10:00", zone: MX });
    expect(when(t, MX).away).toBeUndefined();
  });
});

describe("list", () => {
  test("groups by day around today", () => {
    const of = (date?: string) =>
      task({ id: date ?? "none", date, tag: "Plazo procesal" });
    const g = groups(
      ["2027-01-08", "2027-01-12", "2027-01-13", "2027-01-17", "2027-01-18"]
        .map(of)
        .concat(of()),
      "2027-01-12",
      MX,
    );
    expect(g.map((x) => [x.title, x.note, x.tasks.length])).toEqual([
      ["Sin fecha", "1 · falta fijarla", 1],
      ["Vencidos", "1 · vencieron antes de hoy", 1],
      ["Hoy", "martes 12 ene", 1],
      ["Mañana", "miércoles 13 ene", 1],
      ["Esta semana", "14 a 17 ene", 1],
      ["Después", "desde el 18 ene", 1],
    ]);
  });
  test("done items and undated plain tasks are not listed", () => {
    const g = groups(
      [task({ status: "Hecha", date: "2027-01-12" }), task({ tag: "Tarea" })],
      "2027-01-12",
      MX,
    );
    expect(g).toEqual([]);
  });
  test("the month grid starts on Monday and the week runs to Sunday", () => {
    const m = monthDays("2027-01");
    expect([m[0], m.length, m.at(-1)]).toEqual([
      "2026-12-28",
      35,
      "2027-01-31",
    ]);
    expect(weekDays("2027-01-12")).toEqual([
      "2027-01-11",
      "2027-01-12",
      "2027-01-13",
      "2027-01-14",
      "2027-01-15",
      "2027-01-16",
      "2027-01-17",
    ]);
  });
});

describe("gates", () => {
  const items = [
    row("member", "Ana", { id: "m1", email: "ana@x.test" }),
    row("member", "Ext", { id: "m2", email: "ext@x.test" }),
    row("case", "Uno", { id: "c1", team: ["m2"] }),
    row("case", "Dos", { id: "c2" }),
    row("task", "a", { id: "a", matter: "c1", text: "nota interna" }),
    row("task", "b", { id: "b", matter: "c2" }),
    row("task", "c", { id: "c", matter: "c2", owner: "m2" }),
    row("task", "d", { id: "d", matter: "c1", confirmed: false }),
  ];
  const dates = (p: object) =>
    visible(p, items).filter((d) => d.kind === "task");
  test("an external sees only the dates of matters assigned to their member id", () => {
    const mine = dates({ external: "Sí", email: "ext@x.test" });
    expect(mine.map((d) => d.id)).toEqual(["a"]);
    expect(mine[0]).not.toHaveProperty("text");
    expect(dates({ external: "Sí", email: "no@x.test" })).toEqual([]);
  });
  test("a link guest sees no date", () => {
    expect(dates({ guest: "c1" })).toEqual([]);
  });
  test("readers, externals, guests and archived matters cannot write", () => {
    expect(canWrite({ role: "Editor", name: "Ana" })).toBe(true);
    expect(canWrite({ role: "Lector" })).toBe(false);
    expect(canWrite({ role: "Editor", external: "Sí" })).toBe(false);
    expect(canWrite({ role: "Editor", guest: "c1" })).toBe(false);
    const reader = row("case", "x", { readers: ["Ana"] });
    expect(canWrite({ role: "Editor", name: "Ana" }, reader)).toBe(false);
  });
  test("a proposed deadline has no reminder until a person confirms", () => {
    const t = task({
      confirmed: false,
      deadline: { source: "calculated", reminders: [3] },
    });
    expect(remindersOf(t)).toEqual([]);
    const done = confirm(t, "Ana", 5);
    expect(done.confirmed).toBe(true);
    expect(done.deadline!.confirmedBy).toEqual({ by: "Ana", at: 5 });
    expect(remindersOf(done)).toEqual([3]);
  });
  test("a recalculation moves calculated dates and keeps the manual one", () => {
    const calc = task({
      id: "a",
      date: "2027-01-28",
      confirmed: true,
      deadline: { source: "calculated", reminders: [3] },
    });
    const manual = task({
      id: "b",
      date: "2027-01-21",
      deadline: { source: "manual" },
    });
    const moved = task({ id: "c", date: "2027-01-30", confirmed: true });
    const next = applyRecalc(
      [calc, manual, moved],
      [
        {
          id: "a",
          current: "2027-01-28",
          next: "2027-02-02",
          result: "changes",
        },
        {
          id: "b",
          current: "2027-01-21",
          next: "2027-01-25",
          result: "changes",
        },
        {
          id: "c",
          current: "2027-01-29",
          next: "2027-02-01",
          result: "changes",
        },
      ],
    );
    expect(next.map((t) => [t.id, t.date, t.confirmed])).toEqual([
      ["a", "2027-02-02", false],
    ]);
  });
  test("a comparison only announces the dates it can still move", () => {
    const item = (id: string) => ({
      id,
      name: id,
      why: "",
      current: "2027-01-28",
      next: "2027-02-02",
      result: "changes" as const,
    });
    const tasks = [
      task({ id: "a", date: "2027-01-28" }),
      task({ id: "moved", date: "2027-02-02" }),
    ];
    expect(
      liveRecalc(tasks, ["a", "moved", "gone"].map(item)).map((i) => i.result),
    ).toEqual(["changes", "same", "same"]);
  });
});

describe("new", () => {
  const matters = [
    row("case", "Altavista vs. Comercial Nébula", { id: "nebula" }),
    row("case", "Marca LUMBRE", { id: "marca" }),
  ];
  test("a sentence gives type, day and matter", () => {
    expect(
      parseSentence(
        "Contestación de demanda Nébula, notificada 5 ene",
        matters,
        "2027-01-12",
      ),
    ).toEqual({ type: "Plazo procesal", day: "2027-01-05", matter: "nebula" });
  });
  test("typed days are read or refused", () => {
    expect(parseTyped("5 ene 2027", "2027-01-12")).toBe("2027-01-05");
    expect(parseTyped("2027-02-01", "2027-01-12")).toBe("2027-02-01");
    expect(parseTyped("31 feb 2027", "2027-01-12")).toBeUndefined();
    expect(parseTyped("mañana", "2027-01-12")).toBeUndefined();
  });
  test("stored JSON is validated at the boundary", () => {
    const ok = (v: unknown): v is number => typeof v === "number";
    expect(parseStored("[1,2]", ok)).toEqual([1, 2]);
    expect(parseStored('[1,"a"]', ok)).toEqual([1]);
    expect(parseStored("{", ok)).toEqual([]);
    expect(parseStored(undefined, ok)).toEqual([]);
  });
});
