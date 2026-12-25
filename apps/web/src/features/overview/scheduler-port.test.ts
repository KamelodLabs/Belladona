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
