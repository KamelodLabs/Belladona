import {
  RepositoryError,
  type Entity,
  type ErrorCode,
  type Mutation,
  type Repository,
} from "../../contracts";
import { migrateChecks } from "../verification";
import { migrateReview } from "../table-review/migrate";
import { apiBase } from "./config";
import { httpRepository } from "./http-repository";
import { dataKey, type DB } from "./model";
import { sample as workspace } from "./sample";
import { workspaceData } from "./workspaces";

const fail = (code: ErrorCode, message: string) =>
  new RepositoryError(code, message);

/** Applies mutations in order. The adapter and the optimistic cache share it. */
export function apply(db: DB, mutations: Mutation[]): DB {
  let { items, prefs } = db;
  for (const m of mutations) {
    if (m.op === "prefs") {
      prefs = { ...prefs, ...m.values };
      continue;
    }
    const id = m.op === "put" ? m.entity.id : m.id;
    const found = items.find((d) => d.id === id);
    if (m.expectedAt !== undefined && found?.at !== m.expectedAt)
      throw fail("conflict", "El registro cambió. Revisa la versión actual.");
    if (m.op === "remove" && !found)
      throw fail("not_found", "El registro ya no existe.");
    items = items.filter((d) => d !== found);
    if (m.op === "put") items = [m.entity, ...items];
  }
  return { items, prefs };
}

/** Every stored record, page by page. */
export async function everything(repository: Repository) {
  const items: Entity[] = [];
  let cursor: string | undefined;
  do {
    const page = await repository.list({ cursor, limit: 500 });
    items.push(...page.items);
    cursor = page.nextCursor ?? undefined;
  } while (cursor);
  return items;
}

const fileDatabase = "galeeuz-originals";
function fileStore() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(fileDatabase, 1);
    request.onupgradeneeded = () => request.result.createObjectStore("files");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
async function files<T>(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest<T> | void,
) {
  const db = await fileStore();
  try {
    return await new Promise<T | undefined>((resolve, reject) => {
      const tx = db.transaction("files", mode);
      const request = run(tx.objectStore("files"));
      tx.oncomplete = () => resolve(request?.result);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

/**
 * Keeps the workspace as one JSON payload in localStorage and originals in
 * IndexedDB. A write is refused when another tab changed the payload after
 * this tab last read it, so a stale cache never overwrites newer data.
 */
export function localRepository(
  storage: () => Storage = () => localStorage,
  sample: () => DB = workspace,
  key = dataKey,
): Repository {
  // The payload this tab last read or wrote. `undefined` until a read succeeds.
  let raw: string | undefined;
  let db: DB | undefined;
  function read() {
    try {
      const saved = storage().getItem(key);
      if (db && saved === raw) return db;
      raw = db = undefined;
      const next: DB = saved !== null ? JSON.parse(saved) : sample();
      if (!Array.isArray(next.items) || !next.prefs) throw Error();
      // Old citations carried `verified`; it was a machine check, not a person.
      next.items = next.items.map((d) =>
        d.kind === "chat" && d.messages
          ? { ...d, messages: migrateChecks(d.messages) }
          : d.kind === "review"
            ? migrateReview(d)
            : d,
      );
      // Discard obsolete workstation configuration before the next save or export.
      for (const key of ["ollama", "mcpUrl", "provider"])
        delete next.prefs[key];
      raw = saved ?? JSON.stringify(next);
      if (saved === null) storage().setItem(key, raw);
      return (db = next);
    } catch {
      raw = db = undefined;
      throw fail(
        "unavailable",
        "No se pudo acceder a los datos locales. Revisa el almacenamiento del navegador.",
      );
    }
  }
  function stale() {
    try {
      return !db || storage().getItem(key) !== raw;
    } catch {
      return true;
    }
  }
  function write(change: (db: DB) => DB) {
    if (stale())
      throw fail("conflict", "Los datos locales cambiaron en otra pestaña.");
    const next = change(db!);
    const text = JSON.stringify(next);
    try {
      storage().setItem(key, text);
    } catch {
      throw fail("unavailable", "No hay espacio en el almacenamiento local.");
    }
    raw = text;
    db = next;
  }
  const find = (id: string) => {
    const entity = read().items.find((d) => d.id === id);
    if (!entity) throw fail("not_found", "El registro ya no existe.");
    return entity;
  };
  const puts = (mutations: Mutation[]) =>
    mutations.flatMap((m) => (m.op === "put" ? [m.entity] : []));
  return {
    async list({ kind, matter, parent, trash, cursor, limit = 100 } = {}) {
      const all = read().items.filter(
        (d) =>
          (!kind || d.kind === kind) &&
          (matter === undefined || d.matter === matter) &&
          (parent === undefined || d.parent === parent) &&
          (trash === undefined || !!d.trash === trash),
      );
      const start = Number(cursor) || 0;
      const end = start + Math.min(limit, 500);
      return {
        items: all.slice(start, end) as never,
        nextCursor: end < all.length ? String(end) : null,
      };
    },
    async get(id) {
      return find(id);
    },
    async create(entity) {
      if (read().items.some((d) => d.id === entity.id))
        throw fail("conflict", "Ya existe un registro con ese identificador.");
      write((db) => apply(db, [{ op: "put", entity }]));
      return entity;
    },
    async update(id, patch, expectedAt) {
      const entity = {
        ...find(id),
        ...patch,
        id,
        at: Date.now(),
      } as Entity;
      write((db) => apply(db, [{ op: "put", entity, expectedAt }]));
      return entity;
    },
    async remove(id, expectedAt) {
      read();
      write((db) => apply(db, [{ op: "remove", id, expectedAt }]));
    },
    async batch(mutations) {
      write((db) => apply(db, mutations));
      return puts(mutations);
    },
    async preferences() {
      return read().prefs;
    },
    async reset() {
      write(sample);
      indexedDB.deleteDatabase(fileDatabase);
    },
    files: {
      async put(id, file) {
        await files("readwrite", (store) => store.put(file, id));
      },
      async get(id) {
        const file = await files<File>("readonly", (store) => store.get(id));
        if (!file) throw fail("not_found", "No se encontró el original");
        return file;
      },
      async remove(ids) {
        if (ids.length)
          await files("readwrite", (store) =>
            ids.forEach((id) => store.delete(id)),
          );
      },
    },
    stale,
    watch(onChange) {
      const changed = (e: StorageEvent) => {
        if (e.key === key || e.key === null) onChange();
      };
      window.addEventListener("storage", changed);
      return () => window.removeEventListener("storage", changed);
    },
  };
}

/** The server renders no data, so it needs no workspace. */
function local() {
  if (typeof sessionStorage === "undefined") return localRepository();
  const { key, sample } = workspaceData();
  return localRepository(() => localStorage, sample, key);
}

/** The single place that selects the adapter. Unset means local storage. */
export const repository = apiBase ? httpRepository(apiBase) : local();
