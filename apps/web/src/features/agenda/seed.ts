/** The design's agenda (page 06) added to the sample firm. Example data. */
import type { Entity } from "../../contracts";
import { agendaCanon, agendaPrefs } from "./fixtures";

const { agendaFeed, proposals, recalculations, forumRules, zone } = agendaPrefs;

/** Rows that can hang from their matter without moving its next date. */
const linked = new Set(["a-desahogo", "a-junta"]);

/**
 * The page 06 rows. The matter screens own their tasks, so the other rows only
 * show the matter's name and do not hang from it: "Mis asuntos" therefore
 * lists only the ones the reader owns.
 */
export function agendaRows(): Entity[] {
  const canon = agendaCanon();
  const names = new Map(canon.map((d) => [d.id, d.name]));
  return canon.flatMap((d): Entity[] => {
    if (d.kind !== "task") return [];
    if (linked.has(d.id)) return [d];
    const { matter, deadline, ...task } = d;
    const label = deadline?.display?.matter ?? names.get(matter!)!;
    return [
      {
        ...task,
        deadline: {
          ...deadline!,
          display: { ...deadline!.display, matter: label },
        },
      },
    ];
  });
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
    ...agendaRows().map((t) => "deadline:" + t.id),
  ]),
});
