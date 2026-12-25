import { expect, test } from "vitest";
import { demos } from "../agent/demo";
import { usageCanon } from "../usage/fixtures";
import { row, type DB } from "./model";
import { inboxItems, text, when } from "./inbox";

const now = new Date(2027, 0, 12, 12, 0); // a Tuesday
const weekStartedNow = () =>
  row("usage", "Uso", {
    id: "usage",
    data: {
      ...usageCanon(),
      week: {
        startedAt: now.getTime(),
        resetsAt: now.getTime() + 7 * 86_400_000,
      },
    },
  });
const db = (prefs: Record<string, string> = {}): DB => ({
  prefs: prefs as DB["prefs"],
  items: [
    row("case", "Plaza Reforma", { id: "m1" }),
    row("client", "Grupo Altavista", { id: "c1" }),
    row("task", "Contestar", {
      id: "t1",
      matter: "m1",
      date: "2027-01-12T14:00",
      status: "Pendiente",
    }),
    row("task", "Alegatos", {
      id: "t2",
      matter: "m1",
      date: "2027-02-12T14:00",
      status: "Pendiente",
    }),
    row("delivery", "Respuesta", {
      id: "e1",
      matter: "m1",
      status: "Por revisar",
    }),
  ],
});

test("today's data gives due deadlines and client answers", () => {
  expect(inboxItems(db(), now).map((i) => [i.type, text(i)])).toEqual([
    ["deadline_soon", "Contestar vence hoy"],
    ["client_response", "Respuesta respondió la solicitud"],
  ]);
});

test("an archived notice and a muted kind stay out", () => {
  const data = db({ delivery: "No" });
  data.items.push(
    row("inbox", "inbox", {
      id: "inbox",
      data: { notices: [], archived: { "": ["deadline:t1"] } },
    }),
  );
  expect(inboxItems(data, now)).toEqual([]);
});

test("nothing is pending in an empty firm", () => {
  expect(inboxItems({ items: [], prefs: {} as DB["prefs"] }, now)).toEqual([]);
});

test("the time says today, yesterday or the date", () => {
  expect(when(new Date(2027, 0, 12, 9, 58).getTime(), now)).toBe("9:58");
  expect(when(new Date(2027, 0, 11, 17, 15).getTime(), now)).toBe("ayer 17:15");
  expect(when(new Date(2027, 0, 8, 10, 0).getTime(), now)).toBe("8 ene");
});

test("un aviso redactado por el servidor usa su propio título", () => {
  expect(
    text({ type: "confirmation", values: { titulo: "Confirmar envío" } }),
  ).toBe("Confirmar envío");
});

test("an archived matter sends no reminder", () => {
  const db = {
    prefs: {},
    items: [
      { id: "m", kind: "case" as const, name: "M", at: 1 },
      {
        id: "t",
        kind: "task" as const,
        name: "Plazo",
        matter: "m",
        date: "2027-01-12T10:00",
        at: 1,
      },
    ],
  };
  const now = new Date("2027-01-12T10:00:00");
  expect(inboxItems(db, now)).toHaveLength(1);
  db.items[0] = { ...db.items[0]!, archived: { by: "Ana", at: 2 } } as never;
  expect(inboxItems(db, now)).toHaveLength(0);
});

test("a deadline nobody confirmed sends no reminder", () => {
  const task = {
    id: "t",
    kind: "task" as const,
    name: "Plazo",
    date: "2027-01-12T10:00",
    confirmed: false,
    at: 1,
  };
  const db = { prefs: {}, items: [task] };
  expect(inboxItems(db, new Date("2027-01-12T10:00:00"))).toHaveLength(0);
});

test("after the weekly reset one notice lists the paused runs", () => {
  const data = db({ alerts: "Desactivar" });
  data.items.push(
    weekStartedNow(),
    row("chat", "Cronología", {
      id: "p1",
      at: now.getTime() - 1000,
      messages: [{ q: "q", a: "", events: demos.pausado.events }],
    }),
  );
  const notice = inboxItems(data, now).find((i) => i.type === "runs_ready")!;
  expect(text(notice)).toBe("1 trabajo en pausa listo para reanudar");
  expect(notice.runs?.map((r) => r.id)).toEqual(["p1"]);
  expect(notice.values.detalle).toContain("No se reanudan solos");
});

test("the reset is dated as the frame writes it", () => {
  const data = db({ alerts: "Desactivar" });
  data.items.push(
    weekStartedNow(),
    row("chat", "Cronología", {
      id: "p1",
      at: now.getTime() - 1000,
      messages: [{ q: "q", a: "", events: demos.pausado.events }],
    }),
  );
  const notice = inboxItems(data, now).find((i) => i.type === "runs_ready")!;
  expect(notice.values.detalle).toContain("hoy, mar 12 ene, a las 12:00");
});

test("a task without a date raises no deadline", () => {
  const data = db();
  data.items.push(
    row("task", "Sin fecha", { id: "t3", matter: "m1", status: "Pendiente" }),
  );
  expect(inboxItems(data, now).map((i) => i.id)).not.toContain("deadline:t3");
});

test("one request gives one notice, however many items it brought", () => {
  const items = ["q1", "q2"].map((id) =>
    row("delivery", id, { id, parent: "req", status: "Por revisar" }),
  );
  expect(
    inboxItems({ items, prefs: {} as DB["prefs"] }, now).map((i) => i.id),
  ).toEqual(["delivery:q1"]);
});

test("an answer is signed by the person it was sent to, not the company", () => {
  const items = [
    ...db().items.filter((i) => i.id !== "e1"),
    row("case", "Plaza Reforma", { id: "m2", client: "c1" }),
    row("share", "Solicitud", {
      id: "s1",
      matter: "m2",
      recipient: "Rodrigo Mendoza",
    }),
    row("delivery", "q1", {
      id: "e2",
      matter: "m2",
      parent: "s1",
      status: "Por revisar",
    }),
  ];
  expect(
    inboxItems({ ...db(), items }, now)
      .filter((i) => i.type === "client_response")
      .map(text),
  ).toEqual(["Rodrigo Mendoza respondió la solicitud"]);
});

test("a notice about dates leaves once there is nothing left to decide", () => {
  const notice = (id: string, more: object) => ({
    id,
    group: "review" as const,
    at: 0,
    values: {},
    ...more,
  });
  const notices = [
    notice("open", { type: "deadline_recalculated", targetId: "r1" }),
    notice("done", { type: "deadline_recalculated", targetId: "r2" }),
    notice("dates", {
      type: "confirmation",
      targetId: "d1",
      values: { propuestas: "si" },
    }),
    notice("read", {
      type: "confirmation",
      targetId: "d2",
      values: { propuestas: "si" },
    }),
  ];
  const data: DB = {
    prefs: {} as DB["prefs"],
    items: [
      row("inbox", "inbox", {
        id: "inbox",
        data: { notices: notices as never },
      }),
      row("agenda", "agenda", {
        id: "agenda",
        data: {
          recalculations: [{ id: "r1" }],
          proposals: [
            { docId: "d1", items: [{ id: "p1" }] },
            { docId: "d2", items: [] },
          ],
        } as never,
      }),
    ] as DB["items"],
  };
  expect(inboxItems(data, now).map((i) => i.id)).toEqual(["open", "dates"]);
});
