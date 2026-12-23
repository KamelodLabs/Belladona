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

const tabbed = ["Campos", "Cambios", "Comentarios", "Agente"];

export async function documentMenu(page: Page, item: string | RegExp) {
  // A sheet on a phone lies over the bar; close it before using the bar.
  if (await page.locator(".scrim").isVisible()) {
    const close = inspector(page).getByRole("button", { name: "Cerrar panel" });
    if (await close.isVisible()) await close.click();
    else await page.getByRole("button", { name: "Ocultar esquema" }).click();
  }
  await page
    .getByRole("button", { name: "Más opciones del documento" })
    .click();
  await page.getByRole("menuitem", { name: item }).click();
}

// Tabs live in the panel; the other views open from the bar or its menu.
export async function openPanel(page: Page, name: string) {
  const panel = inspector(page);
  if (
    name === "Insertar y formato" &&
    (await panel.locator(".toolbar").isVisible())
  )
    return panel;
  if (name === "Versiones") {
    if (await page.locator(".scrim").isVisible())
      await panel.getByRole("button", { name: "Cerrar panel" }).click();
    await page.getByTitle("Versiones", { exact: true }).click();
  } else if (!tabbed.includes(name)) await documentMenu(page, name);
  else {
    if (!(await panel.getByRole("tab").first().isVisible())) {
      if (await panel.isVisible())
        await panel.getByRole("button", { name: "Cerrar panel" }).click();
      const toggle = page.getByRole("button", { name: "Panel del documento" });
      // Wide windows open the panel by choosing a mode or a menu entry.
      if (await toggle.isVisible()) await toggle.click();
      else await documentMenu(page, "Ver comentarios");
    }
    // The comments tab carries its count as a badge in its name.
    await panel
      .getByRole("tab", { name: new RegExp(`^${name}( \\d+)?$`) })
      .click();
  }
  await expect(panel).toBeVisible();
  return panel;
}

export async function runCommand(page: Page, name: string | RegExp) {
  await page.keyboard.press("Control+k");
  await page.getByRole("option", { name }).first().click();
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

// Exports as Word from the bar; resolves to the download.
export async function saveWord(page: Page) {
  await page.getByRole("button", { name: "Exportar", exact: true }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Exportar DOCX" }).click();
  return download;
}

// Every formatting and insertion control the format bar has no room for.
export const openTools = (page: Page) => openPanel(page, "Insertar y formato");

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
  await page.getByRole("button", { name: "Confirmar", exact: true }).click();
  await expect(rows).toHaveCount(before + 1);
}

export async function restoreVersion(page: Page, n: number) {
  await versionRow(page, n).click();
  await page.getByRole("button", { name: "Restaurar", exact: true }).click();
  await page.getByRole("button", { name: "Confirmar", exact: true }).click();
}
