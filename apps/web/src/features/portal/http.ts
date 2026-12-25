// The Go backend adapter: one method per "Portal" endpoint in contracts/README.md.
import {
  RepositoryError,
  type PortalCodeResult,
  type PortalGate,
  type PortalView,
} from "../../contracts";
import { httpCall } from "../overview/http-repository";
import type { PortalPort } from "./api";
import { checkUpload } from "./model";

export function httpPortal(
  baseUrl: string,
  request?: typeof fetch,
): PortalPort {
  const call = httpCall(baseUrl, request);
  const at = (token: string, ...rest: string[]) =>
    ["portal", token, ...rest].map(encodeURIComponent).join("/");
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
  return {
    open: async (token) =>
      read<PortalGate>(await call(at(token)), (b) =>
        ["invalid", "revoked", "expired", "open"].includes(b.state),
      ),
    async sendCode(token) {
      await send("POST", at(token, "code"));
    },
    verify: async (token, code) =>
      read<PortalCodeResult>(
        await send("POST", at(token, "verify"), { code }),
        (b) => ["ok", "wrong", "locked"].includes(b.result),
      ),
    view: async (token) =>
      read<PortalView>(
        await call(at(token, "request")),
        (b) => Array.isArray(b.items) && Array.isArray(b.delivered),
      ),
    async answer(token, itemId, value) {
      await send("PUT", at(token, "items", itemId, "answer"), { value });
    },
    async upload(token, itemId, file) {
      const check = checkUpload(file);
      if (!check.ok) return check.reason;
      const body = new FormData();
      body.set("file", file, check.name);
      await call(at(token, "items", itemId, "files"), {
        method: "POST",
        body,
      });
    },
    async remove(token, fileId) {
      await send("DELETE", at(token, "files", fileId));
    },
    async submit(token) {
      await send("POST", at(token, "submit"));
    },
    async leave(token) {
      await send("DELETE", at(token, "session"));
    },
    // ponytail: no push channel in the contract; a write tells what changed.
    watch: () => () => {},
  };
}
