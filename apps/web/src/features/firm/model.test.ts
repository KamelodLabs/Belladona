import { describe, expect, test } from "vitest";
import { isEntity, isFirmData, type FirmData } from "../../contracts";
import { firmCanon } from "./fixtures";
import {
  acceptInvite,
  actorOf,
  areaCount,
  currentArea,
  offeredArea,
  splitDeviations,
  authority,
  changes,
  filterAudit,
  emailDomain,
  run,
  verifiableDomain,
  type Command,
} from "./model";

const now = Date.parse("2027-01-12T11:00:00");
const firm = firmCanon();
const owner = "ms",
  admin = "di",
  member = "fr",
  restricted = "lc",
  outsider = "jo";
const act = (by: string, c: Command, f: FirmData = firm) => run(f, by, c, now);
const refused = (by: string, c: Command, f: FirmData = firm) =>
  expect(() => act(by, c, f)).toThrow();
const get = (f: FirmData, id: string) => f.members.find((m) => m.id === id)!;

describe("who is asking", () => {
  test("identity is the member id, never a name or an email", () => {
    expect(actorOf(firm, { memberId: "di" })?.id).toBe("di");
    expect(actorOf(firm, { memberId: "Mariana Solís" })).toBeUndefined();
    expect(actorOf(firm, { email: "msolis@ibarrasolis.mx" })).toBeUndefined();
  });
  test("readers and guests are nobody here", () => {
    expect(actorOf(firm, { memberId: "ms", role: "Lector" })).toBeUndefined();
    expect(actorOf(firm, { memberId: "ms", guest: "exp0" })).toBeUndefined();
  });
  test("a session marked external stays external", () => {
    const actor = actorOf(firm, { memberId: "ms", external: "Sí" });
    expect(actor?.external).toBe(true);
  });
});

describe("team", () => {
  test("members and restricted people manage nobody", () => {
    for (const by of [member, restricted, outsider, "nobody"]) {
      refused(by, {
        type: "invite",
        email: "x@ibarrasolis.mx",
        role: "member",
      });
      refused(by, { type: "role", id: member, role: "admin" });
      refused(by, { type: "remove", id: restricted });
      refused(by, { type: "ceiling", id: member, ceiling: 90 });
    }
  });
  test("nobody changes their own role, ceiling or membership", () => {
    refused(admin, { type: "role", id: admin, role: "member" });
    refused(admin, { type: "remove", id: admin });
    refused(admin, { type: "ceiling", id: admin, ceiling: 100 });
  });
  test("the owner is never removed or demoted", () => {
    refused(admin, { type: "remove", id: owner });
    refused(admin, { type: "role", id: owner, role: "member" });
    refused(owner, { type: "remove", id: owner });
  });
  test("an outside address is flagged and never becomes administrator", () => {
    const next = act(admin, {
      type: "invite",
      email: "ana@otra.mx",
      role: "member",
    });
    expect(next.invitations.at(-1)?.external).toBe(true);
    refused(admin, { type: "invite", email: "a@otra.mx", role: "admin" });
    refused(admin, { type: "role", id: outsider, role: "admin" });
  });
  test("an address is validated and not invited twice", () => {
    for (const email of ["", "ana", "a@b", "a b@ibarrasolis.mx"])
      refused(owner, { type: "invite", email, role: "member" });
    refused(owner, {
      type: "invite",
      email: "FRUEDA@ibarrasolis.mx",
      role: "member",
    });
  });
  test("an invite link works once, expires and matches the address", () => {
    const next = act(owner, {
      type: "invite",
      email: "nora@ibarrasolis.mx",
      role: "member",
    });
    const { token } = next.invitations.at(-1)!;
    expect(next.members).toHaveLength(firm.members.length);
    const joined = acceptInvite(next, token, "nora@ibarrasolis.mx", now + 1);
    expect(joined.members).toHaveLength(firm.members.length + 1);
    expect(() =>
      acceptInvite(joined, token, "nora@ibarrasolis.mx", now + 2),
    ).toThrow();
    expect(() =>
      acceptInvite(next, token, "otra@ibarrasolis.mx", now + 1),
    ).toThrow();
    expect(() =>
      acceptInvite(next, token, "nora@ibarrasolis.mx", now + 8 * 86400000),
    ).toThrow();
  });
  test("billing is granted only by someone who holds it, to an inside admin", () => {
    expect(
      get(act(owner, { type: "billing", id: admin, on: false }), admin).billing,
    ).toBe(false);
    refused(owner, { type: "billing", id: member, on: true });
    const two = act(owner, { type: "role", id: member, role: "admin" });
    const without = act(owner, { type: "billing", id: admin, on: false }, two);
    refused(admin, { type: "billing", id: member, on: true }, without);
    refused(admin, { type: "billing", id: admin, on: true }, without);
  });
});

