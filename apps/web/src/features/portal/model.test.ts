import { expect, test, vi } from "vitest";
import type { Delivery, Share } from "../../contracts";
import {
  checkUpload,
  cleanAnswer,
  displayName,
  linkState,
  lockMs,
  mail,
  maxUpload,
  portalView,
  portalCode,
  onSubmit,
  progress,
  tryCode,
  writable,
} from "./model";

const share: Share = {
  id: "s1",
  kind: "share",
  name: "Addendum",
  at: 1,
  token: "tok",
  matter: "m1",
  expires: "2027-02-07",
  status: "Activo",
  sentAt: 1,
  download: true,
  items: [
    { id: "q", label: "¿Quién firma?", type: "text" },
    { id: "d", label: "¿Desde cuándo?", type: "date" },
    { id: "o", label: "¿Fiador?", type: "option", options: ["Sí", "No"] },
    { id: "f", label: "Poder", type: "file" },
    { id: "x", label: "Borrador secreto", type: "text", draft: true },
  ],
  copies: [{ id: "doc", kind: "doc", name: "Copia v3", text: "texto", at: 1 }],
};
const delivery = (over: Partial<Delivery>): Delivery => ({
  id: "r",
  kind: "delivery",
  name: "a.pdf",
  at: 5,
  matter: "m1",
  parent: "s1",
  ...over,
});

test("a link is open only when sent, unexpired and not revoked", () => {
  expect(linkState(share, "2027-02-07")).toBe("open");
  expect(linkState(share, "2027-02-08")).toBe("expired");
  expect(linkState({ ...share, status: "Revocado" }, "2027-01-01")).toBe(
    "revoked",
  );
  expect(linkState({ ...share, status: "Completado" }, "2027-01-01")).toBe(
    "open",
  );
  for (const bad of [
    undefined,
    { ...share, token: undefined },
    { ...share, sentAt: undefined },
    { ...share, expires: undefined },
    { ...share, pin: "1234" },
    { ...share, trash: true },
    { ...share, status: "Borrador" },
  ])
    expect(linkState(bad, "2027-01-01")).toBe("invalid");
});

test("five wrong codes lock for fifteen minutes, also for the right one", () => {
  let attempts = { failed: 0 } as { failed: number; until?: number };
  for (let i = 0; i < 4; i++)
    attempts = tryCode(attempts, "000000", "123456", 1000).attempts;
  expect(attempts).toEqual({ failed: 4 });
  const fifth = tryCode(attempts, "000000", "123456", 1000);
  expect(fifth.attempts.until).toBe(1000 + lockMs);
  expect(tryCode(fifth.attempts, "123456", "123456", 2000).ok).toBe(false);
  const later = tryCode(fifth.attempts, "000000", "123456", 1000 + lockMs);
  expect(later.attempts).toEqual({ failed: 1 });
  expect(tryCode(fifth.attempts, "123456", "123456", 1000 + lockMs)).toEqual({
    ok: true,
    attempts: { failed: 0 },
  });
});

test("an upload needs an allowed extension, the matching type and size", () => {
  const ok = { name: "poder.pdf", type: "application/pdf", size: 10 };
  expect(checkUpload(ok)).toMatchObject({ ok: true, name: "poder.pdf" });
  expect(checkUpload({ ...ok, type: "text/html" }).ok).toBe(false);
  expect(checkUpload({ ...ok, type: "" }).ok).toBe(false);
  expect(checkUpload({ ...ok, name: "poder.html" }).ok).toBe(false);
  expect(checkUpload({ ...ok, name: "poder.pdf.exe" }).ok).toBe(false);
  expect(checkUpload({ ...ok, name: "a.svg", type: "image/svg+xml" }).ok).toBe(
    false,
  );
  expect(checkUpload({ ...ok, size: 0 }).ok).toBe(false);
  expect(checkUpload({ ...ok, size: maxUpload + 1 })).toEqual({
    ok: false,
    reason: "size",
  });
});

test("a file name is for reading only: no path, control or bidi characters", () => {
  expect(displayName("..\\..\\etc/pass\u202Ewd<>.pdf")).toBe("passwd.pdf");
  expect(displayName("...")).toBe("archivo");
  const long = displayName("a".repeat(300) + ".pdf");
  expect(long).toHaveLength(120);
  expect(long.endsWith(".pdf")).toBe(true);
});

