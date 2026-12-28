// Request and response envelopes shared by every endpoint, and the client-side port.
import type { Entity, EntityOf, Kind, Preferences } from "./entities";

/** Cursor pagination. `nextCursor` is opaque; `null` marks the last page. */
export type Page<T> = { items: T[]; nextCursor: string | null };
/** Every omitted filter means "do not filter". `trash` omitted returns both. */
export type ListQuery<K extends Kind = Kind> = {
  kind?: K;
  matter?: string;
  parent?: string;
  trash?: boolean;
  cursor?: string;
  limit?: number;
};

export const errorCodes = [
  "invalid",
  "unauthorized",
  "forbidden",
  "not_found",
  "conflict",
  "too_large",
  "unavailable",
  "internal",
] as const;
export type ErrorCode = (typeof errorCodes)[number];
/** Body of every non-2xx response. `requestId` links the report to server logs. */
export type ApiError = { code: ErrorCode; message: string; requestId: string };

/**
 * One step of an atomic batch. `expectedAt` is the `at` the client last saw;
 * a mismatch fails the whole batch with `conflict`. `put` creates or replaces
 * and moves the entity to the front of its list.
 */
export type Mutation =
  | { op: "put"; entity: Entity; expectedAt?: number }
  | { op: "remove"; id: string; expectedAt?: number }
  | { op: "prefs"; values: Preferences };

/** The error every repository method rejects with. */
export class RepositoryError extends Error implements ApiError {
  constructor(
    readonly code: ErrorCode,
    message: string,
    readonly requestId = "",
  ) {
    super(message);
  }
}

/**
 * The port the UI talks to. `LocalRepository` implements it over browser storage;
 * the Go backend is reached through an HTTP adapter with the same methods.
 */
export interface Repository {
  list<K extends Kind = Kind>(query?: ListQuery<K>): Promise<Page<EntityOf<K>>>;
  get(id: string): Promise<Entity>;
  /** Rejects with `conflict` when the id already exists. */
  create(entity: Entity): Promise<Entity>;
  /** Merges `patch`, stamps a new `at`, and rejects with `conflict` on a stale `expectedAt`. */
  update(
    id: string,
    patch: Partial<Entity>,
    expectedAt: number,
  ): Promise<Entity>;
  /** Hard delete. Moving to the trash is an `update` with `trash: true`. */
  remove(id: string, expectedAt?: number): Promise<void>;
  /** Applies every mutation or none. Resolves with the stored entities of each `put`. */
  batch(mutations: Mutation[]): Promise<Entity[]>;
  preferences(): Promise<Preferences>;
  /** Restores the sample workspace and deletes stored originals. */
  reset(): Promise<void>;
  /** Original binaries, addressed by `Document.file` or `Delivery.file`. */
  files: {
    put(id: string, file: File): Promise<void>;
    get(id: string): Promise<File>;
    remove(ids: string[]): Promise<void>;
  };
  /** Synchronous hint that the data changed behind the caller's back. `false` when unknown. */
  stale(): boolean;
  /**
   * Calls back when another writer changed the data, naming the entities when
   * the adapter knows them. Returns the unsubscribe function.
   */
  watch(onChange: (ids?: string[]) => void): () => void;
}
