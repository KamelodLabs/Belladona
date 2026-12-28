import { expect, test } from "vitest";
import { isAgentEvent, type AgentEvent, type Message } from "../../contracts";
import fixture from "../../contracts/fixtures/turn.json";
import { newTurn, reduceTurn } from "../overview/agent-turn";
import { migrateChecks, review } from ".";

const events = fixture as AgentEvent[];
const cited = events.find((e) => e.type === "cited")!;
const citation = cited.citation;
const member = { type: "member", id: "m1" } as const;
const person = { state: "verified", by: "m1", at: 1 } as const;

test("ningún evento del agente o del servidor puede fijar «Verificada»", () => {
  const forged = { ...cited, citation: { ...citation, human: person } };
  expect(isAgentEvent(forged)).toBe(false);
  // Even an event that skipped the guard reaches the screen unverified.
  const turn = [events[0], forged as AgentEvent].reduce(reduceTurn, newTurn());
  expect(turn.citations[0].human).toEqual({ state: "unverified" });
  expect(
    events.reduce(reduceTurn, newTurn()).citations.map((c) => c.human.state),
  ).toEqual(["unverified", "unverified"]);
});

test("solo una persona decide el estado humano", () => {
  expect(review(citation, "verified", member, 1)).toEqual(person);
  const agent = { type: "agent", onBehalfOf: "m1" } as const;
  expect(review(citation, "verified", agent, 1)).toBeUndefined();
  const client = { type: "client", name: "Cliente" } as const;
  expect(review(citation, "problem", client, 1)).toBeUndefined();
});

test("una afirmación sin fuente no se puede verificar", () => {
  expect(review(undefined, "verified", member, 1)).toBeUndefined();
  const lost = {
    ...citation,
    checks: { ...citation.checks, origin: { result: "failed" as const } },
  };
  expect(review(lost, "verified", member, 1, "nota")).toBeUndefined();
  expect(
    review({ ...citation, location: "purged" }, "verified", member, 1),
  ).toBeUndefined();
});

test("una comprobación fallida bloquea «Verificada» sin una nota", () => {
  const failed = {
    ...citation,
    checks: { ...citation.checks, currency: { result: "failed" as const } },
  };
  expect(review(failed, "verified", member, 1)).toBeUndefined();
  expect(review(failed, "verified", member, 1, "Revisado")).toEqual({
    ...person,
    note: "Revisado",
  });
  expect(review(failed, "needs_review", member, 1)?.state).toBe("needs_review");
  expect(review(failed, "unverified", member, 1)).toEqual({
    state: "unverified",
  });
});

test("la migración nunca crea una verificación humana", () => {
  const old = (verified: boolean) => ({
    citationId: "c1",
    docId: "d",
    version: 5,
    quote: "Texto",
    verified,
    range: { from: 0, to: 5 },
    at: 7,
    text: "Texto",
  });
  const messages = [
    { q: "q", a: "a", citations: [old(true), old(false)] },
  ] as unknown as Message[];
  const [{ citations }] = migrateChecks(messages);
  expect(citations!.map((c) => c.human.state)).toEqual([
    "unverified",
    "unverified",
  ]);
  expect(citations!.map((c) => c.checks.verbatim.result)).toEqual([
    "passed",
    "failed",
  ]);
  expect(citations![0]).toMatchObject({
    id: "c1",
    number: 1,
    source: { type: "document", docId: "d", version: 5 },
    at: 7,
    text: "Texto",
  });
  expect(citations![0]).not.toHaveProperty("verified");
  // Running it again changes nothing, and keeps the same objects.
  const once = migrateChecks(messages);
  expect(migrateChecks(once)).toBe(once);
});
