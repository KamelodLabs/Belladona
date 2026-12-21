import type { NextRequest } from "next/server";

type Context = { params: Promise<{ operation: string }> };
const noStore = { "Cache-Control": "private, no-store" };
const reject = (status: number) =>
  new Response(null, { status, headers: noStore });

// Only the deployment can select a gateway. It must authenticate the opaque
// session and authorize the tenant and tool on every request, including retries.
function gateway(req: NextRequest) {
  const origin = process.env.GALEEUZ_AGENT_ORIGIN;
  const session = req.cookies.get("__Host-galeeuz")?.value;
  if (!origin || !session || !/^[A-Za-z0-9._~-]{1,4096}$/.test(session)) return;
  try {
    const url = new URL(origin);
    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      url.origin !== origin
    )
      return;
    return { origin, session };
  } catch {
    return;
  }
}

export async function GET(req: NextRequest, context: Context) {
  if ((await context.params).operation !== "status") return reject(404);
  return Response.json({ available: !!gateway(req) }, { headers: noStore });
}

export async function POST(req: NextRequest, context: Context) {
  const { operation } = await context.params;
  if (operation !== "chat" && operation !== "tools") return reject(404);
  const target = gateway(req);
  if (!target) return reject(503);
  if (
    req.headers.get("origin") !== req.nextUrl.origin ||
    req.headers.get("content-type")?.split(";")[0] !== "application/json"
  )
    return reject(403);
  const length = Number(req.headers.get("content-length"));
  if (!Number.isSafeInteger(length) || length <= 0 || length > 2_000_000)
    return reject(413);
  const data = await req.json().catch(() => null);
  if (!data || typeof data !== "object" || Array.isArray(data))
    return reject(400);
  const chat = operation === "chat";
  const keys = chat
    ? ["messages", "tools"]
    : ["jsonrpc", "id", "method", "params"];
  if (Object.keys(data).some((key) => !keys.includes(key))) return reject(400);
  if (
    chat
      ? !Array.isArray(data.messages) || !data.messages.length
      : data.jsonrpc !== "2.0" ||
        ![
          "initialize",
          "notifications/initialized",
          "tools/list",
          "tools/call",
        ].includes(data.method)
  )
    return reject(400);
  const headers = new Headers({
    "Content-Type": "application/json",
    Authorization: "Bearer " + target.session,
  });
  if (!chat)
    for (const key of ["Mcp-Session-Id", "MCP-Protocol-Version", "Accept"]) {
      const value = req.headers.get(key);
      if (value) headers.set(key, value);
    }
  try {
    const response = await fetch(target.origin + "/" + operation, {
      method: "POST",
      headers,
      body: JSON.stringify(data),
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.any([
        req.signal,
        AbortSignal.timeout(chat ? 85000 : 18000),
      ]),
    });
    if (!response.ok)
      return reject(
        response.status === 403 || response.status === 401
          ? response.status
          : 502,
      );
    if (!chat && (response.status === 202 || response.status === 204))
      return reject(response.status);
    const type = response.headers.get("content-type")?.split(";")[0];
    if (type !== "application/json" && (chat || type !== "text/event-stream"))
      return reject(502);
    const output = new Headers(noStore);
    output.set("Content-Type", type);
    const session = response.headers.get("Mcp-Session-Id");
    if (!chat && session) output.set("Mcp-Session-Id", session);
    return new Response(response.body, { headers: output });
  } catch {
    return reject(502);
  }
}
