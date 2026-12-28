/** The conflict-of-interest check: the server runs it; locally the rule does. */
import type {
  Client,
  ConflictCheck,
  ConflictQuery,
  Matter,
  Repository,
} from "../../contracts";
import { apiBase } from "../overview/config";
import { httpClient } from "../overview/http-repository";
import { everything, repository } from "../overview/repository";
import { checkConflict } from "./model";

export type ConflictPort = {
  check(parties: ConflictQuery): Promise<ConflictCheck>;
};

export function localConflicts(store: Repository): ConflictPort {
  return {
    async check(parties) {
      const live = (await everything(store)).filter((d) => !d.trash);
      return checkConflict(
        parties,
        live.filter((d) => d.kind === "case") as Matter[],
        live
          .filter((d) => d.kind === "client")
          .flatMap((c) => [c.name, (c as Client).legal ?? c.name]),
      );
    },
  };
}

export function httpConflicts(
  baseUrl: string,
  request?: typeof fetch,
): ConflictPort {
  const { send, readAs } = httpClient(baseUrl, request);
  return {
    async check(parties) {
      return readAs<ConflictCheck>(
        await send("POST", "conflict-checks", parties),
        (b) =>
          ["clear", "possible", "not_run"].includes(b.result) &&
          Array.isArray(b.matches) &&
          Array.isArray(b.searched),
      );
    },
  };
}

export const conflictPort = apiBase
  ? httpConflicts(apiBase)
  : localConflicts(repository);
