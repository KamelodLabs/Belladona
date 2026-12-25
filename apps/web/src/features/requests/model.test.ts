import { expect, test } from "vitest";
import type { RequestItem } from "../../contracts";
import { firmOf } from "../firm/data";
import { actorOf } from "../firm/model";
import { row } from "../overview/model";
import {
  canSend,
  checks,
  deliverable,
  keepDraft,
  mayChange,
  savedDraft,
  sendable,
} from "./model";

const items: RequestItem[] = [
  { id: "a", label: "¿Quién firma?", type: "text" },
  { id: "b", label: "  ", type: "text" },
  { id: "c", label: "Borrador", type: "text", draft: true },
  { id: "d", label: "Acta", type: "file" },
];

test("only who may write to the client sends; an external never", () => {
  const firm = firmOf(
    [
      row("member", "Ana", { id: "a", tag: "Propietario" }),
      row("member", "Ext", { id: "e", tag: "Editor" }),
    ],
    {},
  );
  const may = (session: Record<string, string>) =>
    canSend(firm, actorOf(firm, session));
  expect(may({ memberId: "a" })).toBe(true);
  expect(may({ memberId: "e" })).toBe(true);
  expect(may({ memberId: "e", external: "Sí" })).toBe(false);
  expect(may({ memberId: "a", role: "Lector" })).toBe(false);
  expect(may({ memberId: "a", guest: "m" })).toBe(false);
  expect(may({})).toBe(false);
  const outside = { ...firm.members[1]!, external: true };
  expect(canSend(firm, outside)).toBe(false);
});

test("only accepted items with a question are sent, to a real address", () => {
  const draft = {
    name: "Rodrigo",
    email: "r@x.mx",
    expires: "2027-02-07",
    items,
    ids: [],
  };
  expect(sendable(draft, "2027-01-01").items.map((i) => i.id)).toEqual([
    "a",
    "d",
  ]);
  expect(sendable(draft, "2027-01-01").problem).toBeUndefined();
  expect(
    sendable({ ...draft, email: "nadie" }, "2027-01-01").problem,
  ).toBeTruthy();
  expect(sendable(draft, "2027-03-01").problem).toBeTruthy();
  expect(sendable({ ...draft, items: [] }, "2027-01-01").problem).toBeTruthy();
});

test("the outbound check says who receives and whether they are the contact", () => {
  const base = {
    name: "Rodrigo",
    email: "R@x.mx",
    items: [items[0]!, items[3]!],
    delivered: ["Addendum v3"],
  };
  const [to, leaves, clean, claim] = checks({ ...base, contact: "r@x.mx" });
  expect(to).toMatchObject({
    ok: true,
    detail: "R@x.mx · contacto del cliente en este expediente",
  });
  expect(leaves!.detail).toBe("1 pregunta, 1 archivo por subir y Addendum v3");
  expect(clean!.ok).toBe(true);
  expect(claim).toBeUndefined();
  expect(checks({ ...base, contact: "o@x.mx" })[0]!.ok).toBe(false);
  expect(checks({ ...base, unverified: "No hace falta fiador" })[3]!.ok).toBe(
    false,
  );
});

test("a revoked link is never brought back, an expired one is not returned", () => {
  const today = "2027-01-10";
  const live = { status: "Completado", expires: "2027-02-01" };
  for (const kind of ["extend", "revoke", "return"] as const) {
    expect(mayChange(live, kind, today)).toBe(true);
    expect(mayChange({ ...live, status: "Revocado" }, kind, today)).toBe(false);
    expect(mayChange(undefined, kind, today)).toBe(false);
  }
  const over = { status: "Activo", expires: "2027-01-09" };
  expect(mayChange(over, "return", today)).toBe(false);
  expect(mayChange(over, "extend", today)).toBe(true);
});

test("only the current text of a clean document of the matter is delivered", () => {
  const doc = (id: string, fields = {}) =>
    row("doc", id + ".docx", { id, matter: "m", text: "vigente", ...fields });
  const found = deliverable(
    [
      doc("ok", { versions: [{ name: "ok", text: "antes", at: 1 }] }),
      doc("gone", { trash: true }),
      doc("elsewhere", { matter: "x" }),
      doc("open", { conflicts: [{}] }),
    ],
    "m",
  );
  expect(found.map((d) => [d.id, d.name, d.text, d.versions?.length])).toEqual([
    ["ok", "ok", "vigente", 1],
  ]);
});

test("an unsent request is kept per matter and dropped once sent", () => {
  const form = {
    name: "Ana",
    email: "ana@x.mx",
    span: 15,
    items: [{ id: "q", label: "¿Quién firma?", type: "text" as const }],
    ids: ["d1"],
  };
  const one = keepDraft("", "m1", form);
  const two = keepDraft(one, "m2", { ...form, name: "Luis" });
  expect(savedDraft(two, "m1")).toEqual(form);
  expect(savedDraft(two, "m2")?.name).toBe("Luis");
  expect(savedDraft(keepDraft(two, "m1"), "m1")).toBeUndefined();
  expect(savedDraft("not json", "m1")).toBeUndefined();
});
