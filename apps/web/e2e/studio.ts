import { expect, type Page } from "@playwright/test";

// The Studio has one mode control, one outline and one tabbed inspector.
export async function setMode(
  page: Page,
  name: "Redactar" | "Revisar" | "Leer",
) {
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

// A toast sits over the top of the panel for at least ten seconds (design).
export async function dismissToast(page: Page) {
  const close = page.getByRole("button", { name: "Cerrar aviso" });
  if (await close.isVisible()) await close.click();
}

export async function openPanel(page: Page, tab: string) {
  const panel = inspector(page);
  if (!(await panel.isVisible()))
    await page.getByRole("button", { name: "Panel del documento" }).click();
  await expect(panel).toBeVisible();
  await dismissToast(page);
  // The comments tab carries its count as a badge in its name.
  await panel
    .getByRole("tab", { name: new RegExp(`^${tab}( \\d+)?$`) })
    .click();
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

// Review mode, then the tracked-changes switch of its toolbar.
export async function startTracking(page: Page) {
  await setMode(page, "Revisar");
  await page
    .getByRole("group", { name: "Herramientas de revisión" })
    .getByRole("button", { name: "Registrar cambios" })
    .click();
}

// Saves the document as Word from the delivery tab; resolves to the download.
export async function saveWord(page: Page) {
  await openPanel(page, "Entrega");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Guardar en Word" }).click();
  return download;
}