describe("ownership", () => {
  const give: Command = {
    type: "transfer",
    to: admin,
    typedName: "Ibarra & Solís Abogados",
  };
  test("only the owner transfers it, naming the firm", () => {
    refused(admin, give);
    refused(owner, { ...give, typedName: "Ibarra" });
    refused(owner, { ...give, to: owner });
    refused(owner, { ...give, to: outsider });
  });
  test("there is still exactly one owner and the old one keeps billing", () => {
    const next = act(owner, give);
    expect(next.ownerId).toBe(admin);
    expect(get(next, owner)).toMatchObject({ role: "admin", billing: true });
    // A second transfer from the stale owner is refused.
    refused(owner, { ...give, to: member }, next);
  });
});

describe("publishing and settings", () => {
  const book = firm.playbooks[0]!;
  const rules = book.rules.map((r, i) => (i ? r : { ...r, about: "Cambiada" }));
  test("a draft changes nothing until it is published", () => {
    const drafted = act(member, { type: "draft", id: book.id, rules });
    expect(drafted.playbooks[0]!.rules).toEqual(book.rules);
    expect(drafted.playbooks[0]!.version).toBe(book.version);
    refused(member, { type: "publish", id: book.id, draftAt: now }, drafted);
    const out = act(
      admin,
      { type: "publish", id: book.id, draftAt: now },
      drafted,
    );
    expect(out.playbooks[0]!.version).toBe(book.version + 1);
    expect(out.playbooks[0]!.rules).toEqual(rules);
  });
  test("a newer draft than the one seen is not published", () => {
    const drafted = act(member, { type: "draft", id: book.id, rules });
    refused(admin, { type: "publish", id: book.id, draftAt: now - 1 }, drafted);
  });
  test("restricted and external people write no draft", () => {
    refused(restricted, { type: "draft", id: book.id, rules });
    refused(outsider, { type: "draft", id: book.id, rules });
  });
  test("only an inside administrator changes firm settings", () => {
    refused(member, { type: "firm", values: { autonomy: "matter" } });
    expect(
      act(admin, { type: "firm", values: { language: "en-GB" } }).language,
    ).toBe("en-GB");
    refused(admin, {
      type: "firm",
      values: { ownerId: admin } as never,
    });
  });
  test("an unknown command does nothing", () => {
    refused(owner, { type: "erase-audit" } as never);
  });
});

