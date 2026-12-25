import { afterEach, expect, test, vi } from "vitest";
import { jobChanges, jobs, noteChanges, notes } from "./agent-records";
import { inboxItems } from "./inbox";
import { httpInbox, localInbox } from "./inbox-port";
import { row, type DB, type Item } from "./model";
import { localRepository } from "./repository";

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
  vi.resetModules();
});

const job = (id: string, matter = "") => ({
  id,
  goal: "g " + id,
  matter,
  ids: [],
  next: "2027-01-01T10:00",
  repeat: "Una vez",
});

test("one member's notes and jobs never reach the other", () => {
  const theirs: Item[] = [
    ...jobChanges([], "di", [job("j", "m")]).put,
    ...noteChanges([], "di", "m", ["secreto"]).put,
  ];
  expect(jobs(theirs, "ms")).toEqual([]);
  expect(notes(theirs, "ms", "m")).toEqual([]);
  expect(jobChanges(theirs, "ms", [])).toEqual({ put: [], remove: [] });
  expect(noteChanges(theirs, "ms", "m", [])).toEqual({ put: [], remove: [] });
  expect(notes(theirs, "di", "m")).toEqual(["secreto"]);
  expect(theirs.map((d) => d.matter)).toEqual(["m", "m"]);
});

test("one member's archive does not hide the notice from the other", async () => {
  const task = row("task", "Contestar", {
    id: "t",
    date: "2027-01-12T10:00",
  });
  let raw = JSON.stringify({ items: [task], prefs: { memberId: "ms" } });
  const port = localInbox(
    localRepository(
      () =>
        ({
          getItem: () => raw,
          setItem: (_: string, v: string) => void (raw = v),
        }) as unknown as Storage,
    ),
  );
  await port.archive("deadline:t");
  const db = JSON.parse(raw) as DB;
  const now = new Date("2027-01-12T09:00:00");
  expect(inboxItems(db, now)).toEqual([]);
  expect(
    inboxItems({ ...db, prefs: { memberId: "di" } }, now).map((i) => i.id),
  ).toEqual(["deadline:t"]);
});

test("archiving sends the notice id and nothing else", async () => {
  const request = vi.fn(async () => new Response(null, { status: 204 }));
  await httpInbox("https://api.test", request).archive("usage:75");
  expect(request).toHaveBeenCalledWith(
    "https://api.test/v1/inbox/usage%3A75/archive",
    expect.objectContaining({ method: "POST", body: undefined }),
  );
  await expect(
    httpInbox(
      "https://api.test",
      vi.fn(async () =>
        Response.json(
          { code: "forbidden", message: "No", requestId: "r" },
          { status: 403 },
        ),
      ),
    ).archive("x"),
  ).rejects.toMatchObject({ code: "forbidden" });
});

test.each([{ role: "Lector" }, { external: "Sí" }])(
  "%o writes nothing through keep or drop",
  async (prefs) => {
    const note = noteChanges([], "", "", ["a"]).put[0]!;
    const agenda = row("agenda", "agenda", { id: "agenda", data: {} });
    const raw = JSON.stringify({ items: [agenda, note], prefs });
    const setItem = vi.fn();
    vi.stubGlobal("window", new EventTarget());
    vi.stubGlobal("location", { pathname: "/calendar", search: "", hash: "" });
    vi.stubGlobal("localStorage", { getItem: () => raw, setItem });
    const store = await import("./store");
    store.useStateDB();
    await vi.waitFor(() => expect(store.useStateDB()).toBeDefined());
    expect(store.keep((data) => ({ ...data, proposals: [] }))).toBe(false);
    expect(store.drop([note.id])).toBe(false);
    expect(store.useStateDB()!.db.items).toHaveLength(2);
    expect(setItem).not.toHaveBeenCalled();
  },
);
