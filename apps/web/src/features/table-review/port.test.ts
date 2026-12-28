import { expect, test, vi } from "vitest";
import { httpRuns, localRuns } from "./port";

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

test("a trial is a run over three documents that stores nothing", async () => {
  const column = {
    id: "c",
    name: "Renta",
    instruction: "",
    type: "text" as const,
    revision: 1,
  };
  const request = answer({
    cells: [{ docId: "a", columnId: "c", run: { state: "not_run" } }],
  });
  const port = httpRuns("https://api.test", request);
  expect(await port.trial(["a", "b", "d", "e"], [column])).toEqual([
    { docId: "a", columnId: "c", run: { state: "not_run" } },
  ]);
  expect(request).toHaveBeenCalledWith(
    "https://api.test/v1/reviews/sample-run",
    expect.objectContaining({
      method: "POST",
      body: JSON.stringify({ documentIds: ["a", "b", "d"], columns: [column] }),
    }),
  );
  const refused = (fake: typeof fetch) =>
    httpRuns("https://api.test", fake).trial(["a"], [column]);
  const error = (code: string, message: string) => ({
    code,
    message,
    requestId: "r",
  });
  await expect(
    refused(answer(error("unauthorized", "x"), 401)),
  ).rejects.toMatchObject({ code: "unauthorized" });
  await expect(
    refused(answer(error("forbidden", "Sin uso"), 403)),
  ).rejects.toMatchObject({ message: "Sin uso" });
  await expect(
    refused(vi.fn(async () => Promise.reject(new TypeError("offline")))),
  ).rejects.toMatchObject({ code: "unavailable" });
  await expect(refused(answer({ nope: 1 }))).rejects.toMatchObject({
    code: "internal",
  });
});

test("the local trial answers from the text of the first three documents", async () => {
  const docs = ["a", "b", "d", "e"].map((id) => ({
    id,
    text: "Renta: 100",
    at: 1,
  }));
  const cells = await localRuns(
    (id) => docs.find((d) => d.id === id) as never,
  ).trial(
    docs.map((d) => d.id),
    [{ id: "c", name: "Renta", instruction: "", type: "text", revision: 1 }],
  );
  expect(cells.map((c) => [c.docId, c.run.state])).toEqual([
    ["a", "answered"],
    ["b", "answered"],
    ["d", "answered"],
  ]);
});
