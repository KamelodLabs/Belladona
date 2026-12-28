import { clearViews } from "./view";
import { apiBase } from "./config";
import { useSyncExternalStore } from "react";
import {
  RepositoryError,
  type Entity,
  type Mutation,
  type AgendaData,
} from "../../contracts";
import { getSchema } from "@tiptap/core";
import { extensions } from "./extensions";
import { outbox, queue as hold, reconcile, type Unsent } from "./outbox";
import { apply, everything, repository } from "./repository";
import { legacy, redirect } from "./routes";
import { active } from "../matters";
import {
  row,
  type DB,
  type Item,
  type ItemOf,
  type Kind,
  keepsDate,
  withoutStale,
  stale,
  seesInternal,
  mayWrite,
  visible,
} from "./model";
type DialogState = {
  action: string;
  id?: string;
  kind?: Kind;
  matter?: string;
  text?: string;
  parent?: string;
};
type State = {
  editorRevision?: number;
  running?: { name: string; controller: AbortController }[];
  question?: {
    title: string;
    value: string;
    confirmOnly: boolean;
    resolve: (v: string) => void;
  };
  db: DB;
  path: string;
  search: string;
  modal?: DialogState;
  notice?: string;
  error?: string;
  /** No connection: writes wait on this computer. */
  offline?: boolean;
  saving?: boolean;
  /** How many waiting changes were just sent. */
  synced?: number;
  /** The first load failed: there is no workspace to show, only a retry. */
  loadFailed?: boolean;
};
// The reactive snapshot is an optimistic cache. The repository is the source of truth.
let state: State | undefined;
// Writes the repository has not accepted yet, in order.
let pending: Unsent[] = [];
let queue = Promise.resolve(true);
const offline = () =>
  typeof navigator !== "undefined" && navigator.onLine === false;
let box: ReturnType<typeof outbox> | undefined;
function unsent() {
  if (!box) {
    let tab = crypto.randomUUID() as string;
    try {
      tab = sessionStorage.getItem("galeeuz-tab") ?? tab;
      sessionStorage.setItem("galeeuz-tab", tab);
    } catch {
      /* A tab without session storage simply takes a new name. */
    }
    box = outbox(tab, () => localStorage);
  }
  return box;
}
const listeners = new Set<() => void>();
const emit = (patch: Partial<State>) => {
  state = { ...state!, ...patch };
  listeners.forEach((l) => l());
};
const code = (error: unknown) =>
  error instanceof Error && "code" in error ? error.code : "internal";
/** Puts freshly read records on screen. */
function show(db: DB) {
  const previous = state;
  const [page, id] = location.pathname.split("/").slice(1);
  // A remote edit replaces the ProseMirror state, including its undo history.
  const refresh =
    previous &&
    page === "studio" &&
    id &&
    (previous.db.prefs.role !== db.prefs.role ||
      JSON.stringify(previous.db.items.find((d) => d.id === id)) !==
        JSON.stringify(db.items.find((d) => d.id === id)));
  if (refresh) {
    previous.question?.resolve("");
    emit({
      db,
      ...at(),
      error: "",
      loadFailed: false,
      editorRevision: (previous.editorRevision || 0) + 1,
      question: undefined,
      modal: undefined,
    });
    toast("Se actualizó el editor por cambios en otra pestaña.");
  } else emit({ db, ...at(), error: "", loadFailed: false });
}
/**
 * What the server announced, after the writes made before it: only those
 * records are read again. With no names, everything is.
 */
