import { test, expect } from "@playwright/test";

test("preguntar al agente lleva lo seleccionado al compositor como cita", async ({
  page,
}) => {
  await page.goto("/studio/doc0");
  const clause = page.locator(".tiptap h2").first();
  await clause.click();
  await page.keyboard.press("Home");
  await page.keyboard.press("Shift+End");
  const selected = (await clause.textContent())!;
  await page
    .getByRole("button", { name: "Preguntar al agente", exact: true })
    .click();
  const composer = page.locator(".ed-chat textarea, .ed-agent textarea");
  await expect(composer).toHaveValue("«" + selected + "»\n\n");
  await expect(composer).toBeFocused();
});
