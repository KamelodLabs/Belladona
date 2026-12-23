import { expect, test, type Page } from "@playwright/test";
import { openPanel, setMode } from "./studio";

const mode = (page: Page, name: string) =>
  page
    .getByRole("group", { name: "Modo", exact: true })
    .getByRole("button", { name, exact: true });

async function suggest(page: Page) {
  await page.goto("/studio/doc0");
  const editor = page.locator(".sheet .tiptap");
  await editor.waitFor();
  await setMode(page, "Sugerir");
  await editor.press("Control+End");
  await page.keyboard.type(" SIN MARCA");
  return editor;
}

test("con cambios sin marcar no se exporta", async ({ page }) => {
  await suggest(page);
  await page.getByRole("button", { name: "Exportar", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText(
    "Resuelve los cambios en seguimiento antes de continuar.",
  );
  await expect(
    dialog.getByRole("button", { name: "Exportar DOCX" }),
  ).toBeDisabled();
});

test("Sugerir dura lo que dura el seguimiento", async ({ page }) => {
  const editor = await suggest(page);
  // It cannot be left while changes are unresolved.
  await setMode(page, "Editar");
  await expect(mode(page, "Sugerir")).toHaveAttribute("aria-pressed", "true");
  await setMode(page, "Leer");
  await setMode(page, "Sugerir");
  await expect(mode(page, "Sugerir")).toHaveAttribute("aria-pressed", "true");
  const panel = await openPanel(page, "Cambios");
  await panel.getByRole("button", { name: "Rechazar todos" }).click();
  await expect(mode(page, "Editar")).toHaveAttribute("aria-pressed", "true");
  await expect(editor).not.toContainText("SIN MARCA");
});