function refresh(ids?: string[]) {
  queue = queue.then(async () => {
    // Unsaved changes stay on screen until they are stored.
    if (!state || state.error || pending.length) return !state?.error;
    if (!ids?.length || state.loadFailed) await load();
    else
      try {
        const read = await Promise.all(
          ids.map(async (id) => {
            try {
              return await repository.get(id);
            } catch (error) {
              const gone = ["not_found", "forbidden"];
              if (gone.includes(code(error) as string)) return id;
              throw error;
            }
          }),
        );
        // A write made while reading is newer than what was read.
        if (pending.length) return true;
        let items = state.db.items;
        for (const found of read)
          if (typeof found === "string")
            items = items.filter((d) => d.id !== found);
          else if (items.some((d) => d.id === found.id))
            items = items.map((d) => (d.id === found.id ? found : d));
          else items = [found, ...items];
        show({ ...state.db, items });
      } catch {
        await load();
      }
    return !state?.error;
  });
}
async function load() {
  settle();
  try {
    // What waits on this computer is shown, whether or not it was sent.
    const waiting = unsent()
      .entries()
      .map((u) => u.mutation);
    let db: DB = {
      items: await everything(repository),
      prefs: await repository.preferences(),
    };
    for (const m of waiting)
      db = apply(db, [{ ...m, expectedAt: undefined } as Mutation]);
    show(db);
    emit({ offline: offline() });
    if (waiting.length && !offline()) queue = queue.then(sync);
  } catch (error) {
    emit({
      // A failed first load has no records: nothing sample stands in for them.
      db: state?.db || { items: [], prefs: {} },
      ...at(),
      // With data already on screen the unsaved changes stay; otherwise nothing to show.
      loadFailed: !state || state.loadFailed,
      // Without a session the sign-in pages show, not an error.
      error:
        code(error) === "unauthorized"
          ? ""
          : error instanceof RepositoryError
            ? error.message
            : "No se pudo cargar el espacio de trabajo.",
    });
  }
}
/** Reads everything again, such as once a session exists. */
export const reload = () => load();
let unwatch = () => {};
function subscribe(cb: () => void) {
  listeners.add(cb);
  if (listeners.size === 1) {
    if (!state) void load();
    window.addEventListener("popstate", back);
    window.addEventListener("offline", lost);
    window.addEventListener("online", found);
    window.addEventListener("beforeunload", warn);
    // Unsaved changes stay on screen until the user retries or reloads.
    unwatch = repository.watch((ids) => {
      if (ids || apiBase) refresh(ids);
      else if (!state?.error) void load();
    });
  }
  return () => {
    listeners.delete(cb);
    if (!listeners.size) {
      window.removeEventListener("popstate", back);
      window.removeEventListener("offline", lost);
      window.removeEventListener("online", found);
      window.removeEventListener("beforeunload", warn);
      unwatch();
    }
  };
}
const lost = () => state && emit({ offline: true, synced: undefined });
function found() {
  if (!state) return;
  emit({ offline: false });
  queue = queue.then(sync);
}
/** A change held only in this tab's memory would be lost with it. */
function warn(e: BeforeUnloadEvent) {
  if (pending.length) e.preventDefault();
}
/** Sends what waited on this computer, once, over what is stored now. */
async function sync() {
  if (offline() || !unsent().entries().length) return true;
  const count = unsent().count();
  try {
    await repository.batch(
      reconcile(
        unsent().entries(),
        await everything(repository),
        getSchema(extensions),
      ),
    );
  } catch (error) {
    emit({
      error: unsaved(
        error,
        "Cambios en este equipo. Vuelve a guardar antes de cerrar.",
      ),
    });
    return false;
  }
  unsent().clear();
  await load();
  emit({ synced: count, error: "" });
  setTimeout(() => emit({ synced: undefined }), 10000);
  return true;
}
/** Where a record is looked at: its own page, or a panel inside the library. */
export function inspect(kind: string, id?: string, ids: string[] = []) {
  if (kind === "doc") go("/library?doc=" + id);
  else if (kind === "case") go("/cases/" + id);
  else if (kind === "client") go("/cases?view=clients&client=" + id);
  else if (kind === "chat") go("/assistant/" + id);
  else if (kind === "history") go("/assistant/all");
  else if (kind === "compare") {
    const [left, right = left, version] = ids;
    go(["/compare", left, right, version].filter(Boolean).join("/"));
  } else {
    const d = state!.db.items.find((i) => i.id === id);
    askAbout(d?.kind === "case" ? d.id : d?.matter, ids);
  }
}
/** A new conversation whose sources are these documents. */
export function askAbout(matter: string | undefined, ids: string[] = []) {
  const id = crypto.randomUUID();
  sessionStorage.setItem(
    "scope:new-" + id,
    JSON.stringify({ matter: matter ?? "", ids }),
  );
  go("/assistant/new/" + id);
}
const at = () => ({ path: location.pathname, search: location.search });
/** An old address becomes the new one before any screen reads it. */
function settle() {
  const url = location.pathname + location.search + location.hash;
  const next = redirect(url);
  if (next !== url) history.replaceState(history.state, "", next);
}
function back() {
  settle();
  if (/^\/(login|p)(\/|$)/.test(location.pathname)) clearViews();
  emit({ ...at(), modal: undefined });
}
export const useStateDB = () =>
  useSyncExternalStore(
    subscribe,
    () => state,
    () => undefined,
  );
