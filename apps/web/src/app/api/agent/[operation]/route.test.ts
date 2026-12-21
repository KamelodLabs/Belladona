import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { NextRequest } from "next/server";
import { GET, POST } from "./route";

const context = (operation: string) => ({
  params: Promise.resolve({ operation }),
});
const host = "https://workspace.invalid";
const chat = { messages: [{ role: "user", content: "Consulta ficticia" }] };
function request(
  data: object,
  origin = host,
  cookie = "__Host-galeeuz=test-session; unrelated=private",
) {
  const body = JSON.stringify(data);
  return new NextRequest(host + "/api/agent/chat", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin,
      cookie,
      "content-length": String(new TextEncoder().encode(body).length),
    },
    body,
  });
}
beforeEach(() => {
  vi.stubEnv("GALEEUZ_AGENT_ORIGIN", "https://managed.invalid");
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.json({ message: { content: "Respuesta" } })),
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

test("el navegador no puede elegir destino, modelo ni proveedor", async () => {
  for (const option of ["model", "provider", "url"]) {
    expect(
      (await POST(request({ ...chat, [option]: "externo" }), context("chat")))
        .status,
    ).toBe(400);
  }
  expect(
    (await POST(request(chat, "https://other.invalid"), context("chat")))
      .status,
  ).toBe(403);
  expect((await POST(request(chat, host, ""), context("chat"))).status).toBe(
    503,
  );
  expect((await POST(request(chat), context("other"))).status).toBe(404);
  expect(fetch).not.toHaveBeenCalled();
});
test("sin servicio la aplicación no sale del origen ni expone configuración", async () => {
  vi.stubEnv("GALEEUZ_AGENT_ORIGIN", undefined);
  expect(await (await GET(request(chat), context("status"))).json()).toEqual({
    available: false,
  });
  expect((await POST(request(chat), context("chat"))).status).toBe(503);
  expect(fetch).not.toHaveBeenCalled();
});
test("la sesión se valida en el servicio de confianza sin reenviar cookies ajenas", async () => {
  const response = await POST(request(chat), context("chat"));
  expect(response.status).toBe(200);
  const [url, opts] = vi.mocked(fetch).mock.calls[0];
  expect(url).toBe("https://managed.invalid/chat");
  expect(opts?.redirect).toBe("error");
  const headers = new Headers(opts?.headers);
  expect(headers.get("authorization")).toBe("Bearer test-session");
  expect(headers.has("cookie")).toBe(false);
  expect(response.headers.get("cache-control")).toContain("no-store");
});
test("los fallos del proveedor no filtran mensajes internos", async () => {
  vi.mocked(fetch).mockResolvedValueOnce(
    new Response("dato interno", { status: 500 }),
  );
  const response = await POST(request(chat), context("chat"));
  expect(response.status).toBe(502);
  expect(await response.text()).toBe("");
});
