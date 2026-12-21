import { clearViews } from "./view";
import { useSyncExternalStore } from "react";
import {
  dataKey,
  seed,
  row,
  linkStatus,
  type DB,
  type Item,
  type Kind,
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
  modal?: DialogState;
  panel?: { kind: string; id?: string; ids?: string[] };
  notice?: string;
  error?: string;
};
let state: State | undefined;
let persisted: string | null | undefined;
function unchanged() {
  return persisted !== undefined && localStorage.getItem(dataKey) === persisted;
}
const listeners = new Set<() => void>();
const emit = (patch: Partial<State>) => {
  state = { ...state!, ...patch };
  listeners.forEach((l) => l());
};
function load() {
  try {
    const saved = localStorage.getItem(dataKey);
    persisted = undefined;
    const db: DB = saved !== null ? JSON.parse(saved) : seed();
    if (!Array.isArray(db.items) || !db.prefs) throw Error();
    persisted = saved;
    if (saved === null) {
      const initial = JSON.stringify(db);
      localStorage.setItem(dataKey, initial);
      persisted = initial;
    }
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
        path: location.pathname,
        error: "",
        editorRevision: (previous.editorRevision || 0) + 1,
        question: undefined,
        modal: undefined,
      });
      toast("Se actualizó el editor por cambios en otra pestaña.");
    } else emit({ db, path: location.pathname, error: "" });
  } catch {
    emit({
      db: state?.db || seed(),
      path: location.pathname,
      error:
        "No se pudo acceder a los datos locales. Revisa el almacenamiento del navegador.",
    });
  }
}
function subscribe(cb: () => void) {
  listeners.add(cb);
  if (!state) load();
  if (listeners.size === 1) {
    window.addEventListener("popstate", back);
    window.addEventListener("storage", sync);
  }
  return () => {
    listeners.delete(cb);
    if (!listeners.size) {
      window.removeEventListener("popstate", back);
      window.removeEventListener("storage", sync);
    }
  };
}
export function inspect(kind: string, id?: string, ids?: string[]) {
  emit({ panel: { kind, id, ids }, modal: undefined });
}
export function dismiss() {
  emit({ panel: undefined });
}
function back() {
  if (/^\/(login|p)(\/|$)/.test(location.pathname)) clearViews();
  emit({ path: location.pathname, modal: undefined, panel: undefined });
}
function sync(e: StorageEvent) {
  if ((e.key === dataKey || e.key === null) && !state?.error) load();
}
export const useStateDB = () =>
  useSyncExternalStore(
    subscribe,
    () => state,
    () => undefined,
  );
