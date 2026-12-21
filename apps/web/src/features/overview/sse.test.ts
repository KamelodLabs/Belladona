import { expect, test } from "vitest";
import fixture from "../../contracts/fixtures/turn.json";
import type { AgentEvent } from "../../contracts";
import {
  frameToEvent,
  httpTurns,
  parseSSE,
  remoteTurn,
  type SSEFrame,
} from "./sse";

const events = fixture as AgentEvent[];
const wire = (list: AgentEvent[]) =>
  list
    .map(
      (e) => `id: ${e.seq}\nevent: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`,
    )
    .join("");
const bytes = (text: string, size: number) => {
  const all = new TextEncoder().encode(text);
  return new ReadableStream<Uint8Array<ArrayBuffer>>({
    start(controller) {
      for (let i = 0; i < all.length; i += size)
        controller.enqueue(all.slice(i, i + size));
      controller.close();
    },
  });
};
async function collect<T>(source: AsyncIterable<T>) {
  const out: T[] = [];
  for await (const item of source) out.push(item);
  return out;
}

test("analiza el flujo completo del contrato sin importar cómo se corte", async () => {
  for (const size of [1, 7, 64, 100000]) {
    const frames = await collect(parseSSE(bytes(wire(events), size)));
    expect(frames).toHaveLength(events.length);
    expect(frames.map((f) => frameToEvent(f))).toEqual(events);
    expect(frames[11].id).toBe("12");
    expect(frames[11].event).toBe("citation");
  }
});

test("admite CRLF, comentarios, campos sin espacio y datos en varias líneas", async () => {
  const text =
    "\ufeff: latido\r\nid:3\r\nevent:x\r\ndata:uno\r\ndata: dos\r\n\r\ndata: sin id\n\n";
  const frames = await collect(parseSSE(bytes(text, 5)));
  expect(frames).toEqual<SSEFrame[]>([
    { id: "3", event: "x", data: "uno\ndos" },
    { data: "sin id" },
  ]);
});

test("un bloque final sin línea en blanco no se entrega", async () => {
  const frames = await collect(parseSSE(bytes("data: a\n\ndata: b", 3)));
  expect(frames).toEqual([{ data: "a" }]);
});

test("un evento que no cumple el contrato se descarta", () => {
  expect(frameToEvent({ data: "no es json" })).toBeUndefined();
  expect(frameToEvent({ data: '{"type":"nada"}' })).toBeUndefined();
  expect(
    frameToEvent({ data: '{"seq":1,"turnId":"t","type":"turn_done"}' }),
  ).toBeUndefined();
});

test("al cortarse la conexión reanuda con ?from y no repite eventos", async () => {
  const urls: string[] = [];
  const answer = (list: AgentEvent[]) =>
    new Response(bytes(wire(list), 40), {
      headers: { "content-type": "text/event-stream" },
    });
  const fake = (async (input: RequestInfo | URL) => {
    urls.push(String(input));
    return urls.length === 1
      ? answer(events.slice(0, 5))
      : answer(events.slice(2));
  }) as typeof fetch;
  const turns = httpTurns("https://api.test", fake, { delay: async () => {} });
  const got = await collect(turns.events("chat0", "turn0"));
  expect(got).toEqual(events);
  expect(urls).toEqual([
    "https://api.test/v1/chats/chat0/turns/turn0/events?from=1",
    "https://api.test/v1/chats/chat0/turns/turn0/events?from=6",
  ]);
});

test("un fallo al conectar se informa como evento de error", async () => {
  const fake = (async () => new Response("", { status: 503 })) as typeof fetch;
  const turns = httpTurns("https://api.test", fake, { delay: async () => {} });
  const got = await collect(turns.events("c", "t"));
  expect(got.map((e) => e.type)).toEqual(["error", "turn_done"]);
});

test("iniciar, detener y responder usan los puntos del contrato", async () => {
  const calls: [string, string, string | undefined][] = [];
  const fake = (async (input: RequestInfo | URL, init?: RequestInit) => {
    calls.push([String(input), init?.method ?? "GET", init?.body as string]);
    return new Response(JSON.stringify({ turnId: "t9" }), {
      headers: { "content-type": "application/json" },
    });
  }) as typeof fetch;
  const turns = httpTurns("https://api.test/", fake);
  expect(await turns.start("c1", "¿Y?", ["d1"])).toBe("t9");
  await turns.stop("c1", "t9");
  await turns.answer("c1", "t9", "i1", "Aplicar");
  expect(calls).toEqual([
    [
      "https://api.test/v1/chats/c1/turns",
      "POST",
      JSON.stringify({ question: "¿Y?", ids: ["d1"] }),
    ],
    ["https://api.test/v1/chats/c1/turns/t9/stop", "POST", undefined],
    [
      "https://api.test/v1/chats/c1/turns/t9/input",
      "POST",
      JSON.stringify({ inputId: "i1", value: "Aplicar" }),
    ],
  ]);
});

test("un turno remoto reanuda tras cortarse la conexión y termina completo", async () => {
  const urls: string[] = [];
  const answer = (list: AgentEvent[]) =>
    new Response(bytes(wire(list), 33), {
      headers: { "content-type": "text/event-stream" },
    });
  const fake = (async (input: RequestInfo | URL, init?: RequestInit) => {
    urls.push(String(input));
    expect(init?.credentials).toBe("include");
    if (init?.method === "POST")
      return new Response(JSON.stringify({ turnId: "turn0" }));
    return urls.length === 2
      ? answer(events.slice(0, 4))
      : answer(events.slice(3));
  }) as typeof fetch;
  const turns = httpTurns("https://api.test", fake, { delay: async () => {} });
  const got = await collect(
    remoteTurn(turns, "chat0", "¿Y?", [], new AbortController().signal),
  );
  expect(got).toEqual(events);
  expect(urls.at(-1)).toBe(
    "https://api.test/v1/chats/chat0/turns/turn0/events?from=5",
  );
});

test("detener un turno remoto avisa al servidor y cierra como detenido", async () => {
  const calls: string[] = [];
  const controller = new AbortController();
  const fake = (async (input: RequestInfo | URL, init?: RequestInit) => {
    calls.push(`${init?.method ?? "GET"} ${String(input).slice(16)}`);
    if (init?.method === "POST" && calls.length === 1)
      return new Response(JSON.stringify({ turnId: "t1" }));
    if (init?.method === "POST") return new Response(null, { status: 204 });
    controller.abort();
    throw new DOMException("aborted", "AbortError");
  }) as typeof fetch;
  const turns = httpTurns("https://api.test", fake, { delay: async () => {} });
  const got = await collect(
    remoteTurn(turns, "c1", "¿Y?", [], controller.signal),
  );
  expect(got).toEqual([
    { seq: 1, turnId: "t1", type: "turn_done", reason: "stopped" },
  ]);
  expect(calls).toEqual([
    "POST /v1/chats/c1/turns",
    "GET /v1/chats/c1/turns/t1/events?from=1",
    "POST /v1/chats/c1/turns/t1/stop",
  ]);
});

test("si no se puede iniciar el turno remoto se informa el error del contrato", async () => {
  const body = { code: "forbidden", message: "Sin permiso.", requestId: "r1" };
  const fake = (async () =>
    new Response(JSON.stringify(body), { status: 403 })) as typeof fetch;
  const turns = httpTurns("https://api.test", fake);
  const got = await collect(
    remoteTurn(turns, "c", "?", [], new AbortController().signal),
  );
  expect(got.map((e) => e.type)).toEqual(["error", "turn_done"]);
  expect(got[0]).toMatchObject({ error: body });
});
