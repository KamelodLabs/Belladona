import { expect, test } from "vitest";
import { isAgentEvent, type AgentEvent } from "../../contracts";
import { newTurn, reduceTurn } from "../overview/agent-turn";
import { canAct, confirmOnce } from "./rules";
import { demos } from "./demo";

const all = Object.values(demos).flatMap((d) => d.events);
const run = (events: AgentEvent[]) => events.reduce(reduceTurn, newTurn());

test("every demo event passes the boundary check", () => {
  expect(all.filter((e) => !isAgentEvent(e))).toEqual([]);
});

test("a malformed confirmation or pause is refused", () => {
  const bad = [
    { seq: 1, turnId: "t", type: "confirmation", confirmation: {} },
    { seq: 1, turnId: "t", type: "paused", reason: "x", done: [] },
    { seq: 1, turnId: "t", type: "source_read", docId: 1 },
  ];
  expect(bad.map(isAgentEvent)).toEqual([false, false, false]);
});

test("reconnecting after a seq loses and repeats nothing", () => {
  for (const { events } of Object.values(demos)) {
    const whole = run(events);
    for (let at = 1; at < events.length; at++) {
      // The server replays from an older seq than the last one applied.
      const resumed = [...events.slice(0, at), ...events.slice(at - 1)];
      expect(run(resumed)).toEqual(whole);
    }
  }
});

test("a paused run resumes only on an explicit resumed event", () => {
  const paused = run(demos.pausado.events);
  expect(paused.phase).toBe("paused");
  const later = reduceTurn(paused, {
    seq: 99,
    turnId: "t",
    type: "content_delta",
    text: "x",
  });
  expect(later).toBe(paused);
  expect(
    reduceTurn(paused, {
      seq: 100,
      turnId: "t",
      type: "resumed",
      cause: "person",
    }).phase,
  ).toBe("running");
});

test("confirming twice acts once", () => {
  let acted = 0;
  const once = confirmOnce(() => acted++);
  once();
  once();
  expect(acted).toBe(1);
});

test("an external person never confirms outbound actions, publishes or buys", () => {
  const send = { action: "send", authority: "confirm" } as const;
  expect(canAct(send, { external: true })).toBe("denied");
  expect(canAct({ ...send, action: "buy_reset" }, { external: true })).toBe(
    "denied",
  );
  expect(
    canAct(
      { action: "publish_playbook", authority: "confirm" },
      {
        external: true,
      },
    ),
  ).toBe("denied");
  expect(canAct(send, {})).toBe("confirm");
  expect(canAct({ ...send, authority: "request" }, {})).toBe("request");
});
