/**
 * Sample fixtures word the server's records as strings; this turns them into
 * the records themselves. Only `import type` here so Node can read it.
 */
import type { Entity } from "../../contracts";
import type { DB } from "./model";

export function withRecords({ items, prefs }: DB): DB {
  const {
    inbox,
    inboxArchived,
    proposals,
    recalculations,
    forumRules,
    ...rest
  } = prefs;
  const parse = (json?: string) => JSON.parse(json || "[]");
  const record = (kind: "inbox" | "agenda", data: object) =>
    ({ id: kind, kind, name: kind, at: 0, data }) as Entity;
  // The same person `sessionOf` names.
  const firm = items.find((d) => d.kind === "firm");
  const member =
    prefs.memberId ??
    (prefs.role === "Propietario" && firm?.kind === "firm"
      ? firm.data?.ownerId
      : undefined) ??
    "";
  return {
    items: [
      ...items,
      record("inbox", {
        notices: parse(inbox),
        archived: { [member]: parse(inboxArchived) },
      }),
      record("agenda", {
        proposals: parse(proposals),
        recalculations: parse(recalculations),
        forumRules: parse(forumRules),
      }),
    ],
    prefs: rest,
  };
}
