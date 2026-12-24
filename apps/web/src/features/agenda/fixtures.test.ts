import { expect, test } from "vitest";
import { isEntity } from "../../contracts";
import { agendaCanon, NOW, undated } from "./fixtures";
import { groups } from "./model";

test("the sample agenda is valid and reads as the list frame", () => {
  const items = agendaCanon();
  expect([...items, undated].filter((d) => !isEntity(d))).toEqual([]);
  const g = groups(
    items.filter((d) => d.kind === "task") as never,
    NOW.slice(0, 10),
    "America/Mexico_City",
  );
  expect(g.map((x) => [x.title, x.tasks.length])).toEqual([
    ["Vencidos", 2],
    ["Hoy", 4],
    ["Mañana", 3],
    ["Esta semana", 4],
    ["Después", 4],
  ]);
  expect(g[2]!.tasks.map((t) => t.id)).toEqual([
    "a-conferencia",
    "a-preaviso",
    "a-llamada",
  ]);
});
