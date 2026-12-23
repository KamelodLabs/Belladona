import { expect, test, type Page } from "@playwright/test";
import { dataKey, type DB } from "../src/features/overview/model";
import {
  openPanel,
  restoreVersion as restore,
  saveVersion,
  setMode,
  startTracking,
  versionRow as row,
} from "./studio";

async function history(page: Page) {
  await openPanel(page, "Versiones");
}
const action = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true }).click();
async function content(page: Page) {
  return page.evaluate(
    (key) =>
      (JSON.parse(localStorage.getItem(key)!) as DB).items.find(
        (d) => d.id === "doc0",
      )!,
    dataKey,
  );
}
test("nombra versiones, compara y restaura sin reescribir las anteriores", async ({
  page,
}) => {
  await page.goto("/studio/doc0");
  const editor = page.locator(".sheet .tiptap");
  await history(page);
  await saveVersion(page, "Revisión inicial");
  const before = (await content(page)).versions!;
  expect(before[1]).toMatchObject({
    author: "Ana Torres",
    label: "Revisión inicial",
  });
  expect(before[1].at).toBeGreaterThan(before[0].at);
  await editor.press("Control+End");
  await page.keyboard.type(" Texto pendiente");
  await restore(page, 2);
  await expect(editor).not.toContainText("Texto pendiente");
  await page.reload();
  await expect(editor).toContainText("30 días");
  const saved = (await content(page)).versions!;
  // The draft that was replaced is the only version a restore adds.
  expect(saved.slice(0, 2)).toEqual(before);
  expect(saved).toHaveLength(3);
  expect(saved[2].text).toContain("Texto pendiente");
  expect((await content(page)).json).toEqual(before[1].json);
  await history(page);
  await restore(page, 3);
  await expect(editor).toContainText("Texto pendiente");
  const recovered = (await content(page)).versions!;
  expect(recovered.slice(0, 3)).toEqual(saved);
  expect((await content(page)).json).toEqual(saved[2].json);
  await row(page, 1).click();
  await action(page, "Comparar con actual");
  await expect(page).toHaveURL(/\/compare\/doc0\/doc0\/0$/);
});
test("impide nombrar y restaurar mientras hay seguimiento", async ({
  page,
}) => {
  await page.goto("/studio/doc0");
  await startTracking(page);
  await history(page);
  await row(page, 1).click();
  for (const name of ["Restaurar", "Nombrar versión"])
    await expect(
      page.getByRole("button", { name, exact: true }),
    ).toBeDisabled();
});
test("una edición en otra pestaña anula la restauración pendiente", async ({
  page,
}) => {
  await page.goto("/studio/doc0");
  await history(page);
  await row(page, 1).click();
  await action(page, "Restaurar");
  await expect(
    page.getByRole("dialog", { name: /¿Restaurar v1/ }),
  ).toBeVisible();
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
  await saveVersion(page, "Sin negritas");
  await editor.locator("h1").dblclick({ position: { x: 36, y: 16 } });
  await page.keyboard.press("Control+b");
  await expect(editor.locator("strong")).toContainText("Contrato");
  await saveVersion(page, "Con negritas");
  const previous = await content(page);
  await editor.press("Control+a");
  await page.keyboard.type("Sustituto");
  await restore(page, 3);
  await page.reload();
  await expect(editor.locator("strong")).toContainText("Contrato");
  await expect(editor.locator("[data-field]")).toHaveText(
    "Constructora del Norte",
  );
  expect((await content(page)).json).toEqual(previous.json);
});
test("el historial móvil cabe y no restaura en lectura", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/studio/doc0");
  await setMode(page, "Leer");
  await history(page);
  await row(page, 1).click();
  await expect(
    page.getByRole("button", { name: "Restaurar", exact: true }),
  ).toBeDisabled();
  expect(
    await page
      .locator(".ed-versions")
      .evaluate((el) => el.scrollWidth <= el.clientWidth),
  ).toBe(true);
});
