import { expect, test, vi } from "vitest";
import { row, type DB, type Item } from "../overview/model";
import { localRepository } from "../overview/repository";
import { sample } from "../overview/sample";
import { httpLinks, localLinks } from "./port";

const share = () =>
  row("share", "Solicitud", {
    id: "s",
    matter: "a",
    status: "Activo",
    expires: "2999-01-01",
  });
const delivery = () =>
  row("delivery", "Póliza.pdf", {
    id: "d",
    matter: "a",
    parent: "s",
    status: "Por revisar",
  });

const firm = sample().items.find((d) => d.id === "firm")!;

function setup(extra: DB["prefs"] = {}) {
  const prefs = { memberId: "ms", ...extra };
  let raw = JSON.stringify({ items: [firm, share(), delivery()], prefs });
  const port = localLinks(
    localRepository(
      () =>
        ({
          getItem: () => raw,
          setItem: (_: string, v: string) => void (raw = v),
        }) as unknown as Storage,
    ),
  );
  return { port, read: () => (JSON.parse(raw) as DB).items as Item[] };
}

test("a link is revoked once, with its audit entry", async () => {
  const { port, read } = setup();
  expect((await port.revoke("s")).status).toBe("Revocado");
  expect(read().map((d) => d.kind)).toEqual([
    "event",
    "share",
    "firm",
    "delivery",
  ]);
  await expect(port.revoke("s")).rejects.toMatchObject({ code: "conflict" });
});

test("someone who cannot send cannot revoke", async () => {
  const { port, read } = setup({ external: "Sí", memberId: "nadie" });
  await expect(port.revoke("s")).rejects.toMatchObject({ code: "forbidden" });
  expect(read()).toHaveLength(3);
});

const answer = (body: unknown, status = 200) =>
  vi.fn(async () => new Response(JSON.stringify(body), { status }));

test("the server revokes by id and returns the stored request", async () => {
  const request = answer({ ...share(), status: "Revocado" });
  const port = httpLinks("https://api.test", request);
  expect((await port.revoke("a/b")).status).toBe("Revocado");
  expect(request).toHaveBeenCalledWith(
    "https://api.test/v1/shares/a%2Fb/revoke",
    expect.objectContaining({ method: "POST" }),
  );
});

test("the server adapter keeps the server's refusal", async () => {
  const revoke = (request: typeof fetch) =>
    httpLinks("https://api.test", request).revoke("s");
  const error = (code: string, message: string) => ({
    code,
    message,
    requestId: "r",
  });
  await expect(
    revoke(answer(error("unauthorized", "x"), 401)),
  ).rejects.toMatchObject({ code: "unauthorized" });
  await expect(
    revoke(answer(error("forbidden", "No puedes"), 403)),
  ).rejects.toMatchObject({ message: "No puedes" });
  await expect(
    revoke(vi.fn(async () => Promise.reject(new TypeError("offline")))),
  ).rejects.toMatchObject({ code: "unavailable" });
});

test("an extension adds thirty days, with its audit entry", async () => {
  const { port, read } = setup();
  const next = await port.extend("s");
  expect(next.expires! > share().expires!).toBe(true);
  expect(read().map((d) => d.name)).toContain("Enlace extendido · Solicitud");
  await port.revoke("s");
  await expect(port.extend("s")).rejects.toMatchObject({ code: "conflict" });
});

test("returning a document asks again and reopens the request", async () => {
  const { port, read } = setup();
  await port.giveBack("s", "d");
  expect(read().find((d) => d.id === "d")).toMatchObject({
    status: "Corregir",
  });
  expect(read().find((d) => d.id === "s")).toMatchObject({ status: "Activo" });
  await expect(port.giveBack("s", "nope")).rejects.toMatchObject({
    code: "conflict",
  });
});

test("only someone who can send extends or returns", async () => {
  const { port } = setup({ external: "Sí", memberId: "nadie" });
  await expect(port.extend("s")).rejects.toMatchObject({ code: "forbidden" });
  await expect(port.giveBack("s", "d")).rejects.toMatchObject({
    code: "forbidden",
  });
});

test("the server extends and returns by id", async () => {
  const request = answer(share());
  const port = httpLinks("https://api.test", request);
  await port.extend("s");
  await port.giveBack("s", "d/1");
  expect(request.mock.calls.map((c) => (c as unknown[])[0])).toEqual([
    "https://api.test/v1/shares/s/extend",
    "https://api.test/v1/shares/s/deliveries/d%2F1/return",
  ]);
  await expect(
    httpLinks(
      "https://api.test",
      answer({ code: "conflict", message: "Cambió", requestId: "r" }, 409),
    ).extend("s"),
  ).rejects.toMatchObject({ message: "Cambió" });
});

test("accepting a flagged delivery is a command with its audit entry", async () => {
  const { port, read } = setup();
  await port.accept("s", "d");
  expect(read().find((d) => d.id === "d")).toMatchObject({
    status: "Aceptado",
  });
  expect(read().some((d) => d.kind === "event")).toBe(true);
  await expect(port.accept("s", "nope")).rejects.toMatchObject({
    code: "conflict",
  });
  await expect(
    setup({ role: "Lector" }).port.accept("s", "d"),
  ).rejects.toMatchObject({ code: "forbidden" });
});
