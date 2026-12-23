import { expect, test } from "vitest";
import { isFirmData } from "../../contracts";
import { seed } from "../overview/model";
import { firmOf, sessionOf } from "./data";
import { actorOf } from "./model";

test("existing guides become playbooks without losing text", () => {
  const { items, prefs } = seed();
  const data = firmOf(items, prefs);
  expect(isFirmData(data)).toBe(true);
  const guide = items.find((d) => d.kind === "guide")!;
  const book = data.playbooks.find((b) => b.id === guide.id)!;
  const kept = book.rules.flatMap((r) => [
    r.topic,
    r.standard.text,
    ...r.fallbacks.map((f) => f.text),
    r.unacceptable.text,
  ]);
  for (const part of guide.text!.split(/[|\n]/))
    expect(kept).toContain(part.trim());
});

test("the demo owner is found by member id; a reader is nobody", () => {
  const { items, prefs } = seed();
  const data = firmOf(items, prefs);
  expect(actorOf(data, sessionOf(data, prefs))?.id).toBe(data.ownerId);
  expect(
    actorOf(data, sessionOf(data, { ...prefs, role: "Editor" })),
  ).toBeUndefined();
});
