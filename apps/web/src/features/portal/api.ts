/**
 * The portal port: everything a guest of a request link can ask for, and
 * nothing else. The local adapter filters the local data itself.
 */
import type { PortalCodeResult, PortalGate, PortalView } from "../../contracts";
import { apiBase } from "../overview/config";
import { repository } from "../overview/repository";
import { httpPortal } from "./http";
import { localPortal } from "./local";

export type UploadProblem = "type" | "size" | "count" | "closed";

export interface PortalPort {
  open(token: string): Promise<PortalGate>;
  /** The server emails a code, or does nothing while one is still live. */
  sendCode(token: string): Promise<void>;
  verify(token: string, code: string): Promise<PortalCodeResult>;
  /** Rejects with `unauthorized` before the code is verified. */
  view(token: string): Promise<PortalView>;
  answer(token: string, itemId: string, value: string): Promise<void>;
  upload(
    token: string,
    itemId: string,
    file: File,
  ): Promise<UploadProblem | undefined>;
  remove(token: string, fileId: string): Promise<void>;
  submit(token: string): Promise<void>;
  /** Ends the guest session of this link. */
  leave(token: string): Promise<void>;
  /** Calls back when the request changed under the page. Returns unsubscribe. */
  watch(onChange: () => void): () => void;
}

/** The single place that selects the adapter. */
export const portal: PortalPort = apiBase
  ? httpPortal(apiBase)
  : localPortal(repository, () => localStorage);
