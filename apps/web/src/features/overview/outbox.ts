import { stale } from "./model";
import {
  isEntity,
  type Entity,
  type EntityOf,
  type Mutation,
} from "../../contracts";
import { merge } from "../editor/sync";
import { liveText } from "../editor/tracked";
import type { Schema } from "@tiptap/pm/model";

/** A write the repository has not accepted, and the record it started from. */
export type Unsent = { base?: Entity; mutation: Mutation };

const prefix = "galeeuz-outbox:";

/** Keeps the last write of each record: that is all a later send needs. */
export function queue(
  list: Unsent[],
  mutations: Mutation[],
  items: Entity[],
): Unsent[] {
  const out = [...list];
  for (const m of mutations) {
    const id = m.op === "put" ? m.entity.id : m.op === "remove" ? m.id : "";
    const i = out.findIndex(
      (u) => u.mutation.op === "put" && u.mutation.entity.id === id,
    );
    const earlier = out[i]?.mutation;
    if (m.op === "put" && earlier?.op === "put")
      out[i] = {
        ...out[i],
        mutation: { ...m, expectedAt: earlier.expectedAt },
      };
    else out.push({ base: items.find((d) => d.id === id), mutation: m });
  }
  return out;
}

const valid = (u: Unsent) =>
  (u?.mutation?.op === "put" && isEntity(u.mutation.entity)) ||
  (u?.mutation?.op === "remove" && typeof u.mutation.id === "string");

/**
 * Writes made without a connection, on this computer. Each tab writes its own
 * key; whoever opens the workspace adopts what is stored.
 * ponytail: two offline tabs on one document meet in the conflict dialog.
 */
export function outbox(tab: string, storage: () => Storage) {
  const own = prefix + tab;
  function keys() {
    const s = storage();
    return Array.from({ length: s.length }, (_, i) => s.key(i)!).filter((k) =>
      k.startsWith(prefix),
    );
  }
  function read(key: string): { count: number; entries: Unsent[] } {
    try {
      const v = JSON.parse(storage().getItem(key) ?? "");
      return {
        count: Number(v.count) || 0,
        entries: (v.entries as Unsent[]).filter(valid),
      };
    } catch {
      return { count: 0, entries: [] };
    }
  }
  const all = () => keys().map(read);
  const entries = () => all().flatMap((x) => x.entries);
  const count = () => all().reduce((n, x) => n + x.count, 0);
  const clear = () => keys().forEach((k) => storage().removeItem(k));
  return {
    entries,
    count,
    clear,
    /** `items` are the records before these writes. */
    add(mutations: Mutation[], items: Entity[]) {
      const mine = read(own);
      storage().setItem(
        own,
        JSON.stringify({
          count: mine.count + 1,
          entries: queue(mine.entries, mutations, items),
        }),
      );
    },
  };
}

const same = (a: unknown, b: unknown) =>
  JSON.stringify(a) === JSON.stringify(b);

/**
 * Turns unsent writes into writes over what is stored now. A record somebody
 * else changed keeps their changes; a clause both rewrote becomes a conflict.
 */
export function reconcile(
  list: Unsent[],
  items: Entity[],
  schema?: Schema,
): Mutation[] {
  return list.flatMap(({ base, mutation }) => {
    if (mutation.op !== "put") return [mutation];
    const mine = mutation.entity;
    const stored = items.find((d) => d.id === mine.id);
    if (!stored) return base ? [] : [mutation];
    if (stored.at === mutation.expectedAt) return [mutation];
    if (!base) return [];
    const next: Record<string, unknown> = { ...stored, at: mine.at };
    for (const [key, value] of Object.entries(mine))
      if (key !== "at" && !same(value, base[key as keyof Entity]))
        next[key] = value;
    if (stored.kind === "doc") {
      const [was, me] = [base, mine] as EntityOf<"doc">[];
      const added = (me!.versions ?? []).slice(was!.versions?.length ?? 0);
      const versions = [...(stored.versions ?? []), ...added];
      if (was!.json && me!.json && stored.json && !same(was!.json, me!.json)) {
        const { json, conflicts } = merge(was!.json, me!.json, stored.json);
        next.json = json;
        next.text = schema ? liveText(schema, json) : me!.text;
        if (conflicts.length) {
          const by = stored.savedBy ?? "Otra persona";
          next.conflicts = [
            ...(stored.conflicts ?? []),
            ...conflicts.map((c) => ({
              ...c,
              at: mine.at,
              theirsAt: stored.at,
              theirsBy: by,
            })),
          ];
          versions.push({
            author: by,
            label: "Texto en conflicto",
            name: stored.name,
            text: stored.text ?? "",
            json: stored.json,
            ...(stored.parallel && {
              parallel: stored.parallel.json,
              parallelReview: stored.parallel.review ?? 0,
            }),
            paper: stored.paper,
            at: stored.at,
          });
        }
      }
      // The second column has no dialog: stored text stays, mine is a version.
      if (
        !same(was!.parallel, me!.parallel) &&
        !same(was!.parallel, stored.parallel)
      ) {
        next.parallel = stored.parallel;
        versions.push({
          label: "Tu texto antes del conflicto",
          name: me!.name,
          text: me!.text ?? "",
          json: me!.json,
          parallel: me!.parallel?.json,
          parallelReview: me!.parallel?.review ?? 0,
          at: me!.at,
        });
      }
      if (versions.length) next.versions = versions;
    }
    // A merge can put a first text next to a second column that never read it.
    const merged = stale(
      mine,
      stale(stored, next as unknown as Entity),
    ) as Entity;
    return [{ op: "put", entity: merged, expectedAt: stored.at } as Mutation];
  });
}
