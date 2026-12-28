import { expect, test } from "vitest";
import { isFirmData } from "../../contracts";
import { seed } from "../overview/model";
import { chatJobRows, firmOf, sessionOf } from "./data";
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

test("a job asked for in a chat reads as a Programado row", () => {
  const job = {
    id: "j1",
    goal: "Resumen de plazos",
    matter: "m1",
    ids: [],
    next: "2027-01-18T07:30",
    repeat: "Semanal",
  };
  const [row, paused] = chatJobRows(
    [job, { ...job, id: "j2", matter: "", paused: true, ran: "12/1/2027" }],
    (id) => (id === "m1" ? "Plaza Reforma" : undefined),
  );
  expect(row).toEqual({
    id: "j1",
    name: "Resumen de plazos",
    about: "Semanal · pedida al agente",
    scope: "Plaza Reforma",
    next: "18 ene, 7:30",
    paused: false,
    result: "Sin ejecuciones",
    tone: "quiet",
  });
  expect(paused).toMatchObject({
    scope: "Todo el despacho",
    paused: true,
    result: "Última: 12/1/2027",
  });
});
