import { expect, test, vi } from "vitest";
import { httpRuns } from "./port";

const answer = (body: unknown, status = 200) =>
  vi.fn(async () => new Response(JSON.stringify(body), { status }));
const cells = [{ docId: "d", columnId: "c" }];

test("a run is started, asked about and cancelled by review", async () => {
  const request = vi.fn(async (_: string, init: RequestInit) =>
    init.method === "DELETE"
      ? new Response(null, { status: 204 })
      : Response.json({ state: "running" }),
  );
  const port = httpRuns("https://api.test", request as never);
  expect(await port.start("r1", cells)).toEqual({ state: "running" });
  expect(await port.status("r1")).toEqual({ state: "running" });
  await port.cancel("r1");
  expect(request.mock.calls.map(([url, i]) => [i.method, url])).toEqual([
    ["POST", "https://api.test/v1/reviews/r1/run"],
    [undefined, "https://api.test/v1/reviews/r1/run"],
    ["DELETE", "https://api.test/v1/reviews/r1/run"],
  ]);
  expect(request.mock.calls[0]![1].body).toBe(JSON.stringify({ cells }));
});

test("the server's refusal is kept", async () => {
  const start = (request: typeof fetch) =>
    httpRuns("https://api.test", request).start("r1", cells);
  const error = (code: string, message: string) => ({
    code,
    message,
    requestId: "r",
  });
  await expect(
    start(answer(error("unauthorized", "x"), 401)),
  ).rejects.toMatchObject({ code: "unauthorized" });
  await expect(
    start(answer(error("forbidden", "Sin uso"), 403)),
  ).rejects.toMatchObject({ message: "Sin uso" });
  await expect(
    start(vi.fn(async () => Promise.reject(new TypeError("offline")))),
  ).rejects.toMatchObject({ code: "unavailable" });
});
