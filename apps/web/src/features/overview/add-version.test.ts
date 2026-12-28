import { expect, test, vi } from "vitest";
import { bilingual } from "../editor/fixtures";

const save = vi.fn();
vi.mock("./store", () => ({
  save,
  currentWorkspace: () => ({
    items: [bilingual()],
    prefs: { name: "Ana", role: "Propietario" },
  }),
}));
vi.mock("./repository", () => ({
  repository: { files: { put: async () => {} } },
}));

test("un archivo nuevo sustituye también a la segunda columna", async () => {
  const { addVersion } = await import("./files");
  await addVersion("settlement", new File(["Nuevo texto"], "nuevo.txt"));
  const [next] = save.mock.calls[0]!;
  expect(next.parallel).toBeUndefined();
  expect(next.versions.at(-1).parallel).toBeDefined();
});
