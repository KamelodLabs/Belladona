import { describe, expect, test } from "vitest";
import { firmCanon } from "../firm/fixtures";
import { usageCanon } from "./fixtures";
import {
  addDays,
  buyReset,
  changePlan,
  clock,
  currentWeek,
  level,
  longDay,
  parseUsage,
  pauseReason,
  planOf,
  previewPlan,
  resetOffer,
  usageNotices,
} from "./model";
import { resetAsk } from "./inbox";

const mx = "America/Mexico_City";
const at = (iso: string) => Date.parse(iso + "-06:00");
const bought = at("2027-01-13T10:40:00");
const firm = firmCanon();
const who = (id: string) => firm.members.find((m) => m.id === id)!;
const full = () => ({ ...usageCanon(), used: 100 });
const buy = (data = full(), id = "ms", now = bought, key = "k1") =>
  buyReset(data, firm, who(id), now, key);

describe("reset arithmetic", () => {
  test("bought Wed 13 Jan 10:40, the next reset is Wed 20 Jan 10:40", () => {
    const next = buy()!;
    expect(next.used).toBe(0);
    expect(next.week).toEqual({
      startedAt: bought,
      resetsAt: at("2027-01-20T10:40:00"),
    });
    expect(
      longDay(next.week.resetsAt, mx) + " " + clock(next.week.resetsAt, mx),
    ).toBe("miércoles 20 ene 10:40");
  });
  test("crosses a month boundary", () => {
    expect(addDays(at("2027-01-28T10:40:00"), 7, mx)).toBe(
      at("2027-02-04T10:40:00"),
    );
  });
  test("keeps the hour across a daylight-saving change", () => {
    // New York moves to summer time on 14 Mar 2027.
    const from = Date.parse("2027-03-10T10:40:00-05:00");
    expect(addDays(from, 7, "America/New_York")).toBe(
      Date.parse("2027-03-17T10:40:00-04:00"),
    );
  });
  test("an ended week rolls over, empty, on the same weekday and hour", () => {
    const rolled = currentWeek(usageCanon(), at("2027-01-27T12:00:00"));
    expect(rolled.week.startedAt).toBe(at("2027-01-25T09:00:00"));
    expect(rolled.used).toBe(0);
    expect(Object.values(rolled.members)).toEqual([0, 0, 0, 0]);
    expect(currentWeek(usageCanon(), bought).used).toBe(62);
  });
});

describe("thresholds", () => {
  test("levels follow the configured percentages", () => {
    expect([74, 75, 90, 100].map(level)).toEqual([
      "normal",
      "notice",
      "warning",
      "reached",
    ]);
  });
  test("one notice for the highest threshold passed", () => {
    const text = (used: number) =>
      usageNotices({ ...usageCanon(), used }).map((n) => n.title);
    expect(text(62)).toEqual([]);
    expect(text(75)).toEqual(["Uso al 75 %: queda el 25 % del límite semanal"]);
    expect(text(92)).toEqual(["Uso al 92 %: queda el 8 % del límite semanal"]);
    expect(text(100)[0]).toContain("Alcanzaron el límite semanal");
  });
});

describe("pause and resume", () => {
  const data = usageCanon();
  test("the firm limit stops everyone", () => {
    expect(pauseReason({ ...data, used: 100 }, who("ms"))).toBe("weekly_limit");
  });
  test("a ceiling stops only its person", () => {
    const at40 = { ...data, members: { ...data.members, fr: 40 } };
    expect(pauseReason(at40, who("fr"))).toBe("own_ceiling");
    expect(pauseReason(at40, who("lc"))).toBeUndefined();
  });
  test("an unpaid workspace only reads", () => {
    const unpaid = {
      ...data,
      billing: { state: "read_only" as const, since: "2027-02-15" },
    };
    expect(pauseReason(unpaid, who("ms"))).toBe("agent_read_only");
  });
});

describe("who may buy", () => {
  test("the owner and billing administrators", () => {
    expect(resetOffer(full(), firm, who("ms"), bought).state).toBe("available");
    expect(resetOffer(full(), firm, who("di"), bought).state).toBe("available");
    for (const id of ["fr", "lc"])
      expect(resetOffer(full(), firm, who(id), bought).state).toBe(
        "not_allowed",
      );
  });
  test("never an external, whatever the role", () => {
    const external = { ...who("di"), external: true };
    expect(buyReset(full(), firm, external, bought, "k")).toBeUndefined();
    expect(changePlan(full(), firm, external, "profesional")).toBeUndefined();
  });
  test("not below 90 %, not in the trial, at most four a month", () => {
    const offer = (data = full()) =>
      resetOffer(data, firm, who("ms"), bought).state;
    expect(offer({ ...full(), used: 89 })).toBe("too_early");
    expect(
      offer({
        ...full(),
        billing: {
          state: "trial",
          day: 9,
          days: 14,
          chargeOn: "2027-01-18",
        },
      }),
    ).toBe("unavailable_in_trial");
    expect(
      offer({
        ...full(),
        resets: [1, 2, 3, 4].map((d) => at(`2027-01-0${d}T10:00:00`)),
      }),
    ).toBe("monthly_maximum");
  });
  test("one key buys once; a refused card changes nothing", () => {
    const once = buy()!;
    expect(once.receipts[0]).toMatchObject({ total: 45, concept: "reset" });
    expect(buyReset(once, firm, who("ms"), bought + 1, "k1")).toBe(once);
    const refused = {
      ...full(),
      card: { ...full().card!, refuses: true },
    };
    expect(buy(refused)).toBeUndefined();
  });
});

describe("plans", () => {
  test("price by plan; an unknown plan has none", () => {
    expect(
      ["esencial", "profesional", "intensivo"].map((id) => planOf(id)!.reset),
    ).toEqual([45, 110, 270]);
    expect(planOf("gratis")).toBeUndefined();
  });
  test("going up charges the rest of the month and keeps what was used", () => {
    const up = previewPlan(
      usageCanon(),
      "profesional",
      at("2027-01-12T10:00:00"),
    );
    expect(up).toMatchObject({
      applies: "now",
      charge: 96.77,
      usedAfter: 21,
    });
  });
  test("going down waits for the end of the period", () => {
    const data = { ...usageCanon(), planId: "profesional" };
    expect(previewPlan(data, "esencial", bought)).toMatchObject({
      applies: "period_end",
      day: "2027-02-01",
      charge: 0,
    });
    const next = changePlan(data, firm, who("ms"), "esencial", bought)!;
    expect(next.planId).toBe("profesional");
    expect(next.change).toEqual({ planId: "esencial", from: "2027-02-01" });
  });
});

describe("stored data", () => {
  test("accepts the canon and refuses unknown keys and bad dates", () => {
    const good = usageCanon();
    expect(parseUsage(JSON.stringify(good))).toEqual(good);
    for (const bad of [
      { ...good, model: "x" },
      { ...good, week: { ...good.week, tokens: 1 } },
      { ...good, billing: { state: "active", nextCharge: "mañana" } },
      { ...good, planId: "gratis" },
      { ...good, card: { ...good.card, number: "1" } },
    ])
      expect(parseUsage(JSON.stringify(bad))).toBeUndefined();
    expect(parseUsage("{")).toBeUndefined();
  });
});

test("approving a request buys the reset for the run it was asked from", () => {
  expect(resetAsk({ targetId: "chat-7" })).toEqual({
    kind: "reset",
    runId: "chat-7",
  });
  expect(resetAsk({ targetId: "" })).toEqual({
    kind: "reset",
    runId: undefined,
  });
});
