/**
 * The only writes a visitor of a link may cause. Each one re-reads the request,
 * so a revoked or changed link stops it, and names that version in the batch.
 */
import type { Delivery, Share } from "../../contracts";
import { day, row, type Item } from "../overview/model";
import { repository } from "../overview/repository";
import { acceptsDelivery, deliver, find, records } from "../overview/store";
import {
  checkUpload,
  cleanAnswer,
  linkState,
  maxFiles,
  portalView,
  progress,
  writable,
} from "./model";

let chain: Promise<unknown> = Promise.resolve();
// One write at a time: each names the version the one before it left.
const serial = <T>(job: () => Promise<T>) => {
  const next = chain.then(job);
  chain = next.catch(() => {});
  return next;
};

function open(id: string) {
  const share = find(id);
  return share?.kind === "share" &&
    linkState(share, day()) === "open" &&
    acceptsDelivery(share)
    ? share
    : undefined;
}
const answers = () =>
  records().filter((d): d is Item & Delivery => d.kind === "delivery");
const put = (item: Item) => ({ item, event: "" });
/** Leaves the request as it is, and refuses the batch if it has changed. */
const same = (share: Share) => ({ ...put(share as Item), keepDate: true });
const event = (share: Share, text: string) =>
  put(
    row("event", text, {
      matter: share.matter,
      parent: share.id,
      owner: "Cliente",
    }),
  );
const answer = (share: Share, itemId: string, id: string, name: string) =>
  row("delivery", name, {
    id,
    matter: share.matter,
    parent: share.id,
    item: itemId,
  });

export const saveAnswer = (shareId: string, itemId: string, value: string) =>
  serial(async () => {
    const share = open(shareId);
    if (!share) return false;
    const clean = cleanAnswer(share, answers(), itemId, value);
    if (clean === undefined) return false;
    const id = share.id + ":" + itemId;
    const label = share.items!.find((i) => i.id === itemId)!.label;
    const before = find(id) ?? answer(share, itemId, id, label);
    return deliver([
      put({ ...before, text: clean, status: "Borrador" } as Item),
      same(share),
    ]);
  });

export type UploadProblem = "type" | "size" | "count" | "closed";

export const addFile = (shareId: string, itemId: string, file: File) =>
  serial(async (): Promise<UploadProblem | undefined> => {
    const check = checkUpload(file);
    if (!check.ok) return check.reason;
    const allowed = () => {
      const share = open(shareId);
      return share && writable(share, answers(), itemId)?.type === "file"
        ? share
        : undefined;
    };
    const share = allowed();
    if (!share) return "closed";
    const own = portalView(share, answers(), "").items;
    if (own.find((i) => i.id === itemId)!.files.length >= maxFiles)
      return "count";
    const id = crypto.randomUUID();
    await repository.files.put(id, file);
    // The link may have been revoked while the file was being stored.
    const latest = allowed();
    const saved =
      !!latest &&
      (await deliver([
        put({
          ...answer(latest, itemId, id, check.name),
          file: id,
          size: file.size,
          format: check.format,
          status: "Por revisar",
        }),
        same(latest),
      ]));
    if (!saved) await repository.files.remove([id]);
    return saved ? undefined : "closed";
  });

export const removeFile = (shareId: string, id: string) =>
  serial(async () => {
    const share = open(shareId);
    if (!share) return false;
    const removable = portalView(share, answers(), "").items.some((i) =>
      i.files.some((f) => f.id === id && f.removable),
    );
    if (!removable) return false;
    const gone = await deliver([
      put({ ...find(id)!, status: "Sustituido" } as Item),
      same(share),
    ]);
    if (gone) await repository.files.remove([id]);
    return gone;
  });

export const submit = (shareId: string) =>
  serial(async () => {
    const share = open(shareId);
    if (!share) return false;
    const { done, total } = progress(portalView(share, answers(), ""));
    const own = answers().filter((d) => d.parent === share.id);
    const replaced = new Set(
      own.filter((d) => d.status !== "Corregir").map((d) => d.item),
    );
    return deliver([
      ...own.flatMap((d) =>
        d.status === "Borrador" && d.text?.trim()
          ? [put({ ...d, status: "Por revisar" })]
          : d.status === "Corregir" && replaced.has(d.item)
            ? [put({ ...d, status: "Sustituido" })]
            : [],
      ),
      event(share, `Envió ${done} de ${total} puntos`),
      put({
        ...share,
        status: done === total ? "Completado" : "Activo",
        submitted: { at: Date.now(), done, total },
      } as Item),
    ]);
  });

export const markOpened = (shareId: string) =>
  serial(async () => {
    const share = open(shareId);
    if (!share || share.openedAt) return;
    await deliver([
      {
        ...put({ ...share, openedAt: Date.now() } as Item),
        keepDate: true,
      },
      event(share, "Abrió el enlace con código"),
    ]);
  });
