// The Go backend adapter: one method per endpoint in contracts/README.md.
import {
  RepositoryError,
  isApiError,
  isEntity,
  isPage,
  type Entity,
  type ErrorCode,
  type Preferences,
  type Repository,
  type Session,
} from "../../contracts";
import { sessionEnded } from "./config";
import { parseSSE } from "./sse";

const byStatus: Record<number, ErrorCode> = {
  400: "invalid",
  401: "unauthorized",
  403: "forbidden",
  404: "not_found",
  409: "conflict",
  413: "too_large",
  503: "unavailable",
};

/** Maps a non-2xx response to the contract error, keeping the server's `requestId`. */
export async function toError(response: Response) {
  if (response.status === 401) sessionEnded();
  const body: unknown = await response.json().catch(() => undefined);
  if (isApiError(body))
    return new RepositoryError(body.code, body.message, body.requestId);
  const code = byStatus[response.status] ?? "internal";
  return new RepositoryError(
    code,
    "El servicio no respondió como se esperaba.",
    response.headers.get("x-request-id") ?? "",
  );
}

// A change mark's title is written by this application; one that arrives with
// the data could dress up what the change does.
const untitled = (_: string, value: unknown) => {
  const mark = value as { type?: unknown; attrs?: Record<string, unknown> };
  if (mark?.type === "insertion" || mark?.type === "deletion") {
    delete mark.attrs?.topic;
    delete mark.attrs?.summary;
  }
  return value;
};

/** The ids of a `changed` event; unreadable means "read everything". */
function changedIds(data: string) {
  try {
    const { ids } = JSON.parse(data);
    if (Array.isArray(ids) && ids.every((id) => typeof id === "string"))
      return ids as string[];
  } catch {
    /* Not JSON. */
  }
}

/**
 * The one way every HTTP adapter talks to the backend: cookie, contract errors
 * (a 401 leaves for sign-in) and a checked body.
 */
export function httpClient(
  baseUrl: string,
  request: typeof fetch = (...args) => fetch(...args),
) {
  const root = baseUrl.replace(/\/$/, "") + "/v1/";
  async function call(path: string, init: RequestInit = {}) {
    let response: Response;
    try {
      response = await request(root + path, {
        ...init,
        credentials: "include",
      });
    } catch {
      throw new RepositoryError(
        "unavailable",
        "No se pudo conectar con el servicio. Revisa tu conexión.",
      );
    }
    if (!response.ok) throw await toError(response);
    return response;
  }
  const send = (method: string, path: string, body?: unknown, at?: number) =>
    call(path, {
      method,
      headers: {
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
        ...(at === undefined ? {} : { "If-Match": String(at) }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  /** `ok` says what a valid body is; the caller names its type. */
  async function readAs<T>(response: Response, ok: (body: T) => unknown) {
    const body: unknown = await response
      .text()
      .then((text) => JSON.parse(text, untitled))
      .catch(() => undefined);
    if (body === undefined || body === null || !ok(body as T))
      throw new RepositoryError(
        "internal",
        "El servicio respondió con datos no válidos.",
        response.headers.get("x-request-id") ?? "",
      );
    return body as T;
  }
  /** The same, with a guard that names the type itself. */
  const read = <T>(response: Response, ok: (v: unknown) => v is T) =>
    readAs<T>(response, ok);
  return { call, send, read, readAs };
}

export function httpRepository(
  baseUrl: string,
  request?: typeof fetch,
  wait = (ms: number) =>
    new Promise<void>((resolve) => setTimeout(resolve, ms)),
): Repository {
  const { call, send, read, readAs } = httpClient(baseUrl, request);
  const entity = async (response: Response) => read(response, isEntity);
  const entities = (v: unknown): v is Entity[] =>
    Array.isArray(v) && v.every(isEntity);
  const file = (id: string) => "files/" + encodeURIComponent(id);
  return {
    async list(query = {}) {
      const params = new URLSearchParams();
      for (const [key, value] of Object.entries(query))
        if (value !== undefined) params.set(key, String(value));
      const response = await call("entities?" + params);
      return (await read(response, isPage)) as never;
    },
    async get(id) {
      return entity(await call("entities/" + encodeURIComponent(id)));
    },
    async create(value) {
      return entity(await send("POST", "entities", value));
    },
    async update(id, patch, expectedAt) {
      return entity(
        await send(
          "PATCH",
          "entities/" + encodeURIComponent(id),
          patch,
          expectedAt,
        ),
      );
    },
    async remove(id, expectedAt) {
      await send(
        "DELETE",
        "entities/" + encodeURIComponent(id),
        undefined,
        expectedAt,
      );
    },
    async batch(mutations) {
      return read(await send("POST", "batch", { mutations }), entities);
    },
    async preferences() {
      const stored = await read(
        await call("preferences"),
        (v): v is Preferences =>
          !!v &&
          typeof v === "object" &&
          Object.values(v).every((x) => typeof x === "string"),
      );
      // Who am I and what role: the session says, whatever a preference holds.
      const me = await readAs<Session>(
        await call("auth/session"),
        (b) => typeof b.email === "string",
      );
      return {
        ...stored,
        name: me.name,
        email: me.email,
        memberId: me.memberId,
        ...(me.role && { role: me.role }),
        external: me.external ? "Sí" : "",
        guest: me.guest ?? "",
      };
    },
    async reset() {
      await send("POST", "workspace/reset");
    },
    files: {
      async put(id, blob) {
        await call(file(id), { method: "PUT", body: blob });
      },
      async get(id) {
        const response = await call(file(id));
        const type = response.headers.get("content-type") ?? "";
        return new File([await response.blob()], id, { type });
      },
      async remove(ids) {
        await Promise.all(
          ids.map((id) => call(file(id), { method: "DELETE" })),
        );
      },
    },
    stale: () => false,
    // `GET /v1/events` names what changed. While it is down, coming back to the
    // window reads everything, and so does reconnecting.
    watch(onChange) {
      const abort = new AbortController();
      let down = false;
      const focus = () => {
        if (down) onChange();
      };
      window.addEventListener("focus", focus);
      void (async () => {
        let failures = 0;
        while (!abort.signal.aborted) {
          try {
            const response = await call("events", {
              signal: abort.signal,
              headers: { Accept: "text/event-stream" },
            });
            if (down) onChange();
            down = false;
            failures = 0;
            for await (const frame of parseSSE(response.body!))
              if (frame.event === "changed") onChange(changedIds(frame.data));
          } catch {
            /* A refused or dropped stream is retried below. */
          }
          if (abort.signal.aborted) return;
          down = true;
          await wait(Math.min(30_000, 1000 * 2 ** failures++));
        }
      })();
      return () => {
        abort.abort();
        window.removeEventListener("focus", focus);
      };
    },
  };
}
