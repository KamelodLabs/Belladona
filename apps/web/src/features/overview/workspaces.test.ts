import { expect, test } from "vitest";
import { row, seed, dataKey } from "./model";
import { localRepository } from "./repository";
import { memberships, switchWorkspace, workspaceData } from "./workspaces";

function storage(values: Record<string, string> = {}) {
  const map = new Map(Object.entries(values));
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
    clear: () => map.clear(),
  } as unknown as Storage;
}

test("with one firm there is nothing to switch", () => {
  expect(memberships(storage())).toEqual([]);
});

test("each workspace reads only its own records", async () => {
  const local = storage({
    "galeeuz-workspaces": JSON.stringify([
      { id: "", name: "Uno" },
      { id: "dos", name: "Dos" },
    ]),
  });
  const first = localRepository(() => local, seed);
  await first.create(row("case", "Secreto", { id: "secret" }));
  const session = storage({ "draft:general": "sobre Secreto" });

  switchWorkspace("dos", session);
  expect(session.getItem("draft:general")).toBeNull();
  const { key, sample } = workspaceData(session, local);
  expect(key).toBe(dataKey + ":dos");
  const second = localRepository(() => local, sample, key);
  expect((await second.list()).items).toEqual([]);
  expect((await second.preferences()).firm).toBe("Dos");
});
