/**
 * Putting a notice away. Notices belong to the server; what is archived belongs
 * to each member, so the client only names the notice.
 */
import { RepositoryError, type Entity, type Repository } from "../../contracts";
import { apiBase } from "./config";
import { httpClient } from "./http-repository";
import { memberOf } from "./member";
import { row, seesInternal } from "./model";
import { everything, repository } from "./repository";

export type InboxPort = { archive(noticeId: string): Promise<void> };

export function localInbox(store: Repository): InboxPort {
  return {
    async archive(noticeId) {
      const items = await everything(store);
      const prefs = await store.preferences();
      if (!seesInternal(prefs))
        throw new RepositoryError("forbidden", "Tu perfil es de solo lectura");
      const member = memberOf({ items, prefs });
      const stored = items.find((d) => d.id === "inbox" && d.kind === "inbox");
      const data = (stored?.kind === "inbox" && stored.data) || {
        notices: [],
      };
      const archived = data.archived?.[member] ?? [];
      if (archived.includes(noticeId)) return;
      const record = stored ?? row("inbox", "inbox", { id: "inbox" });
      await store.batch([
        {
          op: "put",
          entity: {
            ...record,
            data: {
              ...data,
              archived: { ...data.archived, [member]: [...archived, noticeId] },
            },
            at: Date.now(),
          } as Entity,
          expectedAt: stored?.at,
        },
      ]);
    },
  };
}

export function httpInbox(baseUrl: string, request?: typeof fetch): InboxPort {
  const { send } = httpClient(baseUrl, request);
  return {
    async archive(noticeId) {
      await send("POST", "inbox/" + encodeURIComponent(noticeId) + "/archive");
    },
  };
}

export const inboxPort = apiBase ? httpInbox(apiBase) : localInbox(repository);
