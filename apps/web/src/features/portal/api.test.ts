import { afterEach, describe, expect, test, vi } from "vitest";
import type { Entity } from "../../contracts";
import { row } from "../overview/model";
import { localRepository } from "../overview/repository";
import { httpPortal } from "./http";
import { localPortal } from "./local";

const memory = () => {
  const kept = new Map<string, string>();
  return {
    getItem: (k: string) => kept.get(k) ?? null,
    setItem: (k: string, v: string) => void kept.set(k, v),
    removeItem: (k: string) => void kept.delete(k),
  } as Storage;
};

function local(share: Partial<Extract<Entity, { kind: "share" }>> = {}) {
  vi.stubEnv("NEXT_PUBLIC_GALEEUZ_DEMO", "1");
  const storage = memory();
  const items: Entity[] = [
    row("share", "Solicitud", {
      id: "s",
      matter: "m",
      token: "tok",
      status: "Activo",
      sentAt: 1,
      expires: "2999-01-01",
      email: "rosa@cliente.mx",
      recipient: "Rosa",
      items: [{ id: "q", label: "¿Quién firma?", type: "text" }],
      at: 1,
      ...share,
    }),
    row("doc", "SECRETO interno", { id: "d", matter: "m" }),
  ];
  const repo = localRepository(
    () => storage,
    () => ({ items, prefs: { firm: "Despacho", memberId: "PRIVADO" } }),
  );
  return { portal: localPortal(repo, () => storage), repo };
}

afterEach(() => vi.unstubAllEnvs());

describe("local adapter", () => {
  test("an unknown link says nothing and a revoked one stays revoked", async () => {
    expect(await local().portal.open("nope")).toEqual({ state: "invalid" });
    const { portal } = local({ status: "Revocado" });
    expect(await portal.open("tok")).toEqual({
      state: "revoked",
      firm: "Despacho",
    });
    await expect(portal.verify("tok", "482913")).rejects.toMatchObject({
      code: "not_found",
    });
  });

  test("nothing is read without the code, and only the allowlist after it", async () => {
    const { portal } = local();
    expect(await portal.open("tok")).toMatchObject({
      state: "open",
      sentTo: "r••••@cliente.mx",
    });
    await expect(portal.view("tok")).rejects.toMatchObject({
      code: "unauthorized",
    });
    expect(await portal.verify("tok", "000000")).toEqual({
      result: "wrong",
      left: 4,
    });
    expect(await portal.verify("tok", "482913")).toEqual({ result: "ok" });
    expect(JSON.stringify(await portal.view("tok"))).not.toMatch(
      /SECRETO|PRIVADO|tok|rosa@/,
    );
    await portal.leave("tok");
    await expect(portal.view("tok")).rejects.toThrow();
  });

  test("five wrong codes lock the link", async () => {
    const { portal } = local();
    for (let i = 0; i < 4; i++) await portal.verify("tok", "000000");
    expect(await portal.verify("tok", "000000")).toMatchObject({
      result: "locked",
    });
    expect(await portal.open("tok")).toHaveProperty("lockedUntil");
  });

  test("an answer is saved and sent; revoking stops further writes", async () => {
    const { portal, repo } = local();
    await portal.verify("tok", "482913");
    await portal.answer("tok", "q", "Rosa");
    await portal.submit("tok");
    expect((await portal.view("tok")).submitted).toMatchObject({
      done: 1,
      total: 1,
    });
    const share = await repo.get("s");
    await repo.update("s", { status: "Revocado" } as never, share.at);
    await expect(portal.answer("tok", "q", "x")).rejects.toMatchObject({
      code: "not_found",
    });
  });

  test("without the demo flag no code is accepted", async () => {
    const { portal } = local();
    vi.stubEnv("NEXT_PUBLIC_GALEEUZ_DEMO", "");
    expect(await portal.verify("tok", "482913")).toMatchObject({
      result: "wrong",
    });
  });
});

describe("HTTP adapter", () => {
  const answer = (status: number, body?: unknown) =>
    vi.fn<typeof fetch>(async () =>
      body === undefined
        ? new Response(null, { status })
        : Response.json(body, { status }),
    );
  const api = (request: typeof fetch) =>
    httpPortal("https://api.test", request);
  const problem = (code: string, message: string) => ({
    code,
    message,
    requestId: "r",
  });

  test("asks only the link's own endpoints", async () => {
    const request = answer(200, { state: "invalid" });
    expect(await api(request).open("a/b")).toEqual({ state: "invalid" });
    expect(request.mock.calls[0]![0]).toBe("https://api.test/v1/portal/a%2Fb");
    const write = answer(204);
    await api(write).answer("t", "q", "Sí");
    expect(write).toHaveBeenCalledWith(
      "https://api.test/v1/portal/t/items/q/answer",
      expect.objectContaining({
        method: "PUT",
        credentials: "include",
        body: '{"value":"Sí"}',
      }),
    );
  });

  test("errors keep the server's message and never leave the portal", async () => {
    const assign = vi.fn();
    vi.stubGlobal("window", {});
    vi.stubGlobal("location", { pathname: "/p/t", search: "", assign });
    await expect(
      api(answer(401, problem("unauthorized", "Pide otro código."))).view("t"),
    ).rejects.toThrow("Pide otro código.");
    expect(assign).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
    await expect(
      api(answer(409, problem("conflict", "Ese punto ya cerró."))).submit("t"),
    ).rejects.toThrow("Ese punto ya cerró.");
    await expect(
      api(vi.fn(async () => Promise.reject(new TypeError()))).open("t"),
    ).rejects.toMatchObject({ code: "unavailable" });
  });

  test("a file is checked here and judged by the server", async () => {
    const request = answer(204);
    const html = new File(["x"], "a.html", { type: "text/html" });
    expect(await api(request).upload("t", "f", html)).toBe("type");
    expect(request).not.toHaveBeenCalled();
    const pdf = new File(["x"], "a.pdf", { type: "application/pdf" });
    expect(await api(request).upload("t", "f", pdf)).toBeUndefined();
    expect(request.mock.calls[0]![1]!.body).toBeInstanceOf(FormData);
  });

  test("an unexpected body is refused", async () => {
    await expect(api(answer(200, {})).view("t")).rejects.toMatchObject({
      code: "internal",
    });
  });
});
