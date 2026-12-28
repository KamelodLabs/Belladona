import { expect, test, vi } from "vitest";
import { httpFeed, localFeed } from "./port";

test("the local link is replaced on issue and emptied on revoke", async () => {
  const write = vi.fn();
  const port = localFeed(write);
  const token = await port.issue();
  expect(token).toMatch(/^[a-z0-9]{32}$/);
  await port.revoke();
  expect(write.mock.calls).toEqual([
    [{ agendaFeed: token }],
    [{ agendaFeed: "" }],
  ]);
});

test("the server issues and revokes the token", async () => {
  const request = vi.fn(async (_: string, init: RequestInit) =>
    init.method === "DELETE"
      ? new Response(null, { status: 204 })
      : Response.json({ token: "abc12345" }),
  );
  const port = httpFeed("https://api.test", request as never);
  expect(await port.issue()).toBe("abc12345");
  await port.revoke();
  expect(request.mock.calls.map(([url, i]) => [i.method, url])).toEqual([
    ["POST", "https://api.test/v1/calendar/subscription"],
    ["DELETE", "https://api.test/v1/calendar/subscription"],
  ]);
});

test("the server's refusal is kept", async () => {
  const issue = (request: typeof fetch) =>
    httpFeed("https://api.test", request).issue();
  const reply = (status: number, code: string, message: string) =>
    vi.fn(async () =>
      Response.json({ code, message, requestId: "r" }, { status }),
    );
  await expect(issue(reply(401, "unauthorized", "x"))).rejects.toMatchObject({
    code: "unauthorized",
  });
  await expect(issue(reply(403, "forbidden", "No"))).rejects.toMatchObject({
    message: "No",
  });
  await expect(
    issue(vi.fn(async () => Promise.reject(new TypeError("offline")))),
  ).rejects.toMatchObject({ code: "unavailable" });
});
