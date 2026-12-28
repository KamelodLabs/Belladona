/** The firm's commands: the server decides them; locally the rules do. */
import {
  RepositoryError,
  type Entity,
  type FirmCommand,
  type FirmData,
  type Mutation,
  type Repository,
  isEntity,
} from "../../contracts";
import { apiBase } from "../overview/config";
import { httpClient } from "../overview/http-repository";
import { row, seesInternal, stale } from "../overview/model";
import { everything, repository } from "../overview/repository";
import { firmId, firmOf, sessionOf } from "./data";
import { actorOf, currentArea, FirmError, run } from "./model";

export type FirmPort = {
  /** Resolves with the firm as stored after the change. */
  run(command: FirmCommand): Promise<FirmData>;
  /** Every non-working day of one year. Only a server keeps them all. */
  holidays?(
    jurisdiction: string,
    year: number,
  ): Promise<{ date: string; name: string }[]>;
};

/** The firm, the person asking and the writes one command makes. */
export async function firmChange(store: Repository, command: FirmCommand) {
  const items = await everything(store);
  const prefs = await store.preferences();
  const data = firmOf(items, prefs);
  const me = actorOf(data, sessionOf(data, prefs));
  if (!me || !seesInternal(prefs))
    throw new RepositoryError("forbidden", "Tu perfil es de solo lectura");
  let next: FirmData;
  try {
    next = run(data, me.id, command);
  } catch (error) {
    if (!(error instanceof FirmError)) throw error;
    throw new RepositoryError("forbidden", error.message);
  }
  const at = Date.now();
  const stored = items.find((d) => d.id === firmId);
  const record = stored ?? row("firm", "Despacho", { id: firmId });
  const mutations: Mutation[] = [
    {
      op: "put",
      entity: { ...record, data: next, at } as Entity,
      expectedAt: stored?.at,
    },
  ];
  // A renamed area renames it on the matters that carry it, in one write.
  if (command.type === "area-rename")
    for (const m of items)
      if (
        m.kind === "case" &&
        m.tag &&
        currentArea(next, m.tag) === command.to.trim()
      )
        mutations.push({
          op: "put",
          entity: stale(m, { ...m, tag: command.to.trim() }),
          expectedAt: m.at,
        });
  return { items, data, next, me, mutations };
}

export function localFirm(store: Repository): FirmPort {
  return {
    async run(command) {
      const { next, mutations } = await firmChange(store, command);
      await store.batch(mutations);
      return next;
    },
  };
}

export function httpFirm(baseUrl: string, request?: typeof fetch): FirmPort {
  const { call, send, read, readAs } = httpClient(baseUrl, request);
  return {
    async holidays(jurisdiction, year) {
      const body = await readAs<{ items: { date: string; name: string }[] }>(
        await call(
          `jurisdictions/${encodeURIComponent(jurisdiction)}/holidays?year=${year}`,
        ),
        (b) => Array.isArray(b.items),
      );
      return body.items;
    },
    async run(command) {
      const saved = await read(
        await send("POST", "firm/commands", command),
        (v): v is Entity & { kind: "firm"; data: FirmData } =>
          isEntity(v) && v.kind === "firm" && !!v.data,
      );
      return saved.data;
    },
  };
}

export const firmPort = apiBase ? httpFirm(apiBase) : localFirm(repository);
