/**
 * The agent's notes and scheduled jobs. Each is one record owned by a member:
 * nobody reads, runs or changes another member's.
 */
import type { AgentJob } from "../../contracts";
import type { Item, ItemOf } from "./model";

const mine = <K extends "note" | "job">(
  items: Item[],
  kind: K,
  member: string,
) =>
  (items as ItemOf<K>[]).filter(
    (d) => d.kind === kind && d.member === member && !d.trash,
  );

export const jobs = (items: Item[], member: string): AgentJob[] =>
  mine(items, "job", member).map((d) => d.job);

const noted = (items: Item[], member: string, matter: string) =>
  mine(items, "note", member)
    .filter((d) => (d.matter ?? "") === matter)
    .toSorted((a, b) => a.at - b.at);

export const notes = (items: Item[], member: string, matter: string) =>
  noted(items, member, matter).map((d) => d.text);

/** The writes that leave this member with exactly `plan`. */
export function jobChanges(items: Item[], member: string, plan: AgentJob[]) {
  const stored = mine(items, "job", member);
  const put = plan.flatMap((job): ItemOf<"job">[] => {
    const record = stored.find((d) => d.id === job.id);
    if (record && JSON.stringify(record.job) === JSON.stringify(job)) return [];
    return [
      {
        ...record,
        id: job.id,
        kind: "job",
        name: job.goal,
        at: record?.at ?? 0,
        member,
        matter: job.matter || undefined,
        job,
      },
    ];
  });
  const remove = stored
    .filter((d) => !plan.some((j) => j.id === d.id))
    .map((d) => d.id);
  return { put, remove };
}

/** The writes that leave this member with exactly `texts` for one matter. */
export function noteChanges(
  items: Item[],
  member: string,
  matter: string,
  texts: string[],
) {
  const stored = noted(items, member, matter);
  const put = texts
    .filter((text) => !stored.some((d) => d.text === text))
    .map((text): ItemOf<"note"> => ({
      id: crypto.randomUUID(),
      kind: "note",
      name: text.slice(0, 80),
      at: 0,
      member,
      matter: matter || undefined,
      text,
    }));
  const remove = stored.filter((d) => !texts.includes(d.text)).map((d) => d.id);
  return { put, remove };
}
