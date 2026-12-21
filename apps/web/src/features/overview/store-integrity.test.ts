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
  return {
    share,
    store,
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
  expect(read().items[0].status).toBe("Revocado");
});

test("reintentar después de agotar la cuota respeta la revocación", async () => {
  const { store, share, failWrite, revoke, read } = await workspace();
  failWrite();
  store.update(share.id, { status: "Completado" });
  expect(read().items[0].status).toBe("Activo");
  revoke();
  store.retry();
  expect(read().items[0].status).toBe("Revocado");
});

test("sin cambios externos se puede reintentar tras liberar espacio", async () => {
  const { store, share, failWrite, read } = await workspace();
  failWrite();
  store.update(share.id, { status: "Completado" });
  expect(read().items[0].status).toBe("Activo");
  store.retry();
  expect(read().items[0].status).toBe("Completado");
});
