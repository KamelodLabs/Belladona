import { expect, test, vi } from "vitest";
import { row, type DB, type Item } from "../overview/model";
import { localRepository } from "../overview/repository";
import { sample } from "../overview/sample";
import { httpLinks, localLinks } from "./port";

const share = () =>
  row("share", "Solicitud", { id: "s", matter: "a", status: "Activo" });

const firm = sample().items.find((d) => d.id === "firm")!;

function setup(extra: DB["prefs"] = {}) {
  const prefs = { memberId: "ms", ...extra };
  let raw = JSON.stringify({ items: [firm, share()], prefs });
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
  expect(read().map((d) => d.kind)).toEqual(["event", "share", "firm"]);
  await expect(port.revoke("s")).rejects.toMatchObject({ code: "conflict" });
});

test("someone who cannot send cannot revoke", async () => {
  const { port, read } = setup({ external: "Sí", memberId: "nadie" });
  await expect(port.revoke("s")).rejects.toMatchObject({ code: "forbidden" });
  expect(read()).toHaveLength(2);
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
