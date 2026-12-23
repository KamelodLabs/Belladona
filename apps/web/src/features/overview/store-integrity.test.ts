import { afterEach, expect, test, vi } from "vitest";
import { dataKey, row, type DB } from "./model";

vi.mock("react", () => ({
  useSyncExternalStore(
    subscribe: (cb: () => void) => void,
    read: () => unknown,
  ) {
    subscribe(() => {});
    return read();
  },
}));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  vi.resetModules();
});

// Persistence is asynchronous now: let the repository call finish.
const settle = () => vi.advanceTimersByTimeAsync(0);

async function workspace() {
  const share = row("share", "Solicitud", { matter: "a", status: "Activo" });
  const initial: DB = { items: [share], prefs: { role: "Editor" } };
  let raw = JSON.stringify(initial);
  const setItem = vi.fn((key: string, value: string) => {
    if (key === dataKey) raw = value;
  });
  vi.useFakeTimers();
  vi.stubGlobal("window", new EventTarget());
  vi.stubGlobal("location", { pathname: "/p/" + share.id });
  vi.stubGlobal("localStorage", {
    setItem,
    getItem: (key: string) => (key === dataKey ? raw : null),
  });
  const store = await import("./store");
  const { useStateDB: subscribeToMockStore } = store;
  subscribeToMockStore();
  // The cache is hydrated through the asynchronous repository.
  expect(subscribeToMockStore()).toBeUndefined();
  await settle();
  return {
    share,
    store,
    state: () => subscribeToMockStore()!,
    revoke() {
      // Simulate a different tab writing before the storage event arrives.
      setItem(
        dataKey,
        JSON.stringify({
          ...initial,
          items: [{ ...share, status: "Revocado", at: share.at + 1 }],
        }),
      );
    },
    failWrite() {
      setItem.mockImplementationOnce(() => {
        throw new DOMException("Cuota", "QuotaExceededError");
      });
    },
    read: () => JSON.parse(raw) as DB,
  };
}

test("una revocación interrumpe la carga antes del evento storage", async () => {
  const { store, share, revoke } = await workspace();
  expect(store.acceptsDelivery(share)).toBe(true);
  revoke();
  expect(store.acceptsDelivery(share)).toBe(false);
});

test("una entrega obsoleta no reactiva la solicitud", async () => {
  const { store, share, revoke, read } = await workspace();
  revoke();
  store.update(share.id, { status: "Completado" });
  await settle();
  expect(read().items[0].status).toBe("Revocado");
});

test("un conflicto al guardar deshace el cambio en memoria y avisa", async () => {
  const { store, share, revoke, state } = await workspace();
  revoke();
  store.update(share.id, { status: "Completado" });
  expect(state().db.items[0].status).toBe("Completado");
  await settle();
  expect(state().db.items).toHaveLength(1);
  expect(state().db.items[0].status).toBe("Revocado");
  expect(state().error).toBeFalsy();
  expect(state().notice).toMatch(/No se guardó/);
});

test("sin espacio el cambio queda en memoria y se ofrece reintentar", async () => {
  const { store, share, failWrite, state } = await workspace();
  failWrite();
  store.update(share.id, { status: "Completado" }, "Entrega recibida");
  await settle();
  expect(state().db.items.map((d) => d.kind)).toEqual(["event", "share"]);
  expect(state().db.items[1].status).toBe("Completado");
  expect(state().error).toMatch(/Cambios en memoria/);
  expect(await store.retry()).toBe(true);
  expect(state().error).toBe("");
});

test("una entrega que no se guarda no cambia la memoria", async () => {
  const { store, share, failWrite, state, read } = await workspace();
  failWrite();
  const changes = [
    { item: { ...share, status: "Completado" }, event: "Entrega recibida" },
  ];
  expect(await store.deliver(changes)).toBe(false);
  expect(state().db.items).toEqual([share]);
  expect(state().error).toBeFalsy();
  expect(state().notice).toMatch(/No se envió/);
  expect(await store.deliver(changes)).toBe(true);
  expect(read().items.map((d) => d.status)).toEqual([undefined, "Completado"]);
  expect(state().db).toEqual(read());
});

test("un lote programado guarda registros y preferencias juntos", async () => {
  const { store, read, state } = await workspace();
  const task = row("task", "Recordatorio");
  store.runBatch(() => [
    { op: "put", entity: task },
    { op: "prefs", values: { agentJobs: "[]" } },
  ]);
  await settle();
  expect(read().items[0]).toEqual(task);
  expect(read().prefs).toEqual({ role: "Editor", agentJobs: "[]" });
  expect(state().notice).toBe("Programación ejecutada");
  store.runBatch(() => []);
  await settle();
  expect(read().items).toHaveLength(2);
});

test("reintentar después de agotar la cuota respeta la revocación", async () => {
  const { store, share, failWrite, revoke, read } = await workspace();
  failWrite();
  store.update(share.id, { status: "Completado" });
  await settle();
  expect(read().items[0].status).toBe("Activo");
  revoke();
  expect(await store.retry()).toBe(false);
  expect(read().items[0].status).toBe("Revocado");
});

test("sin cambios externos se puede reintentar tras liberar espacio", async () => {
  const { store, share, failWrite, read } = await workspace();
  failWrite();
  store.update(share.id, { status: "Completado" });
  await settle();
  expect(read().items[0].status).toBe("Activo");
  expect(await store.retry()).toBe(true);
  expect(read().items[0].status).toBe("Completado");
});

test("un fallo al cargar se distingue de un fallo al guardar y se reintenta", async () => {
  let broken = true;
  const share = row("share", "Solicitud", { matter: "a", status: "Activo" });
  const saved = JSON.stringify({ items: [share], prefs: { role: "Editor" } });
  vi.useFakeTimers();
  vi.stubGlobal("window", new EventTarget());
  vi.stubGlobal("location", { pathname: "/cases" });
  vi.stubGlobal("localStorage", {
    setItem: vi.fn(),
    getItem: (key: string) => {
      if (broken) throw new Error("Sin acceso");
      return key === dataKey ? saved : null;
    },
  });
  const { useStateDB, retry } = await import("./store");
  useStateDB();
  await settle();
  expect(useStateDB()).toMatchObject({ loadFailed: true });
  broken = false;
  await retry();
  await settle();
  const state = useStateDB()!;
  expect(state.loadFailed).toBeFalsy();
  expect(state.error).toBe("");
  expect(state.db.items.map((d) => d.id)).toEqual([share.id]);
});

test("tagging keeps the date the document was modified", async () => {
  const { share, store, state } = await workspace();
  vi.setSystemTime(share.at + 60_000);
  store.update(share.id, { tags: ["Audiencia"] }, "", true, true);
  await settle();
  const saved = state().db.items.find((d) => d.id === share.id)!;
  expect(saved).toMatchObject({ tags: ["Audiencia"], at: share.at });
});

test("an outsider cannot change who they are", async () => {
  const { store, state } = await workspace();
  store.prefs({ external: "Sí", name: "Eva" });
  await settle();
  for (const values of [
    { name: "Ana Torres" },
    { email: "ana@example.test" },
    { role: "Propietario" },
    { external: "" },
    { guest: "a" },
    { theme: "dark", name: "Ana Torres" },
  ] as Record<string, string>[])
    store.prefs(values);
  await settle();
  expect(state().db.prefs).toMatchObject({ external: "Sí", name: "Eva" });
  expect(state().db.prefs.role).toBe("Editor");
  expect(state().db.prefs.guest).toBeFalsy();
  store.prefs({ theme: "dark" });
  await settle();
  expect(state().db.prefs.theme).toBe("dark");
});
