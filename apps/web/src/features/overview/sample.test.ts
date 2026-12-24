import { expect, it } from "vitest";
import type { Task } from "../../contracts";
import { agendaCanon, proposals, recalculations } from "../agenda/fixtures";
import { nextDeadline } from "../matters/model";
import { inboxItems, text } from "./inbox";
import { sample } from "./sample";

it("opens with the four inbox rows of the frame", () => {
  const rows = inboxItems(sample(), new Date("2027-01-12T11:00:00"));
  expect(rows.map(text)).toEqual([
    "El agente espera tu confirmación para enviar el addendum",
    "Fernanda Rueda pide aprobar un envío a la contraparte",
    "Revisión terminada: 4 celdas por revisar",
    "Grupo Altavista respondió la solicitud",
  ]);
});

it("carries the agenda of page 06 without moving a matter's next date", () => {
  const db = sample();
  const tasks = db.items.filter((i): i is Task => i.kind === "task");
  const frame = agendaCanon().filter((i) => i.kind === "task");
  expect(tasks.map((t) => t.name)).toEqual(
    expect.arrayContaining(frame.map((t) => t.name)),
  );
  expect(JSON.parse(db.prefs.proposals!)).toEqual(proposals);
  expect(JSON.parse(db.prefs.recalculations!)).toEqual(recalculations);

  const added = new Set(frame.map((t) => t.id));
  const own = tasks.filter((t) => !added.has(t.id));
  for (const { id, kind } of db.items)
    if (kind === "case")
      expect(nextDeadline(id, tasks, "2027-01-12")?.id).toBe(
        nextDeadline(id, own, "2027-01-12")?.id,
      );
});
