/**
 * What a visitor of a request link may see and do. The browser only mirrors
 * the rules: the server issues and hashes the link token, expires it, checks
 * and rate-limits the emailed code, and enforces every one of these.
 */
import type { Delivery, RequestItem, Share } from "../../contracts";
import { demoMode } from "../overview/config";

export type LinkState = "open" | "expired" | "revoked" | "invalid";

/** Fail closed: anything that is not clearly a sent, live request is invalid. */
export function linkState(share: Share | undefined, today: string): LinkState {
  if (
    !share ||
    share.kind !== "share" ||
    share.trash ||
    share.pin ||
    !share.token ||
    !share.sentAt ||
    !share.expires
  )
    return "invalid";
  if (share.status === "Revocado") return "revoked";
  if (share.status !== "Activo" && share.status !== "Completado")
    return "invalid";
  return share.expires < today ? "expired" : "open";
}

// Local demo only. The server emails a random short-lived code per share, checks
// it and counts the attempts; the browser never receives it.
export const portalCode = () => (demoMode() ? "482913" : undefined);

export const maxAttempts = 5;
export const lockMs = 15 * 60_000;
export type Attempts = { failed: number; until?: number };

/** One try of the emailed code. A locked link does not even compare it. */
export function tryCode(
  before: Attempts,
  code: string,
  expected: string | undefined,
  now: number,
): { ok: boolean; attempts: Attempts } {
  if (before.until && now < before.until)
    return { ok: false, attempts: before };
  if (code === expected) return { ok: true, attempts: { failed: 0 } };
  const failed = (before.until ? 0 : before.failed) + 1;
  return {
    ok: false,
    attempts:
      failed >= maxAttempts ? { failed, until: now + lockMs } : { failed },
  };
}

export const maxUpload = 20_000_000;
export const maxFiles = 10;
export const maxText = 4000;
const uploadTypes: Record<string, string> = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
};
export const accept = Object.keys(uploadTypes)
  .map((e) => "." + e)
  .join(",");

/** For reading only: it never becomes a path, a key or an address. */
export function displayName(name: string) {
  const clean = (name.split(/[\\/]/).pop() ?? "")
    .replace(/[\p{Cc}\p{Cf}<>:"|?*]/gu, "")
    .replace(/^[.\s]+/, "")
    .trim();
  if (!clean) return "archivo";
  if (clean.length <= 120) return clean;
  const ext = /\.\w{1,8}$/.exec(clean)?.[0] ?? "";
  return clean.slice(0, 120 - ext.length) + ext;
}

/** Judged on what the browser says of the file, before a byte of it is read. */
export function checkUpload(file: {
  name: string;
  type: string;
  size: number;
}):
  | { ok: true; name: string; format: string }
  | { ok: false; reason: "type" | "size" } {
  const name = displayName(file.name);
  const ext = /\.(\w+)$/.exec(name)?.[1]?.toLowerCase() ?? "";
  if (!Object.hasOwn(uploadTypes, ext) || uploadTypes[ext] !== file.type)
    return { ok: false, reason: "type" };
  if (!file.size || file.size > maxUpload) return { ok: false, reason: "size" };
  return { ok: true, name, format: ext.toUpperCase() };
}

const mine = (share: Share, deliveries: Delivery[]) =>
  deliveries.filter(
    (d) =>
      !d.trash &&
      d.parent === share.id &&
      d.matter === share.matter &&
      d.status !== "Sustituido",
  );

const filled = (d: Delivery) => !!(d.file || d.text?.trim());

/** The answers a send changes: drafts go out, what they replace is retired. */
export function onSubmit<T extends Delivery>(own: T[]): T[] {
  const replaced = new Set(
    own
      .filter(
        (d) =>
          d.status !== "Corregir" && d.status !== "Sustituido" && filled(d),
      )
      .map((d) => d.item),
  );
  return own.flatMap((d) =>
    d.status === "Borrador" && filled(d)
      ? [{ ...d, status: "Por revisar" }]
      : d.status === "Corregir" && replaced.has(d.item)
        ? [{ ...d, status: "Sustituido" }]
        : [],
  );
}

/** The item a guest may still fill in: visible, and nothing of it sent. */
export function writable(
  share: Share,
  deliveries: Delivery[],
  itemId: string,
): RequestItem | undefined {
  const item = share.items?.find((i) => i.id === itemId && !i.draft);
  if (!item) return;
  const own = mine(share, deliveries).filter((d) => d.item === itemId);
  const closed = own.some(
    (d) =>
      d.status === "Aceptado" ||
      (item.type !== "file" && d.status === "Por revisar"),
  );
  return closed ? undefined : item;
}

/** The value to store for a typed answer, or nothing when it is refused. */
export function cleanAnswer(
  share: Share,
  deliveries: Delivery[],
  itemId: string,
  value: string,
) {
  const item = writable(share, deliveries, itemId);
  if (!item || item.type === "file") return;
  if (item.type === "option")
    return value === "" || item.options?.includes(value) ? value : undefined;
  if (item.type === "date")
    return value === "" || /^\d{4}-\d{2}-\d{2}$/.test(value)
      ? value
      : undefined;
  return value.slice(0, maxText);
}

/** A published copy with the version it was taken from. */
export const copyName = (c: { name: string; versions?: unknown[] }) =>
  c.versions?.length ? c.name + " v" + (c.versions.length + 1) : c.name;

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

/** Built field by field: whatever is not listed here never reaches the page. */
export function portalView(
  share: Share,
  deliveries: Delivery[],
  firm: string,
): PortalView {
  const own = mine(share, deliveries);
  const items = (share.items ?? [])
    .filter((i) => !i.draft)
    .map((i): PortalItem => {
      const all = own.filter((d) => d.item === i.id);
      const returned = all.filter((d) => d.status === "Corregir");
      const live = all.filter((d) => d.status !== "Corregir");
      const files =
        i.type === "file"
          ? live.map((d) => ({
              id: d.id,
              name: d.name,
              at: d.at,
              size: d.size ?? 0,
              format: d.format ?? "",
              removable:
                d.status !== "Aceptado" && d.at > (share.submitted?.at ?? 0),
            }))
          : [];
      const value =
        i.type === "file" ? "" : ((live[0] ?? returned[0])?.text ?? "");
      return {
        id: i.id,
        label: i.label,
        short: i.short,
        help: i.help,
        type: i.type,
        options: i.options,
        value,
        files,
        savedAt: live[0]?.at,
        done: i.type === "file" ? files.length > 0 : !!live[0]?.text?.trim(),
        sent: !writable(share, deliveries, i.id),
        note: live.length ? undefined : returned[0]?.review,
        reopened:
          !live.length &&
          returned.some((d) => d.at > (share.submitted?.at ?? 0)),
      };
    });
  return {
    firm,
    contact: share.contact,
    company: share.company,
    recipient: share.recipient ?? "",
    title: share.name,
    expires: share.expires ?? "",
    items,
    unsent: own.some((d) => d.status === "Borrador" && filled(d)),
    delivered: (share.copies ?? []).map((c) => ({
      id: c.id,
      name: copyName(c),
      text: share.download ? c.text : undefined,
    })),
    sentAt: share.sentAt ?? 0,
    submitted: share.submitted,
  };
}

export const progress = (view: PortalView) => ({
  done: view.items.filter((i) => i.done).length,
  total: view.items.length,
});

export const mail = (address = "") =>
  /^[\w.+-]+@[\w-]+(\.[\w-]+)+$/.test(address)
    ? "mailto:" + address
    : undefined;
