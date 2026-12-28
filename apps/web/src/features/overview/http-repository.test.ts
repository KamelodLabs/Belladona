import { expect, test, vi } from "vitest";
import { RepositoryError } from "../../contracts";
import { httpRepository } from "./http-repository";
import { row } from "./model";

type Call = { url: string; init: RequestInit };
function server(...answers: (Response | Error)[]) {
  const calls: Call[] = [];
  const fake = (async (input: RequestInfo | URL, init: RequestInit = {}) => {
    calls.push({ url: String(input), init });
    const answer = answers.shift() ?? new Response(null, { status: 204 });
    if (answer instanceof Error) throw answer;
    return answer;
  }) as typeof fetch;
  return { calls, repo: httpRepository("https://api.test/", fake) };
}
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
const failure = async (promise: Promise<unknown>) =>
  promise.then(
    () => undefined,
    (e: RepositoryError) => e,
  );

test("listar envía los filtros del contrato y las cookies de sesión", async () => {
  const doc = row("doc", "A");
  const { calls, repo } = server(json({ items: [doc], nextCursor: "9" }));
  const page = await repo.list({ kind: "doc", trash: false, limit: 50 });
  expect(page).toEqual({ items: [doc], nextCursor: "9" });
  expect(calls[0].url).toBe(
    "https://api.test/v1/entities?kind=doc&trash=false&limit=50",
  );
  expect(calls[0].init.credentials).toBe("include");
});

test("actualizar y borrar llevan la versión en If-Match", async () => {
  const doc = row("doc", "A");
  const { calls, repo } = server(
    json(doc),
    new Response(null, { status: 204 }),
  );
  await repo.update(doc.id, { name: "B" }, 7);
  await repo.remove(doc.id, 8);
  expect(calls[0].init.method).toBe("PATCH");
  expect(calls[0].init.headers).toMatchObject({ "If-Match": "7" });
  expect(calls[0].init.body).toBe(JSON.stringify({ name: "B" }));
  expect(calls[1].init.method).toBe("DELETE");
  expect(calls[1].init.headers).toMatchObject({ "If-Match": "8" });
});

test("el lote se envía completo y devuelve las entidades guardadas", async () => {
  const doc = row("doc", "A");
  const { calls, repo } = server(json([doc]));
  const saved = await repo.batch([
    { op: "put", entity: doc },
    { op: "prefs", values: { role: "Lector" } },
  ]);
  expect(saved).toEqual([doc]);
  expect(calls[0].url).toBe("https://api.test/v1/batch");
  expect(JSON.parse(calls[0].init.body as string).mutations).toHaveLength(2);
});

test("un error del servidor conserva código, mensaje y requestId", async () => {
  const body = {
    code: "conflict",
    message: "El documento cambió.",
    requestId: "req_1",
  };
  const { repo } = server(json(body, 409));
  const error = await failure(repo.update("d", {}, 1));
  expect(error).toBeInstanceOf(RepositoryError);
  expect(error).toMatchObject(body);
});

test("sin cuerpo válido el código sale del estado HTTP", async () => {
  const { repo } = server(
    new Response("<html>", { status: 401, headers: { "x-request-id": "r9" } }),
  );
  expect(await failure(repo.get("d"))).toMatchObject({
    code: "unauthorized",
    requestId: "r9",
  });
});

test("un fallo de red es unavailable y una respuesta ajena es internal", async () => {
  const { repo } = server(new TypeError("Failed to fetch"), json({ nope: 1 }));
  expect(await failure(repo.preferences())).toMatchObject({
    code: "unavailable",
  });
  expect(await failure(repo.get("d"))).toMatchObject({ code: "internal" });
});

