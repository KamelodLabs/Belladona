import { test, expect } from "@playwright/test";
import { openPanel } from "./studio";

test("en el editor los atajos Alt no navegan y Esc cierra solo la capa superior", async ({
  page,
}) => {
  await page.goto("/studio/doc0");
  const editor = page.locator(".sheet .tiptap");
  await editor.press("Control+End");
  for (const key of ["Alt+n", "Alt+u", "Alt+p"]) await page.keyboard.press(key);
  await expect(page).toHaveURL(/studio\/doc0$/);
  await expect(page.getByRole("dialog")).toHaveCount(0);

  const panel = await openPanel(page, "Versiones");
  await page.getByRole("button", { name: "Formato del documento" }).click();
  const dialog = page.getByRole("dialog", { name: "Formato del documento" });
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(panel).toBeVisible();
});

test("Esc cierra el panel o suelta la selección", async ({ page }) => {
  await page.goto("/studio/doc0");
  const editor = page.locator(".sheet .tiptap");
  const bubble = page.getByRole("group", { name: "Formato de selección" });
  await editor.locator("p").first().click({ clickCount: 3 });
  await expect(bubble).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(bubble).toBeHidden();
  const panel = await openPanel(page, "Comentarios");
  await panel.getByRole("tab", { name: /^Comentarios/ }).focus();
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();
});