test("a guest answers only visible, open items with valid values", () => {
  expect(cleanAnswer(share, [], "q", "  Ana  ")).toBe("  Ana  ");
  expect(cleanAnswer(share, [], "q", "a".repeat(5000))).toHaveLength(4000);
  expect(cleanAnswer(share, [], "d", "2027-03-01")).toBe("2027-03-01");
  expect(cleanAnswer(share, [], "d", "mañana")).toBeUndefined();
  expect(cleanAnswer(share, [], "o", "No")).toBe("No");
  expect(cleanAnswer(share, [], "o", "Tal vez")).toBeUndefined();
  expect(cleanAnswer(share, [], "f", "x")).toBeUndefined();
  expect(cleanAnswer(share, [], "x", "x")).toBeUndefined();
  expect(cleanAnswer(share, [], "otro", "x")).toBeUndefined();
  for (const status of ["Por revisar", "Aceptado"])
    expect(
      writable(share, [delivery({ item: "q", status })], "q"),
    ).toBeUndefined();
  for (const status of ["Borrador", "Corregir"])
    expect(
      writable(share, [delivery({ item: "q", status })], "q"),
    ).toBeTruthy();
});

test("the guest view carries no draft, internal note or other request", () => {
  const view = portalView(
    share,
    [
      delivery({
        id: "r1",
        item: "f",
        status: "Corregir",
        issue: "INTERNO problema",
        cite: "INTERNO cita",
        review: "Sube uno vigente.",
      }),
      delivery({ id: "r2", item: "q", parent: "s2", text: "OTRA solicitud" }),
      delivery({ id: "r3", item: "q", matter: "m2", text: "OTRO asunto" }),
    ],
    "Despacho",
  );
  expect(JSON.stringify(view)).not.toMatch(
    /INTERNO|OTRA|OTRO|secreto|m1|tok|a\.pdf/,
  );
  expect(view.items.map((i) => i.id)).toEqual(["q", "d", "o", "f"]);
  expect(view.items[3]).toMatchObject({
    note: "Sube uno vigente.",
    done: false,
  });
  expect(
    portalView({ ...share, download: false }, [], "D").delivered[0]!.text,
  ).toBeUndefined();
});

test("progress counts answered items and received files", () => {
  const view = portalView(
    share,
    [
      delivery({ id: "1", item: "q", text: "Ana", status: "Borrador" }),
      delivery({ id: "2", item: "d", text: "", status: "Borrador" }),
      delivery({ id: "3", item: "f", file: "3", status: "Por revisar" }),
    ],
    "D",
  );
  expect(progress(view)).toEqual({ done: 2, total: 4 });
});

test("only a plain address becomes a mail link", () => {
  expect(mail("msolis@ibarrasolis.mx")).toBe("mailto:msolis@ibarrasolis.mx");
  expect(mail("javascript:alert(1)")).toBeUndefined();
  expect(mail("a@b.mx?bcc=x@y.mx")).toBeUndefined();
});

test("without the demo flag a request link accepts no code at all", () => {
  expect(portalCode()).toBeUndefined();
  expect(tryCode({ failed: 0 }, "482913", portalCode(), 0).ok).toBe(false);
  vi.stubEnv("NEXT_PUBLIC_GALEEUZ_DEMO", "1");
  expect(portalCode()).toBe("482913");
  vi.unstubAllEnvs();
});

test("what a client has not sent stays a draft until the send", () => {
  const upload = delivery({
    id: "u",
    item: "f",
    file: "u",
    status: "Borrador",
  });
  const cleared = delivery({
    id: "s1:q",
    item: "q",
    text: " ",
    status: "Borrador",
  });
  const returned = delivery({ id: "old", item: "f", status: "Corregir" });
  const question = delivery({ id: "why", item: "q", status: "Corregir" });
  expect(
    onSubmit([upload, cleared, returned, question]).map((d) => [
      d.id,
      d.status,
    ]),
  ).toEqual([
    ["u", "Por revisar"],
    ["old", "Sustituido"],
  ]);
  // A file taken back replaces nothing.
  expect(onSubmit([returned, { ...upload, status: "Sustituido" }])).toEqual([]);
  expect(portalView(share, [upload], "").unsent).toBe(true);
  expect(portalView(share, [cleared], "").unsent).toBe(false);
});
