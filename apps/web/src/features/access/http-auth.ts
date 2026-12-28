// The Go backend adapter: one method per "Access" endpoint in contracts/README.md.
import {
  RepositoryError,
  type ActiveSession,
  type CodeResult,
  type InvitationLink,
  type SecondFactor,
  type Session,
  type SignupOffer,
  type Workspaces,
} from "../../contracts";
import { httpClient } from "../overview/http-repository";
import type { Auth } from "./auth";

export function httpAuth(baseUrl: string, request?: typeof fetch): Auth {
  const { call, send, readAs } = httpClient(baseUrl, request);
  /** `null` for the one error that is an answer. */
  const unless = async <T>(code: string, job: Promise<T>) => {
    try {
      return await job;
    } catch (error) {
      if (error instanceof RepositoryError && error.code === code) return null;
      throw error;
    }
  };
  const invitation = (token: string) =>
    "invitations/" + encodeURIComponent(token);
  return {
    async sendCode(input) {
      await send("POST", "auth/code", input);
    },
    async verifyCode(input) {
      const body = await readAs<{ result: CodeResult }>(
        await send("POST", "auth/verify", input),
        (b) => ["ok", "wrong", "expired"].includes(b.result),
      );
      return body.result;
    },
    session: () =>
      unless(
        "unauthorized",
        call("auth/session").then((r) =>
          readAs<Session>(r, (b) => typeof b.email === "string"),
        ),
      ),
    async signOut() {
      // A session that already ended is signed out.
      await unless("unauthorized", send("DELETE", "auth/session"));
    },
    async provider(name, next) {
      // The server runs the provider's flow and comes back to `next`.
      location.assign(
        baseUrl.replace(/\/$/, "") +
          "/v1/auth/providers/" +
          name +
          "?next=" +
          encodeURIComponent(next),
      );
      return "redirect";
    },
    invitation: (token) =>
      unless(
        "not_found",
        call(invitation(token)).then((r) =>
          readAs<InvitationLink>(r, (b) => typeof b.state === "string"),
        ),
      ),
    async acceptInvitation(token, name) {
      await send("POST", invitation(token) + "/accept", { name });
    },
    async invite(invitations) {
      await send("POST", "invitations", { invitations });
    },
    workspaces: async () =>
      readAs<Workspaces>(await call("workspaces"), (b) =>
        Array.isArray(b.items),
      ),
    async switchWorkspace(id) {
      await send("POST", "auth/session/workspace", { id });
    },
    offer: async () =>
      readAs<SignupOffer>(await call("signup/offer"), (b) =>
        Array.isArray(b.plans),
      ),
    sessions: async () =>
      (
        await readAs<{ items: ActiveSession[] }>(
          await call("auth/sessions"),
          (b) => Array.isArray(b.items),
        )
      ).items,
    async closeSession(id) {
      await send("DELETE", "auth/sessions/" + encodeURIComponent(id));
    },
    async closeOtherSessions() {
      await send("DELETE", "auth/sessions");
    },
    secondFactor: async () => ({
      ...(await readAs<SecondFactor>(
        await call("auth/second-factor"),
        (b) => typeof b.enabled === "boolean",
      )),
      manageable: true,
    }),
    enrollSecondFactor: async () =>
      (
        await readAs<{ url: string }>(
          await send("POST", "auth/second-factor"),
          // Only a page of the web, never a script address.
          (b) => /^https:\/\//.test(b.url),
        )
      ).url,
    async disableSecondFactor() {
      await send("DELETE", "auth/second-factor");
    },
  };
}
