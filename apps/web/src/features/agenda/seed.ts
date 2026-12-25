/** The design's agenda (page 06) added to the sample firm. Example data. */
import type { Entity, Matter } from "../../contracts";
import { agendaCanon, agendaPrefs } from "./fixtures";

const { agendaFeed, proposals, recalculations, forumRules, zone } = agendaPrefs;

/**
 * The sample firm plus the page 06 rows and the documents they cite. Each row
 * hangs from its matter, so the Agenda, the matter and the matter list read the
 * same tasks.
 */
export function withAgenda(base: Entity[]): Entity[] {
  const canon = agendaCanon();
  const matters = new Map(
    canon.flatMap((d): [string, Matter][] =>
      d.kind === "case" ? [[d.id, d]] : [],
    ),
  );
  // A matter with rows of its own needs no stand-in for its next date.
  const dated = new Set(
    canon.flatMap((d) => (d.kind === "task" ? ["due-" + d.matter] : [])),
  );
  const kept = base.filter((d) => !dated.has(d.id));
  const extended = kept.map((d): Entity => {
    const page = d.kind === "case" ? matters.get(d.id) : undefined;
    if (d.kind !== "case" || !page) return d;
    // Who works on it, so "Mis asuntos" holds its dates.
    const team = [...new Set([...(d.team ?? []), ...(page.team ?? [])])].filter(
      (name) => name !== d.owner,
    );
    const { tribunal = page.tribunal, venue = page.venue } = d;
    return { ...d, team, tribunal, venue };
  });
  // The canon repeats the firm's own documents; only the cited ones are new.
  const held = new Set(base.map((d) => d.id));
  return [
    ...extended,
    ...canon.filter(
      (d) => d.kind === "task" || (d.kind === "doc" && !held.has(d.id)),
    ),
  ];
}

/** `archived` is the inbox's; her due agenda dates join it, so the bell holds. */
export const agendaSeedPrefs = (archived = "[]") => ({
  agendaFeed,
  proposals,
  recalculations,
  forumRules,
  zone,
  inboxArchived: JSON.stringify([
    ...JSON.parse(archived),
    ...agendaCanon().flatMap((d) =>
      d.kind === "task" ? ["deadline:" + d.id] : [],
    ),
  ]),
});
