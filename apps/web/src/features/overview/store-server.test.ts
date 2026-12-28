import { afterEach, expect, test, vi } from "vitest";
import { row } from "./model";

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
  vi.unstubAllEnvs();
  vi.resetModules();
});

/** No push in this test: a stream left open would outlive it. */
const silent = () => new Promise<Response>(() => {});

test("una segunda edición nombra la versión que puso el servidor", async () => {
  const doc = row("doc", "A", { at: 1 });
  const batches: { expectedAt?: number }[][] = [];
  let at = 1000;
  vi.stubEnv("NEXT_PUBLIC_GALEEUZ_API", "https://api.test");
  vi.stubGlobal("window", new EventTarget());
  vi.stubGlobal("localStorage", { getItem: () => null, setItem() {} });
  vi.stubGlobal("location", { pathname: "/library", search: "", hash: "" });
  vi.stubGlobal("fetch", async (url: string, init: RequestInit = {}) => {
    if (url.endsWith("/events")) return silent();
    if (url.includes("/preferences")) return Response.json({ role: "Editor" });
    if (url.includes("/auth/session"))
      return Response.json({ memberId: "m", email: "a@b.mx", name: "Ana" });
    if (!url.endsWith("/batch"))
      return Response.json({ items: [doc], nextCursor: null });
    const { mutations } = JSON.parse(String(init.body));
    batches.push(mutations);
    return Response.json(
      mutations.map((m: { entity: object }) => ({ ...m.entity, at: ++at })),
    );
  });
  const store = await import("./store");
  store.useStateDB();
  await vi.waitFor(() => expect(store.useStateDB()).toBeDefined());

  store.update(doc.id, { name: "B" });
  // Made before the answer to the first one arrives.
  store.update(doc.id, { name: "C" });
  await vi.waitFor(() => expect(store.find(doc.id)?.at).toBe(1002));
  store.update(doc.id, { name: "D" });
  await vi.waitFor(() => expect(batches.flat()).toHaveLength(3));

  const expected = batches.flat().map((m) => m.expectedAt);
  expect(expected[0]).toBe(1);
  // Either the server's stamp, or no check inside one atomic batch.
  expect([undefined, 1001]).toContain(expected[1]);
  expect(expected[2]).toBe(1002);
});

test("success is said after the server answers, and a failure in its words", async () => {
  const doc = row("doc", "A", { at: 1 });
  let answer!: (response: Response) => void;
  vi.stubEnv("NEXT_PUBLIC_GALEEUZ_API", "https://api.test");
  vi.stubGlobal("window", new EventTarget());
  vi.stubGlobal("localStorage", { getItem: () => null, setItem() {} });
  vi.stubGlobal("location", { pathname: "/library", search: "", hash: "" });
  vi.stubGlobal("fetch", async (url: string) => {
    if (url.endsWith("/events")) return silent();
    if (url.includes("/preferences")) return Response.json({ role: "Editor" });
    if (url.includes("/auth/session"))
      return Response.json({ memberId: "m", email: "a@b.mx", name: "Ana" });
    if (!url.endsWith("/batch"))
      return Response.json({ items: [doc], nextCursor: null });
    return new Promise<Response>((resolve) => (answer = resolve));
  });
  const store = await import("./store");
  store.useStateDB();
  await vi.waitFor(() => expect(store.useStateDB()).toBeDefined());

  store.update(doc.id, { name: "B" }, "Documento guardado");
  await vi.waitFor(() => expect(answer).toBeDefined());
  expect(store.useStateDB()!.notice).toBeUndefined();
  answer(
    Response.json(
      {
        code: "unavailable",
        message: "Estamos en mantenimiento",
        requestId: "r",
      },
      { status: 503 },
    ),
  );
  await vi.waitFor(() =>
    expect(store.useStateDB()!.error).toBe("Estamos en mantenimiento"),
  );
  expect(store.useStateDB()!.notice).toBeUndefined();
});

test("an announced change reads only those records again", async () => {
  let doc = row("doc", "A", { at: 1 });
  const gone = row("doc", "B", { at: 1 });
  const fresh = row("doc", "C", { at: 3 });
  let push!: (frame: string) => void;
  const asked: string[] = [];
  vi.stubEnv("NEXT_PUBLIC_GALEEUZ_API", "https://api.test");
  vi.stubGlobal("window", new EventTarget());
  vi.stubGlobal("localStorage", { getItem: () => null, setItem() {} });
  vi.stubGlobal("location", { pathname: "/library", search: "", hash: "" });
  vi.stubGlobal("fetch", async (url: string) => {
    const path = url.replace("https://api.test/v1/", "");
    asked.push(path);
    if (path === "preferences") return Response.json({ role: "Editor" });
    if (path === "auth/session")
      return Response.json({ memberId: "m", email: "a@b.mx", name: "Ana" });
    if (path === "events")
      return new Response(
        new ReadableStream({
          start(c) {
            push = (frame) => c.enqueue(new TextEncoder().encode(frame));
          },
        }),
      );
    if (path === "entities/" + doc.id) return Response.json(doc);
    if (path === "entities/" + fresh.id) return Response.json(fresh);
    if (path.startsWith("entities/"))
      return Response.json(
        { code: "not_found", message: "No está", requestId: "r" },
        { status: 404 },
      );
    return Response.json({ items: [doc, gone], nextCursor: null });
  });
  const store = await import("./store");
  store.useStateDB();
  await vi.waitFor(() => expect(store.useStateDB()).toBeDefined());
  await vi.waitFor(() => expect(push).toBeDefined());
  asked.length = 0;

  doc = { ...doc, name: "Cambiado", at: 2 };
  push(
    `event: changed\ndata: {"ids":["${doc.id}","${gone.id}","${fresh.id}"]}\n\n`,
  );
  await vi.waitFor(() => expect(store.find(doc.id)?.name).toBe("Cambiado"));
  expect(store.find(gone.id)).toBeUndefined();
  expect(store.find(fresh.id)?.name).toBe("C");
  expect(asked.every((p) => p.startsWith("entities/"))).toBe(true);
});
