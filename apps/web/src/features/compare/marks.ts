/** Which changes of a comparison a member marked as reviewed. */
import type { Item, ItemOf } from "../overview/model";

const markId = (member: string, key: string) => `${key}:${member}`;

export const marksOf = (items: Item[], member: string, key: string) =>
  (items as ItemOf<"compared">[]).find(
    (d) =>
      d.kind === "compared" &&
      d.member === member &&
      d.id === markId(member, key),
  )?.changes ?? [];

/** The record with that change marked, or unmarked if it was. */
export function toggled(
  items: Item[],
  member: string,
  key: string,
  change: string,
  matter?: string,
): ItemOf<"compared"> {
  const marks = marksOf(items, member, key);
  return {
    id: markId(member, key),
    kind: "compared",
    name: key,
    at: 0,
    member,
    matter,
    changes: marks.includes(change)
      ? marks.filter((c) => c !== change)
      : [...marks, change],
  };
}
