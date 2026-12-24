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
  const matters = new Map(agenda.map((d) => [d.id, d]));
  /** "Mis asuntos" and the forum of each row are read from the matter. */
  const asInAgenda = (d: Entity): Entity => {
    const from = d.kind === "case" ? matters.get(d.id) : undefined;
    if (d.kind !== "case" || from?.kind !== "case") return d;
    const { team, tribunal, folio, venue } = from;
    return { ...d, team, tribunal, folio, venue };
  };
  return [
    // Where the agenda dates a matter, its rows replace the placeholder ones.
    ...items
      .filter((d) => d.kind !== "task" || !dated.has(d.matter))
      .map(asInAgenda),
    ...tasks,
    ...agenda.filter((d) => d.kind === "doc" && d.id.startsWith("g-")),
  ];
}
