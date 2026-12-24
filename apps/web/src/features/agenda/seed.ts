/** The design's agenda (page 06) laid over the sample firm. Example data. */
import type { Entity } from "../../contracts";
import { agendaCanon, agendaPrefs } from "./fixtures";

const { agendaFeed, proposals, recalculations, forumRules, zone } = agendaPrefs;

export const agendaSeedPrefs = {
  agendaFeed,
  proposals,
  recalculations,
  forumRules,
  zone,
};

export function agendaSeed(items: Entity[]): Entity[] {
  const agenda = agendaCanon();
  const tasks = agenda.filter((d) => d.kind === "task");
  const dated = new Set(tasks.map((d) => d.matter));
  return [
    // Where the agenda dates a matter, its rows replace the placeholder ones.
    ...items.filter((d) => d.kind !== "task" || !dated.has(d.matter)),
    ...tasks,
    ...agenda.filter((d) => d.kind === "doc" && d.id.startsWith("g-")),
  ];
}
