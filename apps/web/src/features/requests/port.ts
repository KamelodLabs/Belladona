/** Revoking a client link: the server decides it; locally the rules do. */
import {
  RepositoryError,
  isEntity,
  type Entity,
  type Repository,
  type Share,
} from "../../contracts";
import { actorOf } from "../firm/model";
import { firmOf, sessionOf } from "../firm/data";
import { apiBase } from "../overview/config";
import { httpClient } from "../overview/http-repository";
import { day, row, stale } from "../overview/model";
import { everything, repository } from "../overview/repository";
import { canSend, mayChange } from "./model";

export type LinkPort = {
  /** Resolves with the request as stored. A revoked link stays revoked. */
  revoke(shareId: string): Promise<Share>;
};

export function localLinks(store: Repository): LinkPort {
  return {
    async revoke(shareId) {
      const items = await everything(store);
      const prefs = await store.preferences();
      const firm = firmOf(items, prefs);
      if (!canSend(firm, actorOf(firm, sessionOf(firm, prefs))))
        throw new RepositoryError(
          "forbidden",
          "Tu perfil no puede cambiar la solicitud.",
        );
      const share = items.find(
        (d) => d.id === shareId && d.kind === "share",
      ) as (Entity & Share) | undefined;
      if (!share || !mayChange(share, "revoke", day()))
        throw new RepositoryError(
          "conflict",
          "La solicitud cambió. Revisa su estado actual.",
        );
      const at = Date.now();
      const next = {
        ...stale(share, { ...share, status: "Revocado" }),
        at,
      } as Entity & Share;
      await store.batch([
        { op: "put", entity: next, expectedAt: share.at },
        {
          op: "put",
          entity: row("event", "Enlace revocado · " + share.name, {
            matter: share.matter,
            parent: share.id,
            owner: prefs.name,
          }),
        },
      ]);
      return next;
    },
  };
}

export function httpLinks(baseUrl: string, request?: typeof fetch): LinkPort {
  const { send, readAs } = httpClient(baseUrl, request);
  return {
    async revoke(shareId) {
      return readAs<Entity & Share>(
        await send("POST", "shares/" + encodeURIComponent(shareId) + "/revoke"),
        (b) => isEntity(b) && b.kind === "share",
      );
    },
  };
}

export const linkPort = apiBase ? httpLinks(apiBase) : localLinks(repository);
