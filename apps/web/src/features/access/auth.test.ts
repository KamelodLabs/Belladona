import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { localAuth } from "./auth";
import { httpAuth } from "./http-auth";
import { codeLife } from "./model";

const memory = () => {
  const kept = new Map<string, string>();
  return {
    getItem: (k: string) => kept.get(k) ?? null,
    setItem: (k: string, v: string) => void kept.set(k, v),
  };
};

beforeEach(() => {
  vi.stubGlobal("localStorage", memory());
  vi.stubGlobal("sessionStorage", memory());
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

const email = "a@despacho.mx";
const login = { email, purpose: "login" } as const;

describe("local adapter", () => {
  test("no code is accepted without the demo flag", async () => {
    const auth = localAuth();
    await auth.sendCode(login);
    expect(await auth.verifyCode({ ...login, code: "123456" })).toBe("wrong");
    expect(await auth.session()).toBeNull();
  });

  test("the demo code signs in, expires, and needs a sent code", async () => {
    vi.stubEnv("NEXT_PUBLIC_GALEEUZ_DEMO", "1");
    let at = 1000;
    const auth = localAuth({
      now: () => at,
      profile: async () => ({ name: "Ana", email }),
    });
    expect(await auth.verifyCode({ ...login, code: "123456" })).toBe("expired");
    await auth.sendCode(login);
    at += codeLife;
    expect(await auth.verifyCode({ ...login, code: "123456" })).toBe("expired");
    await auth.sendCode(login);
    expect(await auth.verifyCode({ ...login, code: "123456" })).toBe("ok");
    expect(await auth.session()).toMatchObject({ name: "Ana", email });
    await auth.signOut();
    expect(await auth.session()).toBeNull();
  });

  test("after leaving the wrong account the invitation opens again", async () => {
    const auth = localAuth();
    expect(await auth.invitation("otra-cuenta")).toHaveProperty("signedIn");
    await auth.signOut();
    expect(await auth.invitation("otra-cuenta")).not.toHaveProperty("signedIn");
  });

  test("a closed invitation says nothing, an unknown one is null", async () => {
    const auth = localAuth();
    expect(await auth.invitation("vencida")).toEqual({ state: "expired" });
    expect(await auth.invitation("usada")).toEqual({ state: "accepted" });
    expect(await auth.invitation("constructor")).toBeNull();
    expect(await auth.invitation("ejemplo")).toMatchObject({
      state: "pending",
      role: "member",
    });
    await expect(auth.acceptInvitation("vencida", "Ana")).rejects.toMatchObject(
      { code: "not_found" },
    );
  });

  test("lists the firms stored here and the current one", async () => {
    localStorage.setItem(
      "galeeuz-workspaces",
      JSON.stringify([{ id: "dos", name: "Segundo" }]),
    );
    expect(await localAuth().workspaces()).toEqual({
      items: [{ id: "dos", name: "Segundo" }],
      current: "",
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
  const api = (request: typeof fetch) => httpAuth("https://api.test/", request);

  test("asks each endpoint with the session cookie", async () => {
    const request = answer(200, { result: "ok" });
    expect(await api(request).verifyCode({ ...login, code: "1" })).toBe("ok");
    expect(request).toHaveBeenCalledWith(
      "https://api.test/v1/auth/verify",
      expect.objectContaining({
        method: "POST",
        credentials: "include",
        body: JSON.stringify({ ...login, code: "1" }),
      }),
    );
    const sent = answer(204);
    await api(sent).acceptInvitation("t/1", "Ana");
    expect(sent.mock.calls[0]![0]).toBe(
      "https://api.test/v1/invitations/t%2F1/accept",
    );
  });

  test("401 means no session and sends the person to sign-in", async () => {
    const assign = vi.fn();
    vi.stubGlobal("window", {});
    vi.stubGlobal("location", { pathname: "/cases", search: "", assign });
    const request = answer(401, {
      code: "unauthorized",
      message: "Entra de nuevo.",
      requestId: "r",
    });
    expect(await api(request).session()).toBeNull();
    expect(assign).toHaveBeenCalledWith("/login?next=%2Fcases");
    await expect(api(request).workspaces()).rejects.toThrow("Entra de nuevo.");
    assign.mockClear();
    vi.stubGlobal("location", { pathname: "/verify", search: "", assign });
    await expect(api(request).workspaces()).rejects.toThrow();
    expect(assign).not.toHaveBeenCalled();
  });

  test("a 4xx keeps the server's message; an unknown invitation is null", async () => {
    const request = answer(403, {
      code: "forbidden",
      message: "Demasiados intentos.",
      requestId: "r",
    });
    await expect(api(request).sendCode(login)).rejects.toThrow(
      "Demasiados intentos.",
    );
    const missing = answer(404, {
      code: "not_found",
      message: "No existe.",
      requestId: "r",
    });
    expect(await api(missing).invitation("x")).toBeNull();
  });

  test("a network failure is `unavailable`", async () => {
    const request = vi.fn(async () => Promise.reject(new TypeError("offline")));
    await expect(api(request).workspaces()).rejects.toMatchObject({
      code: "unavailable",
    });
  });

  test("an unexpected body is refused", async () => {
    await expect(api(answer(200, {})).workspaces()).rejects.toMatchObject({
      code: "internal",
    });
  });
});

describe("sessions and second factor", () => {
  const stored: Record<string, string> = {};
  const auth = () =>
    localAuth({
      profile: async () => stored,
      save: async (values) => void Object.assign(stored, values),
    });

  test("a closed session stays closed and the current one cannot be closed", async () => {
    const [current, phone] = await auth().sessions();
    expect(current!.current).toBe(true);
    await auth().closeSession(phone!.id);
    await auth().closeSession(current!.id);
    expect((await auth().sessions()).map((s) => s.id)).not.toContain(phone!.id);
    expect((await auth().sessions())[0]!.id).toBe(current!.id);
    await auth().closeOtherSessions();
    expect(await auth().sessions()).toEqual([current]);
  });

  test("local mode reports the second factor and cannot change it", async () => {
    expect(await auth().secondFactor()).toMatchObject({
      enabled: true,
      manageable: false,
    });
    await expect(auth().disableSecondFactor()).rejects.toMatchObject({
      code: "forbidden",
    });
  });

  test("the HTTP adapter names each endpoint", async () => {
    const request = vi.fn<typeof fetch>(async (url, init) =>
      init?.method && init.method !== "GET" && !String(url).endsWith("factor")
        ? new Response(null, { status: 204 })
        : Response.json(
            String(url).endsWith("sessions")
              ? { items: [] }
              : init?.method === "POST"
                ? { url: "https://id.test/enroll" }
                : { enabled: false },
          ),
    );
    const api = httpAuth("https://api.test", request);
    await api.sessions();
    await api.closeSession("s/1");
    await api.closeOtherSessions();
    expect(await api.secondFactor()).toEqual({
      enabled: false,
      manageable: true,
    });
    expect(await api.enrollSecondFactor()).toBe("https://id.test/enroll");
    expect(
      request.mock.calls.map(
        ([url, init]) => `${init?.method ?? "GET"} ${url}`,
      ),
    ).toEqual([
      "GET https://api.test/v1/auth/sessions",
      "DELETE https://api.test/v1/auth/sessions/s%2F1",
      "DELETE https://api.test/v1/auth/sessions",
      "GET https://api.test/v1/auth/second-factor",
      "POST https://api.test/v1/auth/second-factor",
    ]);
  });
});