export function useApp() {
  const { db, path, modal, editorRevision } = useStateDB()!;
  const [page = "assistant", id, tab, sub] = path.split("/").filter(Boolean);
  const get = (key?: string) => db.items.find((d) => d.id === key);
  const list = (k: Kind) => db.items.filter((d) => d.kind === k && !d.trash);
  return {
    db,
    editorRevision,
    path,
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
  if (path !== location.pathname) history.pushState(null, "", path);
  back();
  document.querySelector("main")?.scrollTo(0, 0);
}
export const open = (action: string, opts: Omit<DialogState, "action"> = {}) =>
  emit({ modal: { action, ...opts } });
export const close = () => emit({ modal: undefined });
let timer: ReturnType<typeof setTimeout>;
export function toast(notice: string) {
  emit({ notice });
  clearTimeout(timer);
  timer = setTimeout(() => emit({ notice: "" }), 3400);
}
function commit(db: DB, mode: "draft" | "delivery" | "reset" = "draft") {
  try {
    if (!unchanged()) {
      if (mode === "reset") {
        toast(
          "No se restableció la demo. Revisa el almacenamiento y vuelve a intentarlo.",
        );
        return false;
      }
      if (mode === "delivery") {
        load();
        toast("La solicitud cambió. Revisa el enlace antes de enviar.");
        return false;
      }
      emit({
        db,
        error:
          "Los datos locales cambiaron o no se pudieron leer. Copia tus cambios antes de recargar. No se sobrescribió el almacenamiento.",
      });
      return false;
    }
    const next = JSON.stringify(db);
    localStorage.setItem(dataKey, next);
    persisted = next;
    emit({ db, error: "" });
    return true;
  } catch {
    if (mode === "reset") {
      toast(
        "No se restableció la demo. Revisa el almacenamiento y vuelve a intentarlo.",
      );
      return false;
    }
    if (mode === "delivery") {
      toast("No se envió la entrega. Libera espacio y vuelve a intentarlo.");
      return false;
    }
    emit({
      db,
      error:
        "Cambios en memoria. Libera espacio y vuelve a guardar antes de cerrar.",
    });
    return false;
  }
}
export const retry = () => commit(state!.db);
export const reset = () => {
  if (state?.db.prefs.role === "Lector") return false;
  if (!commit(seed(), "reset")) return false;
  clearViews();
  state?.running?.forEach((r) => r.controller.abort());
  emit({ running: [] });
  go("/");
  return true;
};
export function prefs(values: Record<string, string>) {
  commit({ ...state!.db, prefs: { ...state!.db.prefs, ...values } });
}
export function acceptsDelivery(share: Item) {
  try {
    if (state?.error || !unchanged()) return false;
  } catch {
    return false;
  }
  const latest = state?.db.items.find((d) => d.id === share.id);
  return (
    latest?.kind === "share" &&
    !latest.trash &&
    latest.at === share.at &&
    latest.matter === share.matter &&
    ["Activo", "Completado"].includes(linkStatus(latest))
  );
}
export function save(item: Item, event = "", silent = false) {
  return saveTogether([{ item, event }], silent);
}
export function saveTogether(
  changes: { item: Item; event: string }[],
  silent = false,
  delivery = false,
) {
  const timestamp = Date.now();
  const { db } = state!;
  if (db.prefs.role === "Lector" && !state!.path.startsWith("/p/")) {
    toast("Tu perfil es de solo lectura");
    return;
  }
  const items = db.items.filter(
    (d) => !changes.some(({ item }) => d.id === item.id),
  );
  for (const { item, event } of changes) {
    items.unshift({ ...item, at: timestamp });
    if (event)
      items.unshift(
        row("event", event + " · " + item.name, {
          matter: item.kind === "case" ? item.id : item.matter,
          parent: item.id,
          owner: state!.path.startsWith("/p/") ? "Cliente" : db.prefs.name,
        }),
      );
  }
  const notice = changes.at(-1)?.event;
  const ok = commit({ ...db, items }, delivery ? "delivery" : "draft");
  if (ok && notice && !silent) toast(notice);
  return ok ? timestamp : undefined;
}
export function isCurrent(item: Item) {
  try {
    return !state?.error && unchanged() && !!state?.db.items.includes(item);
  } catch {
    return false;
  }
}
export function canRestore(doc: Item) {
  return doc.tag !== "Seguimiento" && canWriteDocument(doc);
}
export function canWriteDocument(doc: Item) {
  // A storage event may still be queued when a confirmation is accepted.
  try {
    if (state?.error || !unchanged()) return false;
  } catch {
    return false;
  }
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
) {
  const d = state!.db.items.find((i) => i.id === id);
  if (d) save({ ...d, ...fields }, event, silent);
}
export function setRecordStars(records: Item[], star: boolean) {
  const { db } = state!;
  if (db.prefs.role === "Lector") return [];
  const selected = new Set(records);
  const changed: Item[] = [];
  const items = db.items.map((item) => {
    if (
      !selected.has(item) ||
      item.trash ||
      !!item.star === star ||
      !["client", "case"].includes(item.kind)
    )
      return item;
    const updated = { ...item, star };
    changed.push(updated);
    return updated;
  });
  if (changed.length) commit({ ...db, items });
  return changed;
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
  if (d.kind === "task") open("edit", { id: d.id });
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

export function runBatch(apply: (db: DB) => boolean) {
  if (state?.error) return;
  const raw = persisted;
  if (!raw || !unchanged()) return;
  const db: DB = JSON.parse(raw);
  if (db.prefs.role !== "Lector" && apply(db) && commit(db))
    toast("Programación ejecutada");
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
