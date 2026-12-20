import { expect, test, type Page } from "@playwright/test";
import { dataKey, type DB } from "../src/features/overview/model";

async function history(page: Page) {
  await page.getByRole("button", { name: "Archivo", exact: true }).click();
  await page.getByLabel("Historial de versiones").click();
}
async function content(page: Page) {
  return page.evaluate(
    (key) =>
      (JSON.parse(localStorage.getItem(key)!) as DB).items.find(
        (d) => d.id === "doc0",
      )!,
    dataKey,
  );
}
test("compara dos cortes, conserva el borrador y restaura sin reescribir versiones", async ({
  page,
}) => {
  await page.goto("/studio/doc0");
  const editor = page.locator(".sheet .tiptap");
  await history(page);
  const label = page.getByLabel("Nombre de la versión");
  await label.fill("Revisión inicial");
  await page.getByRole("button", { name: "Guardar instantánea" }).click();
  await expect(page.locator(".timeline")).toContainText("Ana Torres");
  const before = (await content(page)).versions!;
  expect(before[1]).toMatchObject({
    author: "Ana Torres",
    label: "Revisión inicial",
  });
  expect(before[1].at).toBeGreaterThan(before[0].at);
  await editor.press("Control+End");
  await page.keyboard.type(" Texto pendiente");
  const base = page.getByLabel("Versión de origen");
  const target = page.getByLabel("Versión de destino");
  await base.selectOption("0");
  await target.selectOption("1");
  const compare = page.getByRole("region", { name: "Cambios de texto" });
  await expect(compare.locator("del").first()).toContainText("60");
  await expect(compare.locator("ins").first()).toContainText("30");
  await expect(compare).not.toContainText("Texto pendiente");
  await base.selectOption("1");
  await target.selectOption("current");
  await expect(compare).toContainText("2 palabras añadidas");
  await expect(compare.locator("ins")).toContainText("Texto pendiente");
  await page.getByRole("button", { name: /Vista previa de v2/ }).click();
  await expect(
    page.getByRole("region", { name: "Vista previa de v2" }),
  ).toContainText("30 días");
  await expect(editor).toContainText("Texto pendiente");
  await page
    .getByRole("button", { name: "Restaurar", exact: true })
    .first()
    .click();
  await page.getByRole("dialog").getByText("Confirmar").click();
  await expect(editor).not.toContainText("Texto pendiente");
  await page.reload();
  await expect(editor).toContainText("30 días");
  const saved = (await content(page)).versions!;
  expect(saved.slice(0, 2)).toEqual(before);
  expect(saved).toHaveLength(4);
  expect(saved[2].text).toContain("Texto pendiente");
  expect(saved[3].text).toEqual(before[1].text);
  expect(saved[3].json).toEqual(before[1].json);
});
test("impide restaurar mientras hay seguimiento", async ({ page }) => {
  await page.goto("/studio/doc0");
  await page.getByRole("button", { name: "Revisar", exact: true }).click();
  await page.getByRole("button", { name: "Control de cambios" }).click();
  await page.getByLabel("Panel", { exact: true }).selectOption("Versiones");
  await expect(
    page.getByRole("button", { name: "Restaurar", exact: true }).first(),
  ).toBeDisabled();
  await expect(page.getByLabel("Nombre de la versión")).toBeDisabled();
});
test("una edición en otra pestaña anula la restauración pendiente", async ({
  page,
}) => {
  await page.goto("/studio/doc0");
  await history(page);
  await page
    .getByRole("button", { name: "Restaurar", exact: true })
    .first()
    .click();
  await expect(page.getByRole("dialog")).toBeVisible();
  const other = await page.context().newPage();
  await other.goto("/studio/doc0");
  await other.locator(".tiptap").press("Control+End");
  await other.keyboard.insertText(" Otra revisión");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.locator(".tiptap")).toContainText("Otra revisión");
  expect((await content(page)).versions).toHaveLength(1);
});

test("restaura campos y formato aunque el texto de dos versiones coincida", async ({
  page,
}) => {
  await page.goto("/studio/doc0");
  const editor = page.locator(".sheet .tiptap");
  await editor.press("Control+End");
  await page.keyboard.type(" @Cliente");
  await editor.press("Enter");
  await expect(editor.locator("[data-field]")).toHaveText(
    "Constructora del Norte",
  );
  await history(page);
  const save = page.getByRole("button", { name: "Guardar instantánea" });
  await save.click();
  await editor.locator("h1").dblclick({ position: { x: 36, y: 16 } });
  await page.keyboard.press("Control+b");
  await expect(editor.locator("strong")).toContainText("Contrato");
  await expect(page.locator(".versionHistory")).toContainText(
    "El texto coincide",
  );
  await save.click();
  const previous = await content(page);
  await editor.press("Control+a");
  await page.keyboard.type("Sustituto");
  await page
    .getByRole("button", { name: "Restaurar", exact: true })
    .first()
    .click();
  await page.getByRole("dialog").getByText("Confirmar").click();
  await page.reload();
  await expect(editor.locator("strong")).toContainText("Contrato");
  await expect(editor.locator("[data-field]")).toHaveText(
    "Constructora del Norte",
  );
  expect((await content(page)).json).toEqual(previous.json);
});
test("el historial móvil permite comparar sin restaurar en lectura", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/studio/doc0");
  await page.getByRole("button", { name: "Revisar", exact: true }).click();
  await page.getByLabel("Modo de edición").selectOption("Lectura");
  await history(page);
  await expect(
    page.getByRole("button", { name: "Restaurar", exact: true }).first(),
  ).toBeDisabled();
  await expect(page.getByLabel("Versión de origen")).toBeVisible();
  expect(
    await page
      .locator(".versionHistory")
      .evaluate((el) => el.scrollWidth <= el.clientWidth),
  ).toBe(true);
});
