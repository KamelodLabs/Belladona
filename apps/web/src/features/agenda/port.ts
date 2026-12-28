/**
 * The calendar subscription link. The current token arrives with the
 * preferences as `agendaFeed`; only the server writes it.
 */
import { apiBase } from "../overview/config";
import { httpClient } from "../overview/http-repository";

export type FeedPort = {
  /** A new token; the previous link stops updating. */
  issue(): Promise<string>;
  revoke(): Promise<void>;
};

export function localFeed(
  write: (values: { agendaFeed: string }) => unknown,
): FeedPort {
  return {
    async issue() {
      const agendaFeed = crypto.randomUUID().replaceAll("-", "");
      write({ agendaFeed });
      return agendaFeed;
    },
    async revoke() {
      write({ agendaFeed: "" });
    },
  };
}

export function httpFeed(baseUrl: string, request?: typeof fetch): FeedPort {
  const { send, readAs } = httpClient(baseUrl, request);
  return {
    async issue() {
      const body = await readAs<{ token: string }>(
        await send("POST", "calendar/subscription"),
        (b) => typeof b.token === "string",
      );
      return body.token;
    },
    async revoke() {
      await send("DELETE", "calendar/subscription");
    },
  };
}

export const serverFeed = apiBase ? httpFeed(apiBase) : undefined;
