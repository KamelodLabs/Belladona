/**
 * Local mode's side of the portal port. It plays the server: the link, the
 * code and every write are checked against what is stored now, and only the
 * view built for this one request is returned.
 */
import {
  RepositoryError,
  type Delivery,
  type Repository,
  type Share,
} from "../../contracts";
import { localDelay } from "../overview/config";
import { day, row, type Item } from "../overview/model";
import type { PortalPort, UploadProblem } from "./api";
import {
  checkUpload,
  cleanAnswer,
  linkState,
  maxAttempts,
  maxFiles,
  onSubmit,
  portalCode,
  portalView,
  progress,
  tryCode,
  writable,
  type Attempts,
} from "./model";

type Request = Item & Share;
const gone = () =>
  new RepositoryError("not_found", "Este enlace ya no está activo.");
const closed = () =>
  new RepositoryError("conflict", "Este punto ya no admite cambios.");

export function localPortal(
  repository: Repository,
  storage: () => Storage,
): PortalPort {
  // Links whose code was verified in this page. A reload asks again.
  const verified = new Set<string>();
  const attemptsKey = (id: string) => "galeeuz-code:" + id;
  const attempts = (id: string): Attempts =>
    JSON.parse(storage().getItem(attemptsKey(id)) || '{"failed":0}');

  async function all() {
    const items: Item[] = [];
    let cursor: string | undefined;
    do {
      const page = await repository.list({ cursor, limit: 500 });
      items.push(...page.items);
      cursor = page.nextCursor ?? undefined;
    } while (cursor);
    return items;
  }
  async function read(token: string) {
    const items = await all();
    const share = items.find(
      (d): d is Request => d.kind === "share" && !!token && d.token === token,
    );
    return {
      items,
      share,
      state: linkState(share, day()),
      firm: (await repository.preferences()).firm ?? "",
      deliveries: items.filter(
        (d): d is Item & Delivery => d.kind === "delivery",
      ),
    };
  }
  /** The request of a live link, for a guest who passed the code. */
  async function mine(token: string) {
    const found = await read(token);
    if (!found.share || found.state !== "open") throw gone();
    if (!verified.has(token))
      throw new RepositoryError("unauthorized", "Escribe el código otra vez.");
    return { ...found, share: found.share };
  }

  // One write at a time: each names the version the one before it left.
  let chain: Promise<unknown> = Promise.resolve();
  const serial = <T>(job: () => Promise<T>) => {
    const next = chain.then(localDelay).then(job);
    chain = next.catch(() => {});
    return next;
  };
  type Change = { item: Item; keepDate?: boolean };
  /** One batch that is refused when anything in it changed since `items`. */
  const write = (items: Item[], changes: Change[]) => {
    const now = Date.now();
    return repository.batch(
      changes.map(({ item, keepDate }) => ({
        op: "put" as const,
        entity: { ...item, at: keepDate ? item.at : now },
        expectedAt: items.find((d) => d.id === item.id)?.at,
      })),
    );
  };
  /** Leaves the request as it is, and refuses the batch if it has changed. */
  const same = (share: Request): Change => ({ item: share, keepDate: true });
  const event = (share: Share, text: string): Change => ({
    item: row("event", text, {
      matter: share.matter,
      parent: share.id,
      owner: "Cliente",
    }),
  });
  const answer = (share: Share, itemId: string, id: string, name: string) =>
    row("delivery", name, {
      id,
      matter: share.matter,
      parent: share.id,
      item: itemId,
    });

  return {
    async open(token) {
      await localDelay();
      const { share, state, firm } = await read(token);
      if (!share || state === "invalid") return { state: "invalid" };
      const contact = share.contact && { contact: share.contact };
      if (state === "revoked") return { state, firm, ...contact };
      const expires = share.expires!;
      if (state === "expired") return { state, firm, ...contact, expires };
      const [user = "", domain = ""] = (share.email ?? "").split("@");
      const { until } = attempts(share.id);
      return {
        state,
        firm,
        recipient: share.recipient ?? "",
        sentTo: user.slice(0, 1) + "••••@" + domain,
        expires,
        ...(until && until > Date.now() && { lockedUntil: until }),
      };
    },
    // Nothing is sent in local mode.
    sendCode: localDelay,
    async verify(token, code) {
      await localDelay();
      const { items, share, state } = await read(token);
      if (!share || state !== "open") throw gone();
      const tried = tryCode(attempts(share.id), code, portalCode(), Date.now());
      storage().setItem(attemptsKey(share.id), JSON.stringify(tried.attempts));
      if (!tried.ok) {
        const { until, failed } = tried.attempts;
        return until
          ? { result: "locked", until }
          : { result: "wrong", left: maxAttempts - failed };
      }
      verified.add(token);
      // The first opening is noted; failing to note it keeps nobody out.
      if (!share.openedAt)
        await write(items, [
          { item: { ...share, openedAt: Date.now() }, keepDate: true },
          event(share, "Abrió el enlace con código"),
        ]).catch(() => {});
      return { result: "ok" };
    },
    async view(token) {
      await localDelay();
      const { share, deliveries, firm } = await mine(token);
      return portalView(share, deliveries, firm);
    },
    answer: (token, itemId, value) =>
      serial(async () => {
        const { items, share, deliveries } = await mine(token);
        const clean = cleanAnswer(share, deliveries, itemId, value);
        if (clean === undefined) throw closed();
        const id = share.id + ":" + itemId;
        const label = share.items!.find((i) => i.id === itemId)!.label;
        const before =
          deliveries.find((d) => d.id === id) ??
          answer(share, itemId, id, label);
        await write(items, [
          { item: { ...before, text: clean, status: "Borrador" } },
          same(share),
        ]);
      }),
    upload: (token, itemId, file) =>
      serial(async (): Promise<UploadProblem | undefined> => {
        const check = checkUpload(file);
        if (!check.ok) return check.reason;
        const allowed = async () => {
          const found = await mine(token);
          return writable(found.share, found.deliveries, itemId)?.type ===
            "file"
            ? found
            : undefined;
        };
        const before = await allowed();
        if (!before) return "closed";
        const own = portalView(before.share, before.deliveries, "").items;
        if (own.find((i) => i.id === itemId)!.files.length >= maxFiles)
          return "count";
        const id = crypto.randomUUID();
        await repository.files.put(id, file);
        try {
          // The link may have been revoked while the file was being stored.
          const latest = await allowed();
          if (!latest) throw closed();
          await write(latest.items, [
            {
              item: {
                ...answer(latest.share, itemId, id, check.name),
                file: id,
                size: file.size,
                format: check.format,
                status: "Borrador",
              },
            },
            same(latest.share),
          ]);
        } catch (error) {
          await repository.files.remove([id]);
          throw error;
        }
      }),
    remove: (token, fileId) =>
      serial(async () => {
        const { items, share, deliveries } = await mine(token);
        const removable = portalView(share, deliveries, "").items.some((i) =>
          i.files.some((f) => f.id === fileId && f.removable),
        );
        if (!removable) throw closed();
        await write(items, [
          {
            item: {
              ...deliveries.find((d) => d.id === fileId)!,
              status: "Sustituido",
            },
          },
          same(share),
        ]);
        await repository.files.remove([fileId]);
      }),
    submit: (token) =>
      serial(async () => {
        const { items, share, deliveries } = await mine(token);
        const { done, total } = progress(portalView(share, deliveries, ""));
        const own = deliveries.filter((d) => d.parent === share.id);
        await write(items, [
          ...onSubmit(own).map((item) => ({ item })),
          event(share, `Envió ${done} de ${total} puntos`),
          {
            item: {
              ...share,
              status: done === total ? "Completado" : "Activo",
              submitted: { at: Date.now(), done, total },
            },
          },
        ]);
      }),
    async leave(token) {
      await localDelay();
      verified.delete(token);
    },
    watch: (onChange) => repository.watch(onChange),
  };
}
