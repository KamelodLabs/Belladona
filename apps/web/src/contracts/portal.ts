// What a guest of a request link may receive. See README.md, "Portal".
import type { RequestItem, Share } from "./entities";

export type PortalFile = {
  id: string;
  name: string;
  at: number;
  size: number;
  format: string;
  /** Uploaded after the last send, so it may still be taken back. */
  removable: boolean;
};
export type PortalItem = Omit<RequestItem, "draft"> & {
  value: string;
  files: PortalFile[];
  savedAt?: number;
  done: boolean;
  /** Sent and not returned: read only. */
  sent: boolean;
  /** What the firm asked to change. */
  note?: string;
  /** Returned after the last send, so the form is the page to show. */
  reopened: boolean;
};
export type PortalView = {
  firm: string;
  contact?: Share["contact"];
  company?: string;
  recipient: string;
  title: string;
  expires: string;
  items: PortalItem[];
  delivered: { id: string; name: string; text?: string }[];
  /** Something is saved that no send has delivered yet. */
  unsent: boolean;
  sentAt: number;
  submitted?: Share["submitted"];
};

/** The answer to a link before any code. An unknown link says nothing. */
export type PortalGate =
  | { state: "invalid" }
  | { state: "revoked"; firm: string; contact?: Share["contact"] }
  | {
      state: "expired";
      firm: string;
      contact?: Share["contact"];
      expires: string;
    }
  | {
      state: "open";
      firm: string;
      recipient: string;
      /** Masked by the server, such as `r••••@cliente.mx`. */
      sentTo: string;
      expires: string;
      /** Epoch milliseconds until which no code is compared. */
      lockedUntil?: number;
    };

export type PortalCodeResult =
  | { result: "ok" }
  | { result: "wrong"; left: number }
  | { result: "locked"; until: number };
