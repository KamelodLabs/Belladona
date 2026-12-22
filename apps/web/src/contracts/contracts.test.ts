import { expect, expectTypeOf, test } from "vitest";
import {
  isAgentEvent,
  isApiError,
  isEntity,
  isPage,
  type AgentEvent,
  type Document,
  type Entity,
  type EntityOf,
  type Kind,
} from "./index";
import entities from "./fixtures/entities.json";
import page from "./fixtures/page.json";
import error from "./fixtures/error.json";
import turn from "./fixtures/turn.json";

// Compile-time exhaustiveness: adding a kind or an event type breaks these maps.
const kinds: Record<Kind, true> = {
  case: true,
  client: true,
  doc: true,
  folder: true,
  chat: true,
  task: true,
  tool: true,
  template: true,
  form: true,
  guide: true,
  flow: true,
  review: true,
  share: true,
  delivery: true,
  member: true,
  event: true,
};
const events: Record<AgentEvent["type"], true> = {
  turn_start: true,
  step_start: true,
  step_done: true,
  content_delta: true,
  cited: true,
  unsourced: true,
  edit_proposal: true,
  ask_input: true,
  error: true,
  turn_done: true,
};

test("cada entidad de ejemplo cumple el contrato y cubre todos los tipos", () => {
  expectTypeOf<EntityOf<"doc">>().toEqualTypeOf<Document>();
  expectTypeOf<Entity["at"]>().toEqualTypeOf<number>();
  for (const entity of entities) expect(isEntity(entity), entity.id).toBe(true);
  expect(new Set(entities.map((e) => e.kind))).toEqual(
    new Set(Object.keys(kinds)),
  );
});

test("el contrato rechaza campos ajenos al tipo y valores mal tipados", () => {
  const [client] = entities;
  expect(isEntity({ ...client, folio: 12 })).toBe(false);
  expect(isEntity({ ...client, messages: [] })).toBe(false);
  expect(isEntity({ ...client, kind: "invoice" })).toBe(false);
  expect(isEntity({ ...client, at: "2026-01-01" })).toBe(false);
  expect(isEntity({ ...client, id: undefined })).toBe(false);
  expect(isEntity(null)).toBe(false);
});

test("la página y el error tienen la forma acordada", () => {
  expect(isPage(page)).toBe(true);
  expect(isPage({ items: page.items, nextCursor: null })).toBe(true);
  expect(isPage({ items: page.items })).toBe(false);
  expect(isPage(null)).toBe(false);
  expect(isPage({ items: [{ kind: "task" }], nextCursor: null })).toBe(false);
  expect(isApiError(error)).toBe(true);
  expect(isApiError({ ...error, code: "teapot" })).toBe(false);
  expect(isApiError({ code: "conflict", message: "x" })).toBe(false);
});

test("el turno del agente es una secuencia ordenada de eventos válidos", () => {
  for (const event of turn)
    expect(isAgentEvent(event), event.type + " " + event.seq).toBe(true);
  expect(new Set(turn.map((e) => e.type))).toEqual(
    new Set(Object.keys(events)),
  );
  expect(turn.map((e) => e.seq)).toEqual(turn.map((_, i) => i + 1));
  expect(new Set(turn.map((e) => e.turnId)).size).toBe(1);
  expect(turn[0].type).toBe("turn_start");
  expect(turn.at(-1)!.type).toBe("turn_done");
  expect(
    new Set(turn.filter((e) => e.type === "step_start").map((e) => e.kind)),
  ).toEqual(new Set(["search", "read", "tool", "reasoning"]));
});

test("un evento incompleto o desconocido no pasa la validación", () => {
  const event = turn.find((e) => e.type === "cited")!;
  const citation = event.citation!;
  const with_ = (patch: object) => ({
    ...event,
    citation: { ...citation, ...patch },
  });
  expect(isAgentEvent(with_({}))).toBe(true);
  expect(isAgentEvent(with_({ verified: true }))).toBe(false);
  expect(isAgentEvent(with_({ source: undefined }))).toBe(false);
  expect(isAgentEvent(with_({ source: { type: "document" } }))).toBe(false);
  expect(isAgentEvent(with_({ checks: {} }))).toBe(false);
  expect(isAgentEvent({ ...event, seq: undefined })).toBe(false);
  expect(isAgentEvent({ seq: 1, turnId: "t", type: "tool_call" })).toBe(false);
  expect(
    isAgentEvent({
      seq: 1,
      turnId: "t",
      type: "step_start",
      stepId: "s",
      kind: "browse",
      label: "x",
    }),
  ).toBe(false);
});
