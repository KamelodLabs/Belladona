import { beforeEach, expect, test, vi } from "vitest";
import { row } from "../overview/model";

const store = vi.hoisted(() => ({
  saveTogether: vi.fn(() => 1),
  prefs: vi.fn(),
  toast: vi.fn(),
}));
vi.mock("../overview/store", () => store);
const { write, writePrefs } = await import("./actions");

const matter = row("case", "x", { id: "c1", readers: ["Ana"] });
const get = () => matter as never;
const task = row("task", "Plazo", { matter: "c1" });

beforeEach(() => vi.clearAllMocks());

test("one gate: no write by readers, externals, guests or a matter's reader", () => {
  for (const p of [
    { role: "Lector" },
    { role: "Editor", external: "Sí" },
    { role: "Editor", guest: "c1" },
    { role: "Editor", name: "Ana" },
  ]) {
    expect(write({ p, get }, [task], "x")).toBe(false);
  }
  expect(writePrefs({ role: "Lector" }, { agendaFeed: "a" })).toBe(false);
  expect(store.saveTogether).not.toHaveBeenCalled();
  expect(store.prefs).not.toHaveBeenCalled();
});

test("an editor writes", () => {
  expect(write({ p: { role: "Editor", name: "Eva" }, get }, [task], "x")).toBe(
    true,
  );
  expect(store.saveTogether).toHaveBeenCalledWith(
    [{ item: task, event: "x" }],
    false,
  );
});
