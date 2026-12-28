import { expect, test } from "@playwright/test";
import { dataKey } from "../src/features/overview/model";

test("un invitado solo alcanza los documentos de su expediente", async ({
  page,
}) => {
  await page.goto("/library");
  await page.locator(".dc-list").waitFor();
  const own = await page.evaluate((key) => {
    const db = JSON.parse(localStorage.getItem(key)!);
    db.prefs.guest = "exp0";
    const docs = (
      db.items as {
        id: string;
        kind: string;
        matter?: string;
        name: string;
        type?: string;
        tag?: string;
      }[]
    ).filter(
      (d) =>
        d.kind === "doc" &&
        d.matter === "exp0" &&
        d.type !== "agent-report" &&
        d.tag !== "Seguimiento",
    );
    db.items.push({
      id: "sh1",
      kind: "share",
      name: "Entrega",
      at: 1,
      matter: "exp0",
      ids: docs.map((d) => d.id),
      copies: docs.map((d) => ({
        id: d.id,
        kind: "doc",
        name: d.name,
        text: "Copia compartida",
        at: 1,
      })),
    });
    localStorage.setItem(key, JSON.stringify(db));
    return docs.map((d) => d.name);
  }, dataKey);
  await page.reload();
  const palette = page.getByRole("dialog", { name: "Buscar o ir a" });
  for (const open of [
    () => page.getByRole("button", { name: /Buscar o ir a/ }).click(),
    () => page.keyboard.press("Control+k"),
  ]) {
    await open();
    await expect(palette.getByRole("option").first()).toBeVisible();
    for (const label of await palette.locator(".appResult b").allTextContents())
      expect(own).toContain(label);
    await page.keyboard.press("Escape");
  }
  await page.keyboard.press("Alt+n");
  await expect(page).toHaveURL(/library$/);
  // A Word file opens in the reader: the editor is not theirs.
  await page
    .locator(".dc-list tbody tr .dc-open")
    .filter({ hasText: own[0] })
    .click();
  await page
    .locator(".dc-preview")
    .getByRole("button", { name: "Abrir", exact: true })
    .click();
  await expect(page).toHaveURL(/read\//);
  for (const path of ["/cases/exp0", "/history", "/read/doc3"]) {
    await page.goto(path);
    await expect(page.locator(".dc-list, .dc-original")).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: /Preguntar al agente/ }),
    ).toHaveCount(0);
  }
});
