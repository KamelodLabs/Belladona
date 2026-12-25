/**
 * What reaches the client after sending (revoke, extend, return a document):
 * the server decides it; locally the rules do.
 */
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
  /** Thirty more days, from today or from the current expiry if later. */
  extend(shareId: string): Promise<Share>;
  /** Asks the client again for a delivered document and reopens the request. */
  giveBack(shareId: string, deliveryId: string): Promise<Share>;
  /** Takes a flagged document as it is. */
  accept(shareId: string, deliveryId: string): Promise<Share>;
};

export function localLinks(store: Repository): LinkPort {
  /**
   * The gate every command passes, on the request as stored now. `writes` says
   * what changes; the last request write is what the caller gets back.
   */
  async function command(
    shareId: string,
    kind: "extend" | "revoke" | "return" | "accept",
    change: (
      share: Entity & Share,
      items: Entity[],
    ) => { share: Partial<Share>; also?: Entity; event: string },
  ) {
    const items = await everything(store);
    const prefs = await store.preferences();
    const firm = firmOf(items, prefs);
    if (!canSend(firm, actorOf(firm, sessionOf(firm, prefs))))
      throw new RepositoryError(
        "forbidden",
        "Tu perfil no puede cambiar la solicitud.",
      );
    const share = items.find((d) => d.id === shareId && d.kind === "share") as
      (Entity & Share) | undefined;
    // Accepting what already arrived does not reach the client.
    if (!share || (kind !== "accept" && !mayChange(share, kind, day())))
      throw changed();
    const made = change(share, items);
    const at = Date.now();
    const next = {
      ...stale(share, { ...share, ...made.share }),
      at,
    } as Entity & Share;
    const audited = made.also ?? share;
    await store.batch([
      { op: "put", entity: next, expectedAt: share.at },
      ...(made.also
        ? [
            {
              op: "put" as const,
              entity: { ...made.also, at },
              expectedAt: made.also.at,
            },
          ]
        : []),
      {
        op: "put",
        entity: row("event", made.event + " · " + audited.name, {
          matter: share.matter,
          parent: audited.id,
          owner: prefs.name,
        }),
      },
    ]);
    return next;
  }
  const changed = () =>
    new RepositoryError(
      "conflict",
      "La solicitud cambió. Revisa su estado actual.",
    );
  const delivered = (items: Entity[], shareId: string, deliveryId: string) => {
    const found = items.find(
      (d) =>
        d.id === deliveryId && d.kind === "delivery" && d.parent === shareId,
    );
    if (!found) throw changed();
    return found;
  };
  return {
    accept: (shareId, deliveryId) =>
      command(shareId, "accept", (_, items) => ({
        share: {},
        also: {
          ...delivered(items, shareId, deliveryId),
          status: "Aceptado",
        } as Entity,
        event: "Entrega aceptada",
      })),
    revoke: (shareId) =>
      command(shareId, "revoke", () => ({
        share: { status: "Revocado" },
        event: "Enlace revocado",
      })),
    extend: (shareId) =>
      command(shareId, "extend", (share) => {
        const today = day();
        const from = share.expires! > today ? share.expires! : today;
        return {
          share: { expires: day(30, new Date(from + "T12:00")) },
          event: "Enlace extendido",
        };
      }),
    giveBack: (shareId, deliveryId) =>
      command(shareId, "return", (_, items) => {
        const delivery = delivered(items, shareId, deliveryId);
        return {
          share: { status: "Activo" },
          also: { ...delivery, status: "Corregir" } as Entity,
          event: "Corrección pedida",
        };
      }),
  };
}

export function httpLinks(baseUrl: string, request?: typeof fetch): LinkPort {
  const { send, readAs } = httpClient(baseUrl, request);
  const command = async (path: string) =>
    readAs<Entity & Share>(
      await send("POST", "shares/" + path),
      (b) => isEntity(b) && b.kind === "share",
    );
  const id = encodeURIComponent;
  return {
    revoke: (share) => command(id(share) + "/revoke"),
    extend: (share) => command(id(share) + "/extend"),
    giveBack: (share, delivery) =>
      command(id(share) + "/deliveries/" + id(delivery) + "/return"),
    accept: (share, delivery) =>
      command(id(share) + "/deliveries/" + id(delivery) + "/accept"),
  };
}

export const linkPort = apiBase ? httpLinks(apiBase) : localLinks(repository);
