import { expect, type Page } from "@playwright/test";

// The editor has one mode control, one clause list and one right panel.
export async function setMode(page: Page, name: "Editar" | "Sugerir" | "Leer") {
  await page
    .getByRole("group", { name: "Modo", exact: true })
    .getByRole("button", { name, exact: true })
    .click();
}

export function outline(page: Page) {
  return page.getByRole("complementary", { name: "Esquema del documento" });
}

export async function openOutline(page: Page) {
  const map = outline(page);
  // A panel sheet on a phone lies over the outline's button.
  const close = inspector(page).getByRole("button", { name: "Cerrar panel" });
  if ((await page.locator(".scrim").isVisible()) && (await close.isVisible()))
    await close.click();
  const show = page.getByRole("button", { name: "Mostrar esquema" });
  // The outline's initial state settles after hydration.
  await expect(map.or(show)).toBeVisible();
  if (!(await map.isVisible())) await show.click();
  await expect(map).toBeVisible();
  return map;
}

export function inspector(page: Page) {
  return page.getByRole("complementary", { name: "Panel del documento" });
}

// Tabs live in the panel; versions open from the pill in the bar.
export async function openPanel(page: Page, name: string) {
  const panel = inspector(page);
  if (name === "Versiones") {
    if (await page.locator(".scrim").isVisible())
      await panel.getByRole("button", { name: "Cerrar panel" }).click();
    await page.getByTitle("Versiones", { exact: true }).click();
  } else {
    const tab = panel.getByRole("tab").first();
    const toggle = page.getByRole("button", { name: "Panel del documento" });
    // The panel's initial state settles after hydration.
    await expect(tab.or(toggle).first()).toBeVisible();
    if (!(await tab.isVisible())) await toggle.click();
    // The comments tab carries its count as a badge in its name.
    await panel
      .getByRole("tab", { name: new RegExp(`^${name}( \\d+)?$`) })
      .click();
  }
  await expect(panel).toBeVisible();
  return panel;
}

// The menu over selected text is where a comment starts.
export async function commentSelection(page: Page) {
  await page
    .getByRole("group", { name: "Formato de selección" })
    .getByRole("button", { name: "Comentar" })
    .click();
}

export async function insertField(page: Page) {
  await page.getByRole("button", { name: "Insertar campo" }).click();
}

// Moves the caret to a clause from the outline (a sheet on phones).
export async function goToClause(page: Page, title: RegExp | string) {
  const map = await openOutline(page);
  await map.locator(".mapList").getByRole("button", { name: title }).click();
}

// The clause the caret is in, as the outline reports it.
export async function currentClause(page: Page) {
  const map = await openOutline(page);
  const text = await map.locator(".mapList [aria-current]").textContent();
  if (page.viewportSize()!.width <= 900)
    await map.getByRole("button", { name: "Ocultar esquema" }).click();
  return text ?? "";
}

// Suggesting is the mode that records changes.
export async function startTracking(page: Page) {
  await setMode(page, "Sugerir");
}

// Discarding what tracking recorded, marked or not: restore where it started.
export async function discardTracked(page: Page) {
  const id = page.url().split("/studio/")[1]!.split(/[?#]/)[0]!;
  await openPanel(page, "Versiones");
  // The baseline is saved with the first tracked edit.
  await page.waitForFunction(
    ([id]) =>
      JSON.parse(localStorage.getItem("galeeuz-workspace-v1")!).items.find(
        (d: { id: string }) => d.id === id,
      )?.baseline !== undefined,
    [id],
  );
  const baseline = await page.evaluate(
    ([id]) =>
      JSON.parse(localStorage.getItem("galeeuz-workspace-v1")!).items.find(
        (d: { id: string }) => d.id === id,
      ).baseline as number,
    [id],
  );
  await restoreVersion(page, baseline + 1);
}

// Exports as Word from the bar; resolves to the download.
export async function saveWord(page: Page) {
  await page.getByRole("button", { name: "Exportar", exact: true }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Exportar DOCX" }).click();
  return download;
}

export async function openExport(page: Page) {
  await page.getByRole("button", { name: "Exportar", exact: true }).click();
  return page.getByRole("dialog", { name: /^Exportar / });
}

export const versionRow = (page: Page, n: number) =>
  page.locator(".ed-version-row").filter({ hasText: new RegExp("^v" + n) });

// Naming the current text, the first row, is how a version is saved.
export async function saveVersion(page: Page, name: string) {
  const rows = page.locator(".ed-version-row");
  const before = await rows.count();
  await rows.first().click();
  await page.getByRole("button", { name: "Nombrar versión" }).click();
  await page.getByRole("dialog").getByRole("textbox").fill(name);
  await page.getByRole("button", { name: "Guardar", exact: true }).click();
  await expect(rows).toHaveCount(before + 1);
}

export async function restoreVersion(page: Page, n: number) {
  await versionRow(page, n).click();
  await page.getByRole("button", { name: "Restaurar", exact: true }).click();
  await page.getByRole("button", { name: "Confirmar", exact: true }).click();
}
