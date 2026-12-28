import { expect, test, vi } from "vitest";
import { httpScheduler, localScheduler } from "./scheduler-port";

test("running now marks only that job for the local scheduler", async () => {
  const job = (id: string) => ({
    id,
    goal: "g",
    matter: "",
    ids: [],
    next: "2027-01-01T10:00",
    repeat: "Una vez",
  });
  const save = vi.fn();
  await localScheduler(() => [job("a"), job("b")], save).start("b");
  expect(save.mock.calls[0]![0]).toEqual([
    job("a"),
    { ...job("b"), manual: true },
  ]);
});

test("the server is asked to run the job, and its refusal is kept", async () => {
  const request = vi.fn(async () => new Response(null, { status: 204 }));
  await httpScheduler("https://api.test", request).start("a/b");
  expect(request).toHaveBeenCalledWith(
    "https://api.test/v1/agent/jobs/a%2Fb/run",
    expect.objectContaining({ method: "POST" }),
  );
  for (const [status, code] of [
    [401, "unauthorized"],
    [403, "forbidden"],
  ] as const)
    await expect(
      httpScheduler(
        "https://api.test",
        vi.fn(async () =>
          Response.json({ code, message: "x", requestId: "r" }, { status }),
        ),
      ).start("a"),
    ).rejects.toMatchObject({ code });
  await expect(
    httpScheduler(
      "https://api.test",
      vi.fn(async () => Promise.reject(new TypeError("offline"))),
    ).start("a"),
  ).rejects.toMatchObject({ code: "unavailable" });
});

const two = () =>
  ["a", "b"].map((id) => ({
    id,
    goal: "g",
    matter: "",
    ids: [],
    next: "2027-01-01T10:00",
    repeat: "Semanal",
  }));

test("pause, resume and delete touch only that job", async () => {
  const save = vi.fn();
  const port = localScheduler(two, save);
  await port.pause("b", true);
  await port.pause("b", false);
  await port.remove("a");
  expect(save.mock.calls.map((c) => c[0])).toEqual([
    [two()[0], { ...two()[1], paused: true }],
    [two()[0], { ...two()[1], paused: false }],
    [two()[1]],
  ]);
});

test("the server pauses, resumes and deletes, and its refusal is kept", async () => {
  const request = vi.fn(async () => new Response(null, { status: 204 }));
  const port = httpScheduler("https://api.test", request as never);
  await port.pause("a/b", true);
  await port.pause("a/b", false);
  await port.remove("a/b");
  const url = "https://api.test/v1/agent/jobs/a%2Fb";
  expect(
    (request.mock.calls as unknown as [string, RequestInit][]).map(
      ([u, init]) => [init.method, u, init.body],
    ),
  ).toEqual([
    ["PATCH", url, '{"paused":true}'],
    ["PATCH", url, '{"paused":false}'],
    ["DELETE", url, undefined],
  ]);
  await expect(
    httpScheduler(
      "https://api.test",
      vi.fn(async () =>
        Response.json(
          { code: "conflict", message: "Falta un documento", requestId: "r" },
          { status: 409 },
        ),
      ),
    ).pause("a", false),
  ).rejects.toMatchObject({ message: "Falta un documento" });
});
