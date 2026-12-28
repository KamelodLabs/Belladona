import { expect, test } from "vitest";
import { newTurn, reduceTurn } from "../overview/agent-turn";
import { demos } from "./demo";
import { settle } from "./rules";

const turn = (events = demos.aprobacion.events) =>
  events.reduce(reduceTurn, newTurn());

test("settling a confirmation changes what the turn waits for", () => {
  const before = demos.confirmacion.events;
  const c = turn(before).confirmation!;
  const after = turn(settle(before, { ...c, state: "done" }));
  expect(after.phase).toBe("complete");
  expect(after.confirmation?.state).toBe("done");
  expect(turn(before).phase).toBe("awaiting_confirmation");
});

test("asking for approval waits, and withdrawing returns the card", () => {
  const events = demos.aprobacion.events;
  const c = turn().confirmation!;
  const asked = settle(events, {
    ...c,
    approval: { ...c.approval!, state: "pending" },
  });
  expect(turn(asked).phase).toBe("awaiting_approval");
  const back = settle(asked, {
    ...c,
    approval: { ...c.approval!, state: "needed" },
  });
  expect(turn(back).phase).toBe("awaiting_confirmation");
});
