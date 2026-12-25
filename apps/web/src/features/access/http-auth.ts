// The Go backend adapter: one method per "Access" endpoint in contracts/README.md.
import {
  RepositoryError,
  type CodeResult,
  type InvitationLink,
  type Session,
  type SignupOffer,
  type Workspaces,
} from "../../contracts";
import { httpCall } from "../overview/http-repository";
import type { Auth } from "./auth";

export function httpAuth(baseUrl: string, request?: typeof fetch): Auth {
  const call = httpCall(baseUrl, request);
  const send = (method: string, path: string, body?: unknown) =>
    call(path, {
      method,
      ...(body !== undefined && {
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }),
    });
  async function read<T>(response: Response, ok: (body: T) => unknown) {
    const body = (await response.json().catch(() => undefined)) as T;
    if (!body || !ok(body))
      throw new RepositoryError(
        "internal",
        "El servicio respondió con datos no válidos.",
        response.headers.get("x-request-id") ?? "",
      );
    return body;
  }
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
      const body = await read<{ result: CodeResult }>(
        await send("POST", "auth/verify", input),
        (b) => ["ok", "wrong", "expired"].includes(b.result),
      );
      return body.result;
    },
    session: () =>
      unless(
        "unauthorized",
        call("auth/session").then((r) =>
          read<Session>(r, (b) => typeof b.email === "string"),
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
          read<InvitationLink>(r, (b) => typeof b.state === "string"),
        ),
      ),
    async acceptInvitation(token, name) {
      await send("POST", invitation(token) + "/accept", { name });
    },
    async invite(invitations) {
      await send("POST", "invitations", { invitations });
    },
    workspaces: async () =>
      read<Workspaces>(await call("workspaces"), (b) => Array.isArray(b.items)),
    async switchWorkspace(id) {
      await send("POST", "auth/session/workspace", { id });
    },
    offer: async () =>
      read<SignupOffer>(await call("signup/offer"), (b) =>
        Array.isArray(b.plans),
      ),
  };
}
