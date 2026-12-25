/* eslint-disable @typescript-eslint/no-explicit-any -- a fake server takes whatever body the client sends */
// The backend of HTTP mode, for the browser test: the endpoints of
// src/contracts/README.md answered with `page.route` over the sample workspace.
// Its rules are the reference functions the README names. Also builds and
// serves the app with NEXT_PUBLIC_GALEEUZ_API set.
import { spawn, execFileSync, type ChildProcess } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Page, Route } from "@playwright/test";
import {
  RepositoryError,
  type Entity,
  type ErrorCode,
  type Mutation,
} from "../src/contracts";
import { localAuth } from "../src/features/access/auth";
import { localConfirmations } from "../src/features/agent/port";
import { localFirm } from "../src/features/firm/port";
import { localVendor } from "../src/features/firm/vendor";
import { localInbox } from "../src/features/overview/inbox-port";
import {
  everything,
  localRepository,
} from "../src/features/overview/repository";
import { sample } from "../src/features/overview/sample";
import { localPortal } from "../src/features/portal/local";
import { localLinks } from "../src/features/requests/port";
import { localUsage } from "../src/features/usage/port";

export const app = "http://127.0.0.1:3423";
/** Nothing listens here: every request to it is answered by the routes. */
export const api = "http://127.0.0.1:3433";

const web = join(__dirname, "..");
const up = () =>
  fetch(app).then(
    (r) => r.ok,
    () => false,
  );

/** Builds and starts the app in HTTP mode, unless one already answers. */
export async function serveHttpMode(): Promise<() => void> {
  if (await up()) return () => {};
  const next = require.resolve("next/dist/bin/next", { paths: [web] });
  const env = {
    ...process.env,
    NEXT_DIST_DIR: ".next-check-http",
    NEXT_PUBLIC_GALEEUZ_API: api,
    NEXT_PUBLIC_GALEEUZ_DEMO: "",
  };
  // `next build` adds the dist directory to tsconfig.json: put it back.
  const tsconfig = join(web, "tsconfig.json");
  const before = readFileSync(tsconfig);
  try {
    execFileSync(process.execPath, [next, "build"], { cwd: web, env });
  } finally {
    writeFileSync(tsconfig, before);
  }
  const server: ChildProcess = spawn(
    process.execPath,
    [next, "start", "-H", "127.0.0.1", "-p", new URL(app).port],
    { cwd: web, env, stdio: "ignore" },
  );
  while (!(await up())) await new Promise((r) => setTimeout(r, 250));
  return () => void server.kill();
}

const status: Record<ErrorCode, number> = {
  invalid: 400,
  unauthorized: 401,
  forbidden: 403,
  not_found: 404,
  conflict: 409,
  too_large: 413,
  unavailable: 503,
  internal: 500,
};
const cors = {
  "access-control-allow-origin": app,
  "access-control-allow-credentials": "true",
  "access-control-allow-headers": "content-type, if-match, accept",
  "access-control-allow-methods": "GET, POST, PUT, PATCH, DELETE",
};

function memory() {
  const values = new Map<string, string>();
  return {
    getItem: (k: string) => values.get(k) ?? null,
    setItem: (k: string, v: string) => void values.set(k, v),
    removeItem: (k: string) => void values.delete(k),
  } as Storage;
}

export type Seen = { method: string; path: string; body: any; at?: string };