export function useApp() {
  const { db, path, search, modal, editorRevision } = useStateDB()!;
  // Outsiders get one reduced list, whatever screen asks for it. The server
  // must enforce the same allowlist: this view is not the control.
  const inside = seesInternal(db.prefs);
  const items = inside ? db.items : visible(db.prefs, active(db.items));
  // The screens still read the names they were written with.
  const screen = legacy(path + search);
  const [page = "assistant", id, tab, sub] = screen.split("/").filter(Boolean);
  const get = (key?: string) => items.find((d) => d.id === key);
  const list = <K extends Kind>(k: K): ItemOf<K>[] =>
    active(items).filter(
      (d): d is Item & ItemOf<K> => d.kind === k && !d.trash,
    );
  return {
    db: items === db.items ? db : { ...db, items },
    editorRevision,
    path,
    query: new URLSearchParams(search),
    modal,
    page,
    id,
    tab,
    sub,
    get,
    list,
    p: db.prefs,
    current: get(id),
  };
}
export function go(path: string) {
  const next = redirect(path);
  if (next !== location.pathname + location.search)
    history.pushState(null, "", next);
  back();
  document.querySelector("main")?.scrollTo(0, 0);
}
/** Changes the address of the page on screen, such as its filters. */
export function amend(path: string) {
  history.replaceState(history.state, "", path);
  emit(at());
}
export const open = (action: string, opts: Omit<DialogState, "action"> = {}) =>
  emit({ modal: { action, ...opts } });
export const close = () => emit({ modal: undefined });
export function toast(notice: string) {
  // The toast itself decides how long it stays.
  emit({ notice });
}
const deciding = new Map<string, Promise<unknown>>();
/**
 * An action the server decides. It runs after the writes made before it, the
 * workspace is read again, and repeating it while it is in flight sends nothing.
 */
export function decide<T>(id: string, run: () => Promise<T>): Promise<T> {
  const held = deciding.get(id);
  if (held) return held as Promise<T>;
  const result = queue.then(async () => {
    try {
      return await run();
    } finally {
      deciding.delete(id);
      // Unsaved changes stay on screen until they are stored.
      if (!pending.length) await load();
    }
  });
  queue = result.then(
    () => true,
    () => false,
  );
  deciding.set(id, result);
  return result;
}
/** Once the writes made so far are stored, reads the workspace again. */
export const refreshed = () => decide("refresh", async () => {});
// Sends every pending write as one atomic batch.
async function flush() {
  if (unsent().entries().length) await sync();
  // Nothing pending and an error on screen means the load itself failed.
  if (!pending.length) {
    if (state?.error) await load();
    return !state?.error;
  }
  const sent = pending;
  pending = [];
  try {
    const batch = chained(sent.map((u) => u.mutation));
    adopt(batch, await repository.batch(batch));
    emit({ error: "", saving: false });
    return true;
  } catch (error) {
    if (code(error) === "unavailable") {
      // The same batch can succeed later, so the changes stay on screen.
      pending = [...sent, ...pending];
      emit({
        saving: false,
        error: unsaved(
          error,
          "Cambios en memoria. Libera espacio y vuelve a guardar antes de cerrar.",
        ),
      });
      return false;
    }
    // The repository refused the write for good: roll back to what it holds.
    // ponytail: later optimistic writes are dropped with it; rebase them on
    // the reloaded data once HttpRepository makes long in-flight writes real.
    pending = [];
    emit({ saving: false });
    // Text somebody else also changed is merged, never thrown away.
    if (code(error) === "conflict" && sent.some(writesText)) {
      unsent().add(
        sent.map((u) => u.mutation),
        sent.flatMap((u) => u.base ?? []),
      );
      return sync();
    }
    await load();
    const changed =
      "No se guardó el cambio porque los datos cambiaron en otra pestaña. Revisa la versión actual.";
    toast(code(error) === "conflict" ? changed : unsaved(error, changed));
    return false;
  }
}
/** With a backend its own message is shown, not this computer's storage. */
const unsaved = (error: unknown, local: string) =>
  apiBase && error instanceof RepositoryError ? error.message : local;
/** A batch is atomic: only its first write of a record can name a version. */
function chained(batch: Mutation[]) {
  const seen = new Set<string>();
  return batch.map((m) => {
    if (m.op === "prefs") return m;
    const id = m.op === "put" ? m.entity.id : m.id;
    if (seen.has(id)) return { ...m, expectedAt: undefined };
    seen.add(id);
    return m;
  });
}
/**
 * The server stamps `at`, and it is the version the next write names: the
 * cache and the writes still waiting trade this tab's clock for it.
 */
