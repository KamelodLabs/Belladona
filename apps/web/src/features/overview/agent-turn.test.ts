import { expect, test } from "vitest";
import fixture from "../../contracts/fixtures/turn.json";
import type { AgentEvent } from "../../contracts";
import { newTurn, reduceTurn, turnOf } from "./agent-turn";

const events = fixture as AgentEvent[];
const passed = { result: "passed" } as const;
const checks = {
  origin: passed,
  verbatim: passed,
  support: passed,
  currency: passed,
  at: 1,
};
const run = (list: AgentEvent[]) => list.reduce(reduceTurn, newTurn());

test("el reductor reconstruye el turno completo del contrato", () => {
  const turn = run(events);
  expect(turn.id).toBe("turn0");
  expect(turn.question).toBe("¿Cómo se renueva el suministro?");
  expect(turn.text).toBe(
    "La renovación es automática salvo aviso por escrito con 30 días de anticipación.",
  );
  expect(turn.steps.map((s) => [s.id, s.kind, s.state, s.detail])).toEqual([
    ["s1", "search", "done", "2 documentos"],
    ["s2", "read", "done", undefined],
    ["s3", "tool", "failed", "Sin vencimientos"],
    ["s4", "reasoning", "done", undefined],
  ]);
  expect(
    turn.citations.map((c) => [c.id, c.checks.verbatim.result, c.at]),
  ).toEqual([
    ["c1", "passed", turn.text.length],
    ["c2", "failed", turn.text.length],
  ]);
  expect(turn.unsourced).toEqual([{ from: 0, to: 27 }]);
  expect(turn.proposals).toEqual([
    expect.objectContaining({ proposalId: "p1", state: "pending" }),
  ]);
  expect(turn.ask).toEqual({
    inputId: "i1",
    prompt: "¿Aplico el cambio al contrato?",
    choices: ["Aplicar", "Descartar"],
  });
  expect(turn.error?.code).toBe("unavailable");
  expect(turn.phase).toBe("awaiting_input");
});

test("un evento repetido por una reconexión no se aplica dos veces", () => {
  const once = run(events.slice(0, 11));
  const twice = run([...events.slice(0, 11), ...events.slice(5, 11)]);
  expect(twice).toEqual(once);
});

test("la cita queda anclada al texto ya recibido", () => {
  const turn = run(events.slice(0, 12));
  expect(turn.citations[0].at).toBe(turn.text.length);
  const before = run(events.slice(0, 10));
  expect(before.text).toBe("La renovación es automática");
});

test("tras turn_done el turno ignora cualquier evento", () => {
  const done = run(events);
  const late = reduceTurn(done, {
    seq: 99,
    turnId: "turn0",
    type: "content_delta",
    text: "tarde",
  });
  expect(late).toBe(done);
});

test("un paso que termina sin haber empezado se ignora", () => {
  const turn = run([
    events[0],
    { seq: 2, turnId: "turn0", type: "step_done", stepId: "x", ok: true },
  ]);
  expect(turn.steps).toEqual([]);
});

test("un mensaje guardado se reconstruye como turno terminado", () => {
  const turn = turnOf({
    q: "¿Qué dice?",
    a: "Texto.",
    steps: ["Buscar en 2 documentos"],
    stopped: true,
    citations: [
      {
        id: "c1",
        number: 1,
        source: { type: "document", docId: "d", version: 1 },
        quote: "Texto",
        language: "es",
        location: "located",
        checks,
        human: { state: "unverified" },
        at: 6,
      },
    ],
    proposals: [
      {
        proposalId: "p",
        docId: "d",
        before: "a",
        after: "b",
        rationale: "r",
        state: "accepted",
      },
    ],
  });
  expect(turn.phase).toBe("stopped");
  expect(turn.steps).toEqual([
    expect.objectContaining({
      kind: "search",
      label: "Buscar en 2 documentos",
      state: "done",
    }),
  ]);
  expect(turn.proposals[0].state).toBe("accepted");
  expect(turn.citations[0].at).toBe(6);
});