export async function contractServer(page: Page, { signedIn = true } = {}) {
  // Makes the reference portal accept the sample code, as a server would mail it.
  process.env.NEXT_PUBLIC_GALEEUZ_DEMO = "1";
  const disk = memory();
  const store = localRepository(() => disk, sample, "server");
  const portalDisk = memory();
  const portal = localPortal(store, () => portalDisk);
  const files = new Map<string, Buffer>();
  // Node has no IndexedDB: originals a guest uploads stay in memory.
  store.files.put = async () => {};
  const state = {
    signedIn,
    /** Every request but preflights and the stream, in order. */
    seen: [] as Seen[],
    /** Milliseconds before answering a path that matches. */
    slow: undefined as [RegExp, number] | undefined,
    question: "",
    /** Event streams of turns that never end until the client stops them. */
    open: [] as Route[],
    factor: { enabled: true, since: "2026-03-03" } as {
      enabled: boolean;
      since?: string;
    },
    /** An error instead of the answer for a path that matches. */
    fail: undefined as [RegExp, ErrorCode, string] | undefined,
  };
  // The server's clock: never the one of the browser.
  let clock = 1_000_000;
  const stamp = () => ++clock;
  const streams: Route[] = [];

  await page.context().route(api + "/**", async (route) => {
    const request = route.request();
    const method = request.method();
    const url = new URL(request.url());
    const path = url.pathname.replace("/v1/", "");
    const reply = (
      code: number,
      body?: unknown,
      headers: Record<string, string> = {},
    ) =>
      route.fulfill({
        status: code,
        headers: { ...cors, ...headers },
        ...(body === undefined
          ? {}
          : { contentType: "application/json", body: JSON.stringify(body) }),
      });
    if (method === "OPTIONS") return reply(204);
    // Held open until `announce` has something to say.
    if (path === "events" && state.signedIn) return void streams.push(route);
    const raw = request.postData();
    const body =
      raw && request.headers()["content-type"]?.includes("json")
        ? JSON.parse(raw)
        : undefined;
    const at = request.headers()["if-match"];
    // A multipart body is binary: only the name and the bytes travel on.
    const file =
      path.startsWith("portal/") && path.endsWith("/files") && method === "POST"
        ? /filename="([^"]+)"\r\nContent-Type: ([^\r]+)\r\n\r\n([\s\S]*?)\r\n--/.exec(
            request.postDataBuffer()?.toString("latin1") ?? "",
          )
        : null;
    if (path !== "events") state.seen.push({ method, path, body, at });
    if (state.slow?.[0].test(path))
      await new Promise((r) => setTimeout(r, state.slow![1]));
    try {
      if (state.fail?.[0].test(path))
        throw new RepositoryError(state.fail[1], state.fail[2], "req_test");
      const open = /^(portal\/|auth\/(code|verify))/.test(path);
      if (!open && !state.signedIn)
        throw new RepositoryError("unauthorized", "Inicia sesión.", "req_test");
      // A question that waits: the stream stays open until it is stopped.
      if (path.endsWith("/events") && state.question.startsWith("Espera"))
        return void state.open.push(route);
      const [status, result] = file
        ? await upload(path, file)
        : await answer(method, path, url, body, at);
      if (result instanceof Buffer)
        return route.fulfill({ status, headers: cors, body: result });
      await reply(status, result);
    } catch (error) {
      if (!(error instanceof RepositoryError)) throw error;
      await reply(status[error.code], {
        code: error.code,
        message: error.message,
        requestId: "req_test",
      });
    }
  });

  async function upload(
    path: string,
    [, name, type, bytes]: RegExpExecArray,
  ): Promise<[number, unknown?]> {
    const [, token, , itemId] = path.split("/").map(decodeURIComponent);
    const refused = await portal.upload(
      token!,
      itemId!,
      new File([Buffer.from(bytes!, "latin1")], name!, { type }),
    );
    if (refused) throw new RepositoryError("invalid", refused, "r");
    return [204];
  }

  async function answer(
    method: string,
    path: string,
    url: URL,
    body: any,
    at?: string,
  ): Promise<[number, unknown?]> {
    const seg = path.split("/").map(decodeURIComponent);
    const route = method + " " + path;
    const done: [number] = [204];
    const ok = (value: unknown): [number, unknown] => [200, value];
    const version = at === undefined ? undefined : Number(at);

    if (route === "POST auth/code") return done;
    if (route === "POST auth/verify") {
      if (body.code !== "123456") return ok({ result: "wrong" });
      state.signedIn = true;
      return ok({ result: "ok" });
    }
    if (route === "GET auth/session") {
      const p = await store.preferences();
      return ok({
        memberId: p.memberId ?? "ms",
        email: p.email,
        name: p.name,
        role: "Propietario",
        workspace: "w1",
      });
    }
    if (route === "DELETE auth/session") {
      state.signedIn = false;
      return done;
    }
    if (seg[0] === "auth" && seg[1] === "sessions") {
      const local = localAuth({
        profile: () => store.preferences(),
        save: async (values) =>
          void (await store.batch([{ op: "prefs", values }])),
      });
      if (method === "GET") return ok({ items: await local.sessions() });
      await (seg[2] ? local.closeSession(seg[2]) : local.closeOtherSessions());
      return done;
    }
    if (route === "GET auth/second-factor") return ok(state.factor);
    if (route === "POST auth/second-factor")
      return ok({ url: "https://id.example.test/enroll" });
    if (route === "DELETE auth/second-factor") {
      state.factor = { enabled: false };
      return done;
    }
    if (route === "POST vendor-requests") {
      await localVendor(store).send(body);
      return done;
    }
    if (seg[0] === "jurisdictions")
      return ok({ items: [{ date: "1 ene 2027", name: "Año Nuevo" }] });
    if (seg[0] === "documents" && seg[2] === "recognize") {
      const doc = await store.get(seg[1]!);
      await store.batch([
        {
          op: "put",
          entity: { ...doc, text: "Texto reconocido.", at: stamp() } as Entity,
        },
      ]);
      return done;
    }
    if (route === "GET workspaces")
      return ok({
        items: [{ id: "w1", name: "Ibarra & Solís" }],
        current: "w1",
      });
    if (route === "GET preferences") return ok(await store.preferences());
    if (route === "PATCH preferences") {
      await store.batch([{ op: "prefs", values: body }]);
      return ok(await store.preferences());
    }

    if (route === "GET entities") {
      const query = Object.fromEntries(url.searchParams) as any;
      if (query.limit) query.limit = Number(query.limit);
      if (query.trash) query.trash = query.trash === "true";
      return ok(await store.list(query));
    }
    if (route === "POST entities")
      return ok(await store.create({ ...body, at: stamp() }));
    if (route === "POST batch") {
      const mutations = (body.mutations as Mutation[]).map((m) => {
        if (m.op === "prefs") return m;
        const id = m.op === "put" ? m.entity.id : m.id;
        // The contract: these are written by commands only.
        if (id === "firm" || id === "usage")
          throw new RepositoryError("forbidden", "Solo por comando.", "r");
        return m.op === "put"
          ? { ...m, entity: { ...m.entity, at: stamp() } }
          : m;
      });
      return ok(await store.batch(mutations));
    }
    if (seg[0] === "entities") {
      const id = seg[1]!;
      if (method === "GET") return ok(await store.get(id));
      if (method === "PATCH") {
        const entity = { ...(await store.get(id)), ...body, at: stamp() };
        await store.batch([{ op: "put", entity, expectedAt: version }]);
        return ok(entity);
      }
      await store.remove(id, version);
      return done;
    }
    if (seg[0] === "files") {
      if (method === "PUT") return done;
      if (method === "DELETE") return done;
      return [200, files.get(seg[1]!) ?? Buffer.from("example")];
    }

    if (seg[0] === "chats") {
      const [, chatId, , turnId] = seg as string[];
      if (seg[4] === "stop") return done;
      if (method === "POST" && !turnId) {
        await store.get(chatId!);
        state.question = body.question;
        return ok({ turnId: "t1" });
      }
      const asks = state.question.startsWith("Elige");
      const events = [
        { type: "turn_start", chatId, question: state.question },
        ...(asks
          ? [
              {
                type: "ask_input",
                inputId: "q1",
                prompt: "¿Sobre qué contrato?",
                choices: ["El de 2019", "El addendum"],
              },
              { type: "turn_done", reason: "awaiting_input" },
            ]
          : [
              { type: "content_delta", text: "Respuesta del servidor." },
              { type: "turn_done", reason: "complete" },
            ]),
      ].map((e, i) => ({ seq: i + 1, turnId, ...e }));
      // The server stores the exchange; the client only reads it.
      const chat = (await store.get(chatId!)) as Entity & { kind: "chat" };
      const message = { q: state.question, a: "Respuesta del servidor." };
      await store.batch([
        {
          op: "put",
          entity: {
            ...chat,
            messages: [...(chat.messages ?? []), message],
            at: stamp(),
          },
        },
      ]);
      return [
        200,
        Buffer.from(
          events
            .map((e) => `id: ${e.seq}\ndata: ${JSON.stringify(e)}\n\n`)
            .join(""),
        ),
      ];
    }
    if (route === "POST firm/commands") {
      await localFirm(store).run(body);
      return ok(await store.get("firm"));
    }
    if (route === "POST usage/commands") {
      await localUsage(store).send(body);
      return ok(await store.get("usage"));
    }
    if (route === "POST confirmations/commands")
      return ok(await localConfirmations(store).send(body));
    if (seg[0] === "inbox") {
      await localInbox(store).archive(seg[1]!);
      return done;
    }
    if (seg[0] === "shares") {
      const links = localLinks(store);
      return ok(
        seg[2] === "revoke"
          ? await links.revoke(seg[1]!)
          : seg[2] === "extend"
            ? await links.extend(seg[1]!)
            : seg[4] === "accept"
              ? await links.accept(seg[1]!, seg[3]!)
              : await links.giveBack(seg[1]!, seg[3]!),
      );
    }
    if (route === "POST reviews/sample-run")
      return ok({
        cells: (body.documentIds as string[]).flatMap((docId) =>
          body.columns.map((c: { id: string }) => ({
            docId,
            columnId: c.id,
            run: {
              state: "not_found",
              terms: [],
              pagesRead: 1,
              pagesTotal: 1,
            },
          })),
        ),
      });
    if (seg[0] === "reviews" && seg[2] === "run") {
      const review = (await store.get(seg[1]!)) as Entity & { table: any };
      if (method === "GET") return ok({ state: review.table.state });
      const table = {
        ...review.table,
        state: method === "POST" ? "running" : "stopped",
        startedAt: Date.now(),
        cells: review.table.cells.map((c: any) => ({
          ...c,
          run: { state: method === "POST" ? "running" : "not_run" },
        })),
      };
      await store.batch([
        { op: "put", entity: { ...review, table, at: stamp() } as Entity },
      ]);
      return method === "POST" ? ok({ state: table.state }) : done;
    }

    if (seg[0] === "portal") {
      const [, token, what, itemId] = seg as string[];
      if (method === "GET" && !what) return ok(await portal.open(token!));
      if (what === "code") {
        await portal.sendCode(token!);
        return done;
      }
      if (what === "verify") return ok(await portal.verify(token!, body.code));
      if (what === "request") return ok(await portal.view(token!));
      if (what === "submit") {
        await portal.submit(token!);
        return done;
      }
      if (what === "items" && method === "PUT") {
        await portal.answer(token!, itemId!, body.value);
        return done;
      }
      if (what === "session") {
        await portal.leave(token!);
        return done;
      }
    }
    throw new RepositoryError("not_found", "No existe: " + route, "r");
  }

  return {
    state,
    store,
    items: () => everything(store),
    /** The requests made to one path, such as `POST batch`. */
    sent: (route: string) =>
      state.seen.filter((s) => s.method + " " + s.path === route),
    /** Someone else changes a record. */
    async change(id: string, fields: object) {
      const entity = { ...(await store.get(id)), ...fields, at: stamp() };
      await store.batch([{ op: "put", entity: entity as Entity }]);
    },
    /** One `changed` event on the open stream; the tab reconnects after it. */
    async announce(ids: string[]) {
      while (!streams.length) await new Promise((r) => setTimeout(r, 50));
      // Older streams belong to pages that are gone.
      const route = streams.pop()!;
      streams.length = 0;
      await route.fulfill({
        status: 200,
        headers: cors,
        contentType: "text/event-stream",
        body: `event: changed\ndata: ${JSON.stringify({ ids })}\n\n`,
      });
    },
  };
}
export type ContractServer = Awaited<ReturnType<typeof contractServer>>;
