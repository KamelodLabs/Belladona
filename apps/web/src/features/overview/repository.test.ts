import { expect, test, vi } from "vitest";
import { dataKey, row, seed, type DB } from "./model";
import { isEntity } from "../../contracts";
import { httpRepository, localRepository } from "./repository";

function setup(initial?: DB | string) {
  let raw =
    initial === undefined
      ? null
      : typeof initial === "string"
        ? initial
        : JSON.stringify(initial);
  const setItem = vi.fn((key: string, value: string) => {
    if (key === dataKey) raw = value;
  });
  const storage = { getItem: () => raw, setItem } as unknown as Storage;
  return {
    repo: localRepository(() => storage, seed),
    setItem,
    read: () => JSON.parse(raw!) as DB,
    raw: () => raw,
    external(db: DB) {
      raw = JSON.stringify(db);
    },
  };
}
const code = (promise: Promise<unknown>) =>
  promise.then(
    () => "resolved",
    (error) => error.code,
  );

test("un almacenamiento vacío recibe los datos de ejemplo y se pagina con cursor", async () => {
  const { repo, read } = setup();
  const first = await repo.list({ kind: "case", limit: 2 });
  expect(first.items).toHaveLength(2);
  expect(first.nextCursor).toEqual(expect.any(String));
  const names = first.items.map((d) => d.name);
  for (let cursor = first.nextCursor; cursor;) {
    const page = await repo.list({ kind: "case", limit: 2, cursor });
    names.push(...page.items.map((d) => d.name));
    cursor = page.nextCursor;
  }
  expect(names).toEqual(
    read()
      .items.filter((d) => d.kind === "case")
      .map((d) => d.name),
  );
  expect(names).toHaveLength(5);
  expect((await repo.preferences()).name).toBe("Ana Torres");
});

test("los datos de ejemplo cumplen el contrato", () => {
  for (const item of seed().items) expect(isEntity(item), item.name).toBe(true);
});

test("una carga guardada antes del contrato se conserva tal cual", async () => {
  const legacy = {
    items: [
      { id: "d", kind: "doc", name: "Viejo", at: 5, refs: ["x"], deadline: "" },
      { id: "t", kind: "task", name: "Cita", at: 4, matter: "m", trash: true },
    ],
    prefs: { role: "Editor", ollama: "llama3", mcpUrl: "x", provider: "y" },
  };
  const { repo, read, raw } = setup(JSON.stringify(legacy));
  expect((await repo.list()).items).toEqual(legacy.items);
  expect(raw()).toBe(JSON.stringify(legacy));
  expect(await repo.preferences()).toEqual({ role: "Editor" });
  expect((await repo.list({ trash: false })).items).toHaveLength(1);
  expect((await repo.list({ matter: "m" })).items).toEqual([legacy.items[1]]);
  const note = row("event", "Nota");
  await repo.batch([{ op: "put", entity: note }]);
  expect(read()).toEqual({
    items: [note, ...legacy.items],
    prefs: { role: "Editor" },
  });
});

test("un lote se aplica completo o no se aplica, y lo guardado queda al frente", async () => {
  const a = row("doc", "A"),
    b = row("doc", "B");
  const { repo, read, raw } = setup({ items: [a, b], prefs: {} });
  await repo.list();
  const before = raw();
  const edited = { ...b, name: "B2", at: b.at + 1 };
  expect(
    await code(
      repo.batch([
        { op: "put", entity: edited, expectedAt: b.at },
        { op: "put", entity: { ...a, name: "A2" }, expectedAt: a.at - 1 },
      ]),
    ),
  ).toBe("conflict");
  expect(raw()).toBe(before);
  const event = row("event", "Cambio");
  expect(
    await repo.batch([
      { op: "put", entity: edited, expectedAt: b.at },
      { op: "put", entity: event },
      { op: "prefs", values: { theme: "dark" } },
    ]),
  ).toEqual([edited, event]);
  expect(read()).toEqual({
    items: [event, edited, a],
    prefs: { theme: "dark" },
  });
});

