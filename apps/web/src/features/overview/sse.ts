// Server-Sent Events for agent turns (contracts/README.md, "Agent turns").
// `httpTurns` is the seam for the Go backend: its `events` yields the same
// `AgentEvent`s the local engine does, so the interface does not change.
import { isAgentEvent, type AgentEvent } from "../../contracts";

export type SSEFrame = { id?: string; event?: string; data: string };

/** Splits an event stream into frames; a frame counts only once its blank line arrives. */
export async function* parseSSE(
  body: NonNullable<Response["body"]>,
): AsyncGenerator<SSEFrame> {
  const reader = body.pipeThrough(new TextDecoderStream()).getReader();
  let pending = "";
  let frame: Partial<SSEFrame> = {};
  let data: string[] = [];
  let first = true;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return;
      pending += value;
      if (first && pending) {
        pending = pending.replace(/^\ufeff/, "");
        first = false;
      }
      // A lone CR may be the first half of CRLF, so wait for the next chunk.
      const lines = pending.split(/\r\n|\n|\r(?!$)/);
      pending = lines.pop() ?? "";
      for (const line of lines) {
        if (line === "") {
          if (data.length) yield { ...frame, data: data.join("\n") };
          frame = {};
          data = [];
          continue;
        }
        if (line.startsWith(":")) continue;
        const colon = line.indexOf(":");
        const field = colon < 0 ? line : line.slice(0, colon);
        const text = colon < 0 ? "" : line.slice(colon + 1).replace(/^ /, "");
        if (field === "data") data.push(text);
        else if (field === "id") frame.id = text;
        else if (field === "event") frame.event = text;
      }
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
}

/** The event a frame carries, or `undefined` when it is not valid contract JSON. */
export function frameToEvent(frame: SSEFrame): AgentEvent | undefined {
  try {
    const value: unknown = JSON.parse(frame.data);
    return isAgentEvent(value) ? value : undefined;
  } catch {
    return undefined;
  }
}

const unavailable = (turnId: string, seq: number): AgentEvent[] => [
  {
    seq,
    turnId,
    type: "error",
    error: {
      code: "unavailable",
      message: "Se perdió la conexión con el agente.",
      requestId: "",
    },
  },
  { seq: seq + 1, turnId, type: "turn_done", reason: "error" },
];

/** Client for the turn endpoints. `delay` and `attempts` bound the reconnect loop. */
export function httpTurns(
  base: string,
  request: typeof fetch = fetch,
  options: { attempts?: number; delay?: (ms: number) => Promise<void> } = {},
) {
  const root = base.replace(/\/$/, "") + "/v1/chats/";
  const wait =
    options.delay ?? ((ms: number) => new Promise((r) => setTimeout(r, ms)));
  const post = (path: string, body?: unknown) =>
    request(root + path, {
      method: "POST",
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  return {
    async start(chatId: string, question: string, ids?: string[]) {
      const response = await post(chatId + "/turns", { question, ids });
      if (!response.ok) throw Error("No se pudo iniciar la consulta.");
      return (await response.json()).turnId as string;
    },
    stop: (chatId: string, turnId: string) =>
      post(`${chatId}/turns/${turnId}/stop`),
    answer: (chatId: string, turnId: string, inputId: string, value: string) =>
      post(`${chatId}/turns/${turnId}/input`, { inputId, value }),
    /** Every event of the turn once, resuming after a dropped connection. */
    async *events(
      chatId: string,
      turnId: string,
      { from = 1, signal }: { from?: number; signal?: AbortSignal } = {},
    ): AsyncGenerator<AgentEvent> {
      let next = from;
      for (let attempt = 0; attempt < (options.attempts ?? 3); attempt++) {
        if (attempt) await wait(250 * 2 ** attempt);
        try {
          const response = await request(
            `${root}${chatId}/turns/${turnId}/events?from=${next}`,
            { signal, headers: { Accept: "text/event-stream" } },
          );
          if (!response.ok || !response.body) throw Error("unavailable");
          for await (const frame of parseSSE(response.body)) {
            const event = frameToEvent(frame);
            if (!event || event.seq < next) continue;
            next = event.seq + 1;
            yield event;
            if (event.type === "turn_done") return;
          }
        } catch {
          if (signal?.aborted) return;
        }
      }
      yield* unavailable(turnId, next);
    },
  };
}
