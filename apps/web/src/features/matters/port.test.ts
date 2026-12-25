import { expect, test, vi } from "vitest";
import { row, type DB } from "../overview/model";
import { localRepository } from "../overview/repository";
import { httpConflicts, localConflicts } from "./port";

const parties = { client: "Norte", counterparty: "Acme SA", related: "" };

test("the local check searches every stored matter", async () => {
  const db: DB = {
    items: [row("case", "Previo", { counterparty: "Acme, S.A." })],
    prefs: {},
  };
  const port = localConflicts(
    localRepository(
      () =>
        ({
          getItem: () => JSON.stringify(db),
          setItem: () => {},
        }) as unknown as Storage,
    ),
  );
  expect(await port.check(parties)).toMatchObject({
    result: "possible",
    matches: [{ role: "contraparte", matter: "Previo" }],
  });
});

const answer = (body: unknown, status = 200) =>
  vi.fn(async () => new Response(JSON.stringify(body), { status }));
const found = { result: "clear", searched: ["Acme"], matches: [] };

test("the server check posts the names and checks the answer", async () => {
  const request = answer(found);
  const port = httpConflicts("https://api.test/", request);
  expect(await port.check(parties)).toEqual(found);
  expect(request).toHaveBeenCalledWith(
    "https://api.test/v1/conflict-checks",
    expect.objectContaining({ body: JSON.stringify(parties) }),
  );
  await expect(
    httpConflicts("https://api.test", answer({})).check(parties),
  ).rejects.toMatchObject({ code: "internal" });
});

test("the server check keeps the server's refusal", async () => {
  const check = (request: typeof fetch) =>
    httpConflicts("https://api.test", request).check(parties);
  const error = (code: string, message: string) => ({
    code,
    message,
    requestId: "r",
  });
  await expect(
    check(answer(error("unauthorized", "x"), 401)),
  ).rejects.toMatchObject({ code: "unauthorized" });
  await expect(
    check(answer(error("invalid", "Falta el cliente"), 400)),
  ).rejects.toMatchObject({ message: "Falta el cliente" });
  await expect(
    check(vi.fn(async () => Promise.reject(new TypeError("offline")))),
  ).rejects.toMatchObject({ code: "unavailable" });
});