test("actualizar exige la versión vigente y devuelve la nueva", async () => {
  const task = row("task", "Cita", { status: "Pendiente" });
  const { repo } = setup({ items: [task], prefs: {} });
  expect(
    await code(repo.update(task.id, { status: "Hecha" }, task.at - 1)),
  ).toBe("conflict");
  const next = await repo.update(task.id, { status: "Hecha" }, task.at);
  expect(next).toMatchObject({ id: task.id, name: "Cita", status: "Hecha" });
  expect(next.at).toBeGreaterThanOrEqual(task.at);
  expect(await repo.get(task.id)).toEqual(next);
  expect(await code(repo.update("x", {}, 0))).toBe("not_found");
});

test("crear rechaza un id repetido, eliminar borra y leer avisa cuando falta", async () => {
  const doc = row("doc", "A");
  const { repo, read } = setup({ items: [], prefs: {} });
  expect(await repo.create(doc)).toEqual(doc);
  expect(await code(repo.create(doc))).toBe("conflict");
  expect(await code(repo.remove(doc.id, doc.at + 1))).toBe("conflict");
  await repo.remove(doc.id, doc.at);
  expect(read().items).toEqual([]);
  expect(await code(repo.get(doc.id))).toBe("not_found");
  expect(await code(repo.remove(doc.id))).toBe("not_found");
});

test("un cambio de otra pestaña bloquea la escritura hasta volver a leer", async () => {
  const doc = row("doc", "A");
  const { repo, read, external } = setup({ items: [doc], prefs: {} });
  await repo.list();
  expect(repo.stale()).toBe(false);
  const theirs = { ...doc, name: "Suyo", at: doc.at + 1 };
  external({ items: [theirs], prefs: {} });
  expect(repo.stale()).toBe(true);
  expect(
    await code(repo.batch([{ op: "put", entity: { ...doc, name: "Mío" } }])),
  ).toBe("conflict");
  expect(read().items).toEqual([theirs]);
  expect((await repo.list()).items).toEqual([theirs]);
  expect(repo.stale()).toBe(false);
});

test("sin espacio no se escribe nada y el mismo lote puede reintentarse", async () => {
  const doc = row("doc", "A");
  const { repo, read, setItem } = setup({ items: [], prefs: {} });
  await repo.list();
  setItem.mockImplementationOnce(() => {
    throw new DOMException("Cuota", "QuotaExceededError");
  });
  const batch = [{ op: "put" as const, entity: doc }];
  expect(await code(repo.batch(batch))).toBe("unavailable");
  expect(read().items).toEqual([]);
  await repo.batch(batch);
  expect(read().items).toEqual([doc]);
});

test("datos ilegibles se informan sin sobrescribirlos", async () => {
  const { repo, raw } = setup("{");
  expect(await code(repo.list())).toBe("unavailable");
  expect(await code(repo.batch([{ op: "put", entity: row("doc", "A") }]))).toBe(
    "conflict",
  );
  expect(raw()).toBe("{");
});

test("restablecer devuelve los datos de ejemplo salvo que otra pestaña haya escrito", async () => {
  vi.stubGlobal("indexedDB", { deleteDatabase: vi.fn() });
  const doc = row("doc", "A");
  const { repo, read, external } = setup({ items: [doc], prefs: {} });
  await repo.list();
  external({ items: [], prefs: {} });
  expect(await code(repo.reset())).toBe("conflict");
  await repo.list();
  await repo.reset();
  expect(read().items.some((d) => d.id === "exp0")).toBe(true);
  expect(indexedDB.deleteDatabase).toHaveBeenCalledWith("galeeuz-originals");
  vi.unstubAllGlobals();
});

test("sin servidor implementado el adaptador HTTP rechaza cada llamada", async () => {
  const repo = httpRepository("https://api.example.test");
  expect(await code(repo.list())).toBe("unavailable");
  expect(await code(repo.batch([]))).toBe("unavailable");
  expect(await code(repo.files.get("x"))).toBe("unavailable");
  expect(repo.stale()).toBe(false);
});