function adopt(sent: Mutation[], saved: Entity[]) {
  const puts = sent.flatMap((m) => (m.op === "put" ? [m.entity] : []));
  const stamps = new Map(
    puts.map((e, i) => [e.id, { mine: e.at, theirs: saved[i]?.at ?? e.at }]),
  );
  for (const [id, { mine, theirs }] of stamps) {
    if (mine === theirs) continue;
    pending = pending.map((u) => {
      const m = u.mutation;
      const same =
        m.op !== "prefs" && (m.op === "put" ? m.entity.id : m.id) === id;
      return same && m.expectedAt === mine
        ? { ...u, mutation: { ...m, expectedAt: theirs } }
        : u;
    });
    emit({
      db: {
        ...state!.db,
        items: state!.db.items.map((d) =>
          d.id === id && d.at === mine ? { ...d, at: theirs } : d,
        ),
      },
    });
  }
}
const writesText = ({ base, mutation }: Unsent) =>
  mutation.op === "put" &&
  mutation.entity.kind === "doc" &&
  base?.kind === "doc" &&
  JSON.stringify(mutation.entity.json) !== JSON.stringify(base.json);
// Applies the change to the cache at once and persists it in the background.
function commit(mutations: Mutation[]) {
  const before = state!.db.items;
  const db = apply(state!.db, mutations);
  if (offline()) {
    try {
      unsent().add(mutations, before);
      emit({ db, offline: true });
      return Promise.resolve(true);
    } catch {
      // No room on this computer: the change stays in memory and says so.
      pending = hold(pending, mutations, before);
      emit({
        db,
        error:
          "Cambios en memoria. Libera espacio y vuelve a guardar antes de cerrar.",
      });
      return Promise.resolve(false);
    }
  }
  emit({ db, saving: true });
  // Not coalesced: each write names the one before it.
  pending.push(
    ...mutations.map((mutation) => ({
      mutation,
      base:
        mutation.op === "put"
          ? before.find((d) => d.id === mutation.entity.id)
          : undefined,
    })),
  );
  return (queue = queue.then(flush));
}
export const retry = () => (queue = queue.then(flush));
/** Personal records and the agenda follow the same gate as the other writes. */
function refused() {
  const { prefs } = state!.db;
  if (mayWrite(prefs)) return false;
  toast("Tu perfil es de solo lectura");
  return true;
}
/**
 * Changes the agenda record. The server creates it: one this person was not
 * given is never written over.
 */
export function keep(change: (data: AgendaData) => AgendaData) {
  const record = state!.db.items.find((d) => d.id === "agenda");
  if (refused() || record?.kind !== "agenda") return false;
  void commit([
    {
      op: "put",
      entity: { ...record, data: change(record.data ?? {}), at: Date.now() },
      expectedAt: record.at,
    },
  ]);
  return true;
}
/** Removes records for good, such as a note the agent is told to forget. */
export function drop(ids: string[]) {
  if (refused()) return false;
  const found = state!.db.items.filter((d) => ids.includes(d.id));
  if (found.length)
    void commit(
      found.map((d) => ({ op: "remove", id: d.id, expectedAt: d.at })),
    );
  return true;
}
/** Who is signed in. The server derives these from the session. */
const identity = ["name", "email", "role", "external", "guest"];
export function prefs(values: Record<string, string>) {
  if (!seesInternal(state!.db.prefs) && identity.some((k) => k in values)) {
    toast("Tu perfil es de solo lectura");
    return;
  }
  void commit([{ op: "prefs", values }]);
}
export function save(item: Item, event = "", silent = false) {
  return saveTogether([{ item, event }], silent);
}
type Change = { item: Item; event: string; keepDate?: boolean };
function mutations(changes: Change[], timestamp: number): Mutation[] {
  const { db, path } = state!;
  const seen = new Map<string, number>();
  return changes.flatMap(({ item, event, keepDate }) => {
    // Each put names the version it replaces, so a stale cache is refused.
    const expectedAt =
      seen.get(item.id) ?? db.items.find((d) => d.id === item.id)?.at;
    // Metadata such as a tag is not a new version: the date stays.
    const date = keepDate ? item.at : timestamp;
    seen.set(item.id, date);
    const put: Mutation = {
      op: "put",
      entity: {
        ...stale(
          db.items.find((d) => d.id === item.id),
          item,
        ),
        at: date,
      },
      expectedAt,
    };
    return event
      ? [
          put,
          {
            op: "put",
            entity: row("event", event + " · " + item.name, {
              matter: item.kind === "case" ? item.id : item.matter,
              parent: item.id,
              owner: path.startsWith("/p/") ? "Cliente" : db.prefs.name,
            }),
          },
        ]
      : [put];
  });
}
/**
 * Saves optimistically: the cache changes now and the timestamp is returned.
 * If the repository later refuses, the cache rolls back and a toast explains it.
 */