describe("audit and authority", () => {
  test("every change writes who, what and when, and keeps the past", () => {
    const next = act(owner, { type: "role", id: member, role: "admin" });
    expect(next.audit.slice(0, -1)).toEqual(firm.audit);
    expect(next.audit.at(-1)).toMatchObject({ by: owner, at: now });
    expect(isFirmData(next)).toBe(true);
  });
  test("an external person never confirms, publishes or buys", () => {
    const person = { ...get(firm, admin), external: true };
    for (const action of [
      "client",
      "counterpart",
      "playbook",
      "deadline",
      "share",
      "buy",
    ] as const)
      expect(authority(firm, person, action)).not.toBe("confirm");
  });
  test("only the owner and billing administrators buy", () => {
    expect(authority(firm, get(firm, admin), "buy")).toBe("confirm");
    const without = { ...get(firm, admin), billing: false };
    expect(authority(firm, without, "buy")).toBe("ask");
  });
  test("public mailboxes never verify a firm", () => {
    expect(verifiableDomain("ana@gmail.com")).toBeUndefined();
    expect(verifiableDomain("ana@OUTLOOK.com")).toBeUndefined();
    expect(verifiableDomain("ana@ibarrasolis.mx")).toBe("ibarrasolis.mx");
    expect(emailDomain("sin arroba")).toBe("");
  });
  test("the record is validated strictly at the boundary", () => {
    const record = { id: "firm", kind: "firm", name: "Firma", at: 1 };
    expect(isEntity({ ...record, data: firm })).toBe(true);
    expect(isEntity({ ...record, data: { ...firm, extra: 1 } })).toBe(false);
    const bad = { ...firm, members: [{ ...firm.members[0], isOwner: true }] };
    expect(isEntity({ ...record, data: bad })).toBe(false);
  });
});

test("an own rule keeps how it is counted and who added it", () => {
  const rule = {
    type: "rule",
    jurisdiction: "cdmx",
    name: "Contestación",
    how: "9 días hábiles desde la notificación",
    source: "Acuerdo interno",
  } as const;
  expect(run(firm, owner, rule, now).rules.at(-1)).toMatchObject({
    how: rule.how,
    by: owner,
  });
  expect(() => run(firm, owner, { ...rule, how: " " }, now)).toThrow();
  expect(() => run(firm, member, rule, now)).toThrow();
});

describe("proposals", () => {
  const book = firm.playbooks[0]!;
  const proposal = book.proposals[0]!;
  const decide = (approve: boolean): Command => ({
    type: "proposal",
    id: book.id,
    proposal: proposal.id,
    approve,
  });
  const at = (rules: FirmData["playbooks"][number]["rules"]) =>
    rules.find((r) => r.id === proposal.rule)!;
  const before = at(book.rules);

  test("approving adds an alternative and publishes it; the standard stays", () => {
    const next = act(owner, decide(true)).playbooks[0]!;
    expect(at(next.rules).standard).toEqual(before.standard);
    expect(at(next.rules).fallbacks).toEqual([
      ...before.fallbacks,
      { text: proposal.after, why: proposal.why },
    ]);
    expect(next.version).toBe(book.version + 1);
    expect(next.publishedBy).toBe(owner);
    expect(next.draft).toBeUndefined();
  });
  test("a pending draft stays pending and gains the alternative too", () => {
    const rules = book.rules.map((r) => ({ ...r, about: "en borrador" }));
    const drafted = act(member, { type: "draft", id: book.id, rules });
    const next = act(owner, decide(true), drafted).playbooks[0]!;
    expect(at(next.rules).about).toBe(before.about);
    expect(at(next.draft!.rules).about).toBe("en borrador");
    expect(at(next.draft!.rules).fallbacks).toHaveLength(
      before.fallbacks.length + 1,
    );
  });
  test("rejecting changes no rule and externals decide nothing", () => {
    expect(act(owner, decide(false)).playbooks[0]!.rules).toEqual(book.rules);
    refused(outsider, decide(true));
    refused(member, decide(true));
  });
});

describe("playbook facts", () => {
  const book = firm.playbooks[0]!;
  const facts: Command = {
    type: "facts",
    id: book.id,
    area: "Civil",
    party: "Arrendador",
    law: "España",
  };
  test("only who may publish changes area, party and law", () => {
    expect(act(owner, facts).playbooks[0]).toMatchObject({
      area: "Civil",
      party: "Arrendador",
      law: "España",
    });
    refused(member, facts);
    refused(owner, { ...facts, area: " " });
  });
});

