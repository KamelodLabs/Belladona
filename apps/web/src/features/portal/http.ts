// The Go backend adapter: one method per "Portal" endpoint in contracts/README.md.
import {
  type PortalCodeResult,
  type PortalGate,
  type PortalView,
} from "../../contracts";
import { httpClient } from "../overview/http-repository";
import type { PortalPort } from "./api";
import { checkUpload } from "./model";

export function httpPortal(
  baseUrl: string,
  request?: typeof fetch,
): PortalPort {
  const { call, send, readAs } = httpClient(baseUrl, request);
  const at = (token: string, ...rest: string[]) =>
    ["portal", token, ...rest].map(encodeURIComponent).join("/");
  return {
    open: async (token) =>
      readAs<PortalGate>(await call(at(token)), (b) =>
        ["invalid", "revoked", "expired", "open"].includes(b.state),
      ),
    async sendCode(token) {
      await send("POST", at(token, "code"));
    },
    verify: async (token, code) =>
      readAs<PortalCodeResult>(
        await send("POST", at(token, "verify"), { code }),
        (b) => ["ok", "wrong", "locked"].includes(b.result),
      ),
    view: async (token) =>
      readAs<PortalView>(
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