test("preferencias, reinicio y originales usan sus rutas", async () => {
  const { calls, repo } = server(
    json({ role: "Abogado" }),
    json({
      memberId: "ms",
      email: "a@b.mx",
      name: "Ana",
      workspace: "",
      external: true,
    }),
    new Response(null, { status: 204 }),
    new Response(null, { status: 204 }),
    new Response("%PDF", { headers: { "content-type": "application/pdf" } }),
    new Response(null, { status: 204 }),
    new Response(null, { status: 204 }),
  );
  expect(await repo.preferences()).toEqual({
    role: "Abogado",
    memberId: "ms",
    email: "a@b.mx",
    name: "Ana",
    external: "Sí",
    guest: "",
  });
  await repo.reset();
  await repo.files.put("f1", new File(["x"], "a.pdf"));
  const file = await repo.files.get("f1");
  expect(file.type).toBe("application/pdf");
  await repo.files.remove(["f1", "f2"]);
  expect(
    calls.map((c) => `${c.init.method ?? "GET"} ${c.url.slice(20)}`),
  ).toEqual([
    "GET preferences",
    "GET auth/session",
    "POST workspace/reset",
    "PUT files/f1",
    "GET files/f1",
    "DELETE files/f1",
    "DELETE files/f2",
  ]);
});

test("lo que un cambio dice de sí mismo no se acepta del servicio", async () => {
  const mark = (type: string) => ({
    type,
    attrs: { author: "Agente", reason: "r", topic: "Formato", summary: "s" },
  });
  const doc = {
    ...row("doc", "A"),
    json: { type: "doc", content: [{ marks: [mark("insertion")] }] },
    versions: [{ json: { content: [{ marks: [mark("deletion")] }] } }],
  };
  const { repo } = server(json(doc), json({ items: [doc], nextCursor: "1" }));
  for (const got of [await repo.get("A"), (await repo.list()).items[0]!]) {
    expect(JSON.stringify(got)).not.toMatch(/topic|summary|Formato/);
    expect(JSON.stringify(got)).toContain('"reason":"r"');
  }
});

const stream = (text: string) =>
  new Response(text, { headers: { "content-type": "text/event-stream" } });

test("watch announces changed ids, reconnects with backoff and refetches on focus while down", async () => {
  const target = new EventTarget();
  vi.stubGlobal("window", target);
  const waits: number[] = [];
  let wake!: () => void;
  const answers = [
    stream(
      ': ping\n\nevent: changed\ndata: {"ids":["a","b"]}\n\nevent: changed\ndata: nonsense\n\n',
    ),
    new TypeError("offline"),
    new TypeError("offline"),
    stream(""),
  ];
  const urls: string[] = [];
  const fake = (async (input: RequestInfo | URL) => {
    urls.push(String(input));
    const next = answers.shift();
    if (!next) return new Promise<Response>(() => {});
    if (next instanceof Error) throw next;
    return next;
  }) as typeof fetch;
  const seen: (string[] | undefined)[] = [];
  const stop = httpRepository("https://api.test", fake, (ms) => {
    waits.push(ms);
    return new Promise<void>((resolve) => (wake = resolve));
  }).watch((ids) => seen.push(ids));
  // A frame it cannot read says "something changed": everything is read.
  await vi.waitFor(() => expect(waits).toEqual([1000]));
  expect(seen).toEqual([["a", "b"], undefined]);
  target.dispatchEvent(new Event("focus"));
  expect(seen).toHaveLength(3);
  wake();
  await vi.waitFor(() => expect(waits).toEqual([1000, 2000]));
  wake();
  await vi.waitFor(() => expect(waits).toEqual([1000, 2000, 4000]));
  wake();
  // Back up: what happened meanwhile is read, and the delay starts over.
  await vi.waitFor(() => expect(waits).toEqual([1000, 2000, 4000, 1000]));
  expect(seen).toHaveLength(4);
  stop();
  target.dispatchEvent(new Event("focus"));
  expect(seen).toHaveLength(4);
  expect(urls[0]).toBe("https://api.test/v1/events");
  vi.unstubAllGlobals();
});
