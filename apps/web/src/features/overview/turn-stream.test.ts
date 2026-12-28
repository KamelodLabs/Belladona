import { expect, test } from "vitest";
import { isAgentEvent, type AgentEvent } from "../../contracts";
import { newTurn, reduceTurn } from "./agent-turn";
import { chunks, stepKind, turnEvents } from "./turn-stream";

async function collect(source: AsyncIterable<AgentEvent>) {
  const out: AgentEvent[] = [];
  for await (const item of source) out.push(item);
  return out;
}
const base = {
  turnId: "t",
  chatId: "c",
  question: "¿Qué dice?",
  pace: () => 0,
};

test("una respuesta local produce el flujo completo y válido", async () => {
  const events = await collect(
    turnEvents({
      ...base,
      work: async () => ({
        message: {
          q: "¿Qué dice?",
          a: "La renovación es automática salvo aviso.",
          steps: ["Buscar en 2 documentos", "Contrastar la cita"],
          citations: [
            {
              id: "c1",
              number: 1,
              source: { type: "document", docId: "d", version: 1 },
              quote: "La renovación",
              language: "es",
              location: "located",
              checks: {
                origin: { result: "passed" },
                verbatim: { result: "passed" },
                support: { result: "not_checked" },
                currency: { result: "not_checked" },
                at: 1,
              },
              // A message cannot put a human state on the wire.
              human: { state: "verified", by: "m", at: 1 },
              at: 0,
            },
          ],
          proposals: [
            {
              proposalId: "p1",
              docId: "d",
              before: "a",
              after: "b",
              rationale: "r",
            },
          ],
        },
      }),
    }),
  );
  expect(events.every(isAgentEvent)).toBe(true);
  expect(events.map((e) => e.seq)).toEqual(events.map((_, i) => i + 1));
  expect(events[0].type).toBe("turn_start");
  expect(events.at(-1)).toMatchObject({
    type: "turn_done",
    reason: "complete",
  });
  expect(events.map((e) => e.type)).toEqual([
    "turn_start",
    "step_start",
    "step_done",
    "step_start",
    "step_done",
    ...Array(events.filter((e) => e.type === "content_delta").length).fill(
      "content_delta",
    ),
    "cited",
    "edit_proposal",
    "turn_done",
  ]);
  const turn = events.reduce(reduceTurn, newTurn());
  expect(turn.text).toBe("La renovación es automática salvo aviso.");
  expect(turn.citations[0].at).toBe(turn.text.length);
});

test("los pasos del trabajo se emiten mientras ocurre", async () => {
  const seen: string[] = [];
  const run = turnEvents({
    ...base,
    work: async (emit) => {
      emit({
        type: "step_start",
        stepId: "s1",
        kind: "tool",
        label: "Consultar",
      });
      await Promise.resolve();
      emit({ type: "step_done", stepId: "s1", ok: true });
      return { message: { q: "", a: "Listo." } };
    },
  });
  for await (const e of run) seen.push(e.type);
  expect(seen.slice(0, 3)).toEqual(["turn_start", "step_start", "step_done"]);
});

test("un fallo del trabajo termina con error y turn_done", async () => {
  const events = await collect(
    turnEvents({
      ...base,
      work: async () => {
        throw Error("El agente no está disponible.");
      },
    }),
  );
  expect(events.at(-2)).toMatchObject({
    type: "error",
    error: { code: "unavailable", message: "El agente no está disponible." },
  });
  expect(events.at(-1)).toMatchObject({ type: "turn_done", reason: "error" });
});

test("una pregunta pendiente pausa el turno", async () => {
  const events = await collect(
    turnEvents({
      ...base,
      work: async () => ({
        ask: { prompt: "¿A qué asunto te refieres?", choices: ["A", "B"] },
      }),
    }),
  );
  expect(events.map((e) => e.type)).toEqual([
    "turn_start",
    "ask_input",
    "turn_done",
  ]);
  expect(events.at(-1)).toMatchObject({ reason: "awaiting_input" });
});

test("detener a mitad del texto conserva lo ya emitido", async () => {
  const controller = new AbortController();
  const events: AgentEvent[] = [];
  const long = "palabra ".repeat(200);
  for await (const e of turnEvents({
    ...base,
    pace: () => 1,
    signal: controller.signal,
    work: async () => ({ message: { q: "", a: long } }),
  })) {
    events.push(e);
    if (events.filter((x) => x.type === "content_delta").length === 3)
      controller.abort();
  }
  expect(events.at(-1)).toMatchObject({ type: "turn_done", reason: "stopped" });
  const turn = events.reduce(reduceTurn, newTurn());
  expect(turn.text.length).toBeGreaterThan(0);
  expect(turn.text.length).toBeLessThan(long.length);
  expect(turn.phase).toBe("stopped");
});

test("el texto se corta en trozos que lo reconstruyen", () => {
  const text = "Uno dos tres cuatro\n\ncinco  seis siete.";
  expect(chunks(text).join("")).toBe(text);
  expect(chunks(text).length).toBeGreaterThan(1);
  expect(chunks("")).toEqual([]);
});

test("el tipo de paso sale de su rótulo", () => {
  expect(stepKind("Buscar en 3 documentos")).toBe("search");
  expect(stepKind("Leer 2 documentos")).toBe("read");
  expect(stepKind("Revisar 4 documentos")).toBe("read");
  expect(stepKind("Consultar agenda")).toBe("tool");
  expect(stepKind("Contrastar la cita")).toBe("reasoning");
});
