import { expect, test } from "vitest";
import type { Entity, Matter, Task } from "../../contracts";
import {
  active,
  amount,
  canCreate,
  checkConflict,
  defaultsFor,
  dueNote,
  filterMatters,
  nextSteps,
  noResults,
  nextDeadline,
  shareState,
  stagesOf,
  workCounts,
} from "./model";

const today = "2027-01-12";
const matter = (id: string, fields: Partial<Matter> = {}): Matter => ({
  id,
  kind: "case",
  name: id,
  at: 0,
  ...fields,
});
const task = (id: string, fields: Partial<Task>): Task => ({
  id,
  kind: "task",
  name: id,
  at: 0,
  ...fields,
});

test("each matter shows its own currency, stages and language", () => {
  const mx = defaultsFor("mx-cdmx");
  const fr = defaultsFor("fr-paris");
  expect([mx.currency, mx.language]).toEqual(["MXN", "Español"]);
  expect([fr.currency, fr.language]).toEqual(["USD", "Inglés y español"]);
  expect(stagesOf("lease")).toContain("Negociación");
  expect(stagesOf("arbitration")).toContain("Laudo");
  expect(stagesOf("arbitration")).not.toContain("Negociación");
  expect(amount({ amount: "185000", currency: "MXN", monthly: true })).toBe(
    "MXN 185,000/mes",
  );
  expect(amount({ amount: "4800000", currency: "USD" })).toBe("USD 4,800,000");
  expect(amount()).toBe("—");
});

test("a deadline says how far it is and colours what is urgent", () => {
  expect(dueNote("2027-01-11", today)).toEqual(["Vencido ayer", "issue"]);
  expect(dueNote("2027-01-12", today)).toEqual(["Vence hoy", "review"]);
  expect(dueNote("2027-01-13", today)).toEqual(["Vence mañana", "review"]);
  expect(dueNote("2027-01-15", today)).toEqual(["Vence en 3 días", "review"]);
  expect(dueNote("2027-01-19", today)).toEqual(["En 7 días", ""]);
  expect(dueNote("2027-01-02", today)).toEqual(["Vencido", "issue"]);
});

test("the next deadline is the earliest open one of the matter", () => {
  const tasks = [
    task("a", { matter: "m", date: "2027-01-20T10:00" }),
    task("b", { matter: "m", date: "2027-01-15T10:00" }),
    task("c", { matter: "m", date: "2027-01-01T10:00", status: "Hecha" }),
    task("d", { matter: "x", date: "2027-01-02T10:00" }),
  ];
  expect(nextDeadline("m", tasks, today)?.id).toBe("b");
  const late = task("e", { matter: "m", date: "2027-01-08T10:00" });
  expect(nextDeadline("m", [late, ...tasks], today)?.id).toBe("b");
  expect(nextDeadline("m", [late], today)?.id).toBe("e");
});

const rows = [
  matter("Plaza", { tag: "Mercantil", place: "México · CDMX", owner: "Ana" }),
  matter("Nordhaven", {
    tag: "Arbitraje",
    place: "París · ley inglesa",
    owner: "Diego",
  }),
  matter("Lumbre", { tag: "Corporativo", place: "España · Madrid" }),
];

test("filters combine and search ignores accents", () => {
  const none = { q: "", area: [], place: [], stage: [], owner: [] };
  expect(filterMatters(rows, none)).toHaveLength(3);
  expect(filterMatters(rows, { ...none, q: "nordha" })).toHaveLength(1);
  expect(
    filterMatters(rows, { ...none, area: ["Arbitraje"], place: ["España"] }),
  ).toHaveLength(0);
  expect(filterMatters(rows, { ...none, place: ["México"] })).toHaveLength(1);
});

test("no results says which combination is empty and where else to look", () => {
  expect(noResults(rows, { area: ["Arbitraje"], place: ["España"] })).toBe(
    "Ningún expediente de Arbitraje tiene jurisdicción en España. Hay 1 en París · ley inglesa.",
  );
});

test("an archived matter and everything in it is in no list", () => {
  const items: Entity[] = [
    matter("a", { archived: { by: "Ana", at: 1 } }),
    matter("b"),
    task("t", { matter: "a" }),
    task("u", { matter: "b" }),
  ];
  expect(active(items).map((x) => x.id)).toEqual(["b", "u"]);
});

const others = [
  matter("Altavista vs. Comercial Nébula", {
    folio: "1184/2026",
    owner: "Diego Ibarra",
    counterparty: "Comercial Nébula, S.A.",
  }),
];
const clients = ["Grupo Altavista, S.A. de C.V."];

test("a new matter cannot be created while the conflict check is open", () => {
  const run = (client: string, counterparty: string, related = "") =>
    checkConflict({ client, counterparty, related }, others, clients, 5);

  const missing = run("Grupo Altavista, S.A. de C.V.", "");
  expect(missing.result).toBe("not_run");
  expect(canCreate(missing)).toBe(false);

  const clear = run(
    "Grupo Altavista, S.A. de C.V.",
    "Desarrollos Insurgentes Sur, S.A. de C.V.",
    "Grupo Insurgentes Sur, S.C. · fiadora",
  );
  expect(clear.result).toBe("clear");
  expect(clear.searched).toEqual([
    "Grupo Altavista, S.A. de C.V.",
    "Desarrollos Insurgentes Sur, S.A. de C.V.",
    "Grupo Insurgentes Sur, S.C.",
  ]);
  expect(canCreate(clear)).toBe(true);

  const hit = run("Grupo Altavista, S.A. de C.V.", "comercial nebula");
  expect(hit.result).toBe("possible");
  expect(hit.matches[0]?.matter).toBe("Altavista vs. Comercial Nébula");
  expect(canCreate(hit)).toBe(false);
  // Suing a client of the firm is a conflict too.
  expect(run("Otro", "Grupo Altavista").result).toBe("possible");

  const waiver = { reason: "No es adverso", by: "Mariana Solís", at: 9 };
  expect(canCreate({ ...hit, result: "waived", waiver })).toBe(true);
  expect(
    canCreate({ ...hit, result: "waived", waiver: { ...waiver, reason: " " } }),
  ).toBe(false);
});