export function saveTogether(changes: Change[], silent = false) {
  const timestamp = Date.now();
  const { db } = state!;
  // An outsider holds a reduced copy: writing it back would destroy history.
  // The portal has its own port. The server enforces the role on every write.
  if (!mayWrite(db.prefs)) {
    toast("Tu perfil es de solo lectura");
    return;
  }
  const saved = commit(mutations(changes, timestamp));
  const notice = changes.at(-1)?.event;
  // With a backend nothing is said to be done until the server answers.
  if (notice && !silent)
    if (apiBase) void saved.then((ok) => ok && toast(notice));
    else toast(notice);
  return timestamp;
}
/**
 * A question and its answer. Asking is reading, so a `Lector` keeps the
 * conversation too; outsiders do not. `event` enters the activity log only for
 * who may write.
 */
export function saveConversation(chat: ItemOf<"chat">, event = "") {
  if (!seesInternal(state!.db.prefs)) {
    toast("Tu perfil es de solo lectura");
    return;
  }
  const timestamp = Date.now();
  if (!mayWrite(state!.db.prefs)) event = "";
  void commit(mutations([{ item: chat, event }], timestamp));
  return timestamp;
}
export function isCurrent(item: Item) {
  return (
    !state?.error && !repository.stale() && !!state?.db.items.includes(item)
  );
}
/** The record as it is now, for work that outlives the screen that began it. */
export const find = (id: string) => state?.db.items.find((d) => d.id === id);
export function canRestore(doc: Item) {
  return doc.tag !== "Seguimiento" && canWriteDocument(doc);
}
export function canWriteDocument(doc: Item) {
  // A storage event may still be queued when a confirmation is accepted.
  if (state?.error || repository.stale()) return false;
  return (
    state?.path === "/studio/" + doc.id &&
    state.db.prefs.role !== "Lector" &&
    state.db.items.find((d) => d.id === doc.id) === doc &&
    !doc.trash
  );
}
export function update(
  id: string,
  fields: Partial<Item>,
  event = "",
  silent = false,
  keepDate = false,
) {
  const d = state!.db.items.find((i) => i.id === id);
  // The one generic patch: callers pass fields of the kind they are editing.
  if (d)
    saveTogether(
      [
        {
          item: { ...d, ...withoutStale(d, fields) } as Item,
          event,
          keepDate: keepDate || keepsDate(fields),
        },
      ],
      silent,
    );
}
export const routes: Partial<Record<Kind, string>> = {
  case: "cases",
  doc: "studio",
  chat: "assistant",
  client: "clients",
  review: "reviews",
  task: "calendar",
  share: "shared",
  guide: "guides",
  tool: "tools",
  flow: "flows",
  template: "templates",
  form: "forms",
  folder: "library",
};
export function visit(d: Item) {
  if (d.kind === "task") go("/calendar?deadline=" + encodeURIComponent(d.id));
  else if (d.kind === "share") go("/cases/" + d.matter + "/shared");
  else if (routes[d.kind]) go("/" + routes[d.kind] + "/" + d.id);
}
export function copy(text: string) {
  navigator.clipboard
    .writeText(text)
    .then(() => toast("Copiado al portapapeles"))
    .catch(() => window.prompt("Copia el texto", text));
}
export function download(name: string, body: string | Blob) {
  const url = URL.createObjectURL(
    typeof body === "string"
      ? new Blob([body], { type: "text/plain;charset=utf-8" })
      : body,
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

export function askText(title: string, value = "", confirmOnly = false) {
  return new Promise<string>((resolve) =>
    emit({ question: { title, value, confirmOnly, resolve } }),
  );
}
export function finishQuestion(value = "") {
  const q = state?.question;
  emit({ question: undefined });
  q?.resolve(value);
}

/** Runs a scheduled change against a cache known to be current. */
export function runBatch(plan: (db: DB) => Mutation[]) {
  if (!state || state.error || pending.length || repository.stale()) return;
  if (!mayWrite(state.db.prefs)) return;
  const batch = plan(state.db);
  if (batch.length)
    return commit(batch).then((ok) => ok && toast("Programación ejecutada"));
}

export function trackGoal(name: string, controller: AbortController) {
  emit({ running: [...(state?.running || []), { name, controller }] });
  return () =>
    emit({
      running: state?.running?.filter((r) => r.controller !== controller),
    });
}

export function currentWorkspace() {
  return state!.db;
}