test("the publish summary lists what the draft changes", () => {
  const book = firm.playbooks[0]!;
  const rules = book.rules.map((r, i) =>
    i
      ? r
      : {
          ...r,
          standard: { ...r.standard, text: "Nuevo estándar" },
          fallbacks: [...r.fallbacks, { text: "Otra salida", why: "" }],
        },
  );
  expect(changes(book)).toEqual([]);
  expect(changes({ ...book, draft: { rules, by: "fr", at: now } })).toEqual([
    [book.rules[0]!.topic, "Postura preferida: Nuevo estándar"],
    ["Alternativa", "Se agrega: Otra salida"],
  ]);
});

test("the audit filters by person, matter, type and date", () => {
  const all = firm.audit;
  expect(filterAudit(all, {}, now)).toEqual(all);
  expect(filterAudit(all, { kind: "Agente" }, now).map((e) => e.who)).toEqual(
    all.filter((e) => e.kind === "Agente").map((e) => e.who),
  );
  expect(filterAudit(all, { kind: "Agente" }, now).length).toBeGreaterThan(0);
  const later = now + 432e5;
  const recent = filterAudit(all, { days: 1 }, later);
  expect(recent.every((e) => e.at > later - 864e5)).toBe(true);
  expect(recent.length).toBeLessThan(all.length);
});

test("a run detail is validated like the rest of the record", () => {
  const entry = firm.audit.find((e) => e.run)!;
  const bad = {
    ...firm,
    audit: [{ ...entry, run: [{ title: "x", rows: [], extra: 1 }] }],
  };
  expect(isFirmData(firm)).toBe(true);
  expect(isFirmData(bad)).toBe(false);
});

describe("practice areas", () => {
  const rename: Command = {
    type: "area-rename",
    name: "Mercantil",
    to: "Trade",
  };
  test("renaming reaches playbooks, templates and what was classified", () => {
    const next = act(owner, rename);
    expect(next.areas[0]).toBe("Trade");
    expect(next.playbooks[0]?.area).toBe("Trade");
    expect(next.templates.some((t) => t.area === "Mercantil")).toBe(false);
    expect(currentArea(next, "Mercantil")).toBe("Trade");
    const again = act(
      owner,
      { type: "area-rename", name: "Trade", to: "Comercio" },
      next,
    );
    expect(currentArea(again, "Mercantil")).toBe("Comercio");
    expect(isFirmData(again)).toBe(true);
  });
  test("archiving stops offering an area and changes nothing classified", () => {
    const next = act(owner, { type: "area-archive", name: "Mercantil" });
    expect(next.areas).not.toContain("Mercantil");
    expect(next.archivedAreas).toContain("Mercantil");
    expect(next.playbooks[0]?.area).toBe("Mercantil");
    expect(offeredArea(next, "Mercantil")).toBeUndefined();
    const back = act(owner, { type: "area", name: "Mercantil" }, next);
    expect(back.archivedAreas).not.toContain("Mercantil");
    expect(isFirmData(back)).toBe(true);
  });
  test("counts follow the current name", () => {
    const tags = ["Litigio mercantil", "Litigio", "Civil", undefined];
    expect(areaCount(firm, "Litigio", tags)).toBe(2);
  });
  test("only an administrator, and never onto a name in use", () => {
    refused(member, rename);
    refused(member, { type: "area-archive", name: "Civil" });
    refused(owner, { type: "area-rename", name: "Mercantil", to: "Civil" });
    refused(owner, { type: "area-rename", name: "Nada", to: "Algo" });
    refused(owner, { type: "area-rename", name: "Mercantil", to: " " });
  });
});

test("the chosen rule is listed apart from the other deviations", () => {
  const book = firm.playbooks[0]!;
  const [main, rest] = splitDeviations(book, "r4");
  expect(main.map((d) => d.rule)).toEqual(["r4"]);
  expect(rest).toHaveLength(book.deviations.length - 1);
});