test("what waits comes from the matter, or else from its open tasks", () => {
  const own = matter("m", {
    next: [{ kind: "ocr", title: "Sin texto", detail: "" }],
  });
  expect(nextSteps(own, [])).toHaveLength(1);
  const derived = nextSteps(matter("m"), [
    task("Contestar", {
      matter: "m",
      date: "2027-01-20T10:00",
      tag: "Término",
    }),
  ]);
  expect(derived).toMatchObject([{ title: "Contestar", due: "2027-01-20" }]);
});

test("work counts come from the human state of the citations", () => {
  const cite = (state: string) => ({ human: { state } });
  expect(
    workCounts({
      messages: [
        {
          q: "",
          a: "",
          citations: [
            cite("verified"),
            cite("verified"),
            cite("unverified"),
            cite("problem"),
          ] as never,
        },
      ],
    }),
  ).toEqual({ verified: 2, review: 0, unverified: 1, problem: 1 });
  expect(workCounts({ counts: { verified: 4 } })).toEqual({ verified: 4 });
});

test("a link is open, delivered or expired", () => {
  const share = { kind: "share" as const, id: "s", name: "s", at: 0 };
  expect(shareState({ ...share, expires: "2027-01-19" }, today)).toBe("open");
  expect(shareState({ ...share, status: "Completado" }, today)).toBe(
    "delivered",
  );
  expect(shareState({ ...share, expires: "2027-01-02" }, today)).toBe(
    "expired",
  );
});

const against = (counterparty: string, fields: Partial<Matter> = {}) =>
  checkConflict(
    { client: "Cliente Nuevo", counterparty, related: "" },
    [matter("m", fields)],
    [],
  );

test.each([
  ["Acme S. de R.L. de C.V.", "Acme"],
  ["Acme, S.A.P.I. de C.V.", "acme"],
  ["Acme S.A.B. de C.V.", "Acme S.A.S."],
  ["Acme GmbH", "Acme, Inc."],
  ["Acme LLC", "Acme Corp."],
  ["Acme Ltda.", "Acme S.L."],
  ["Construcciones Ácme, S.C. Ltd", "construcciones acme"],
])("%s is the same party as %s", (typed, known) => {
  expect(against(typed, { counterparty: known }).result).toBe("possible");
});

test("a name contained in another is a possible conflict, never clear", () => {
  const fields = { counterparty: "Grupo Comercial Nébula del Norte" };
  expect(against("Comercial Nébula", fields).result).toBe("possible");
  expect(
    against("Comercial Nébula del Norte y Asociados", {
      counterparty: "Comercial Nébula del Norte",
    }).result,
  ).toBe("possible");
  expect(against("Nébula Sur", fields).result).toBe("clear");
});

test("a name that is only a legal form is neither clear nor everyone", () => {
  const found = against("S.A. de C.V.", { counterparty: "Acme" });
  expect(found.result).toBe("possible");
  expect(found.matches).toEqual([
    { name: "S.A. de C.V.", role: "nombre incompleto" },
  ]);
  expect(against("Otra", { counterparty: "S.A." }).result).toBe("clear");
});

test("related parties of other matters are checked too", () => {
  const found = against("Fiadora Uno, S.C.", {
    counterparty: "Acme",
    related: "Otro · aval; Fiadora Uno · fiadora",
  });
  expect(found.matches).toEqual([
    { name: "Fiadora Uno, S.C.", role: "parte relacionada", matter: "m" },
  ]);
});

test("a matter without a type can still change stage", () => {
  expect(stagesOf(undefined, "En revisión")).toContain("Sentencia");
  expect(stagesOf(undefined, "Demanda")[0]).toBe("Demanda");
});

test("a step leaves once the date it points to is settled", async () => {
  const { nextSteps } = await import("./model");
  const step = (kind: "deadline" | "confirm", target: string) => ({
    kind,
    title: kind + " " + target,
    detail: "",
    target,
  });
  const matter = {
    id: "m",
    kind: "case",
    name: "M",
    at: 0,
    next: [
      step("deadline", "done"),
      step("confirm", "confirmed"),
      step("confirm", "open"),
      step("deadline", "confirmed"),
      step("deadline", "a-document"),
    ],
  } as never;
  const task = (id: string, more: object) =>
    ({ id, kind: "task", name: id, at: 0, matter: "m", ...more }) as never;
  expect(
    nextSteps(matter, [
      task("done", { status: "Hecha" }),
      task("confirmed", { confirmed: true }),
      task("open", { confirmed: false }),
    ]).map((s) => s.title),
  ).toEqual(["confirm open", "deadline confirmed", "deadline a-document"]);
});
