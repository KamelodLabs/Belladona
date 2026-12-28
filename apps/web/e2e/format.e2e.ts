import { test, expect } from "@playwright/test";

test("cambiar la numeración renumera tras la vista previa y queda una versión", async ({
  page,
}) => {
  await page.goto("/studio/doc0");
  await page.locator(".tiptap").waitFor();
  await page.getByRole("button", { name: "Formato del documento" }).click();
  const dialog = page.getByRole("dialog", { name: "Formato del documento" });
  await dialog
    .getByRole("button", { name: /Convención de numeración/ })
    .click();
  await dialog.getByText("Decimal", { exact: true }).click();
  await dialog.getByRole("button", { name: "Ver vista previa" }).click();
  await expect(dialog.locator("li").first()).toHaveText("PRIMERA. → 1.");
  // Nothing moved while it was only a preview.
  await expect(page.locator(".tiptap")).toContainText("PRIMERA. Objeto");
  await dialog.getByRole("button", { name: "Aplicar" }).click();
  await expect(page.locator(".tiptap")).toContainText("1. Objeto");
  await expect(page.locator(".tiptap")).not.toContainText("PRIMERA.");
  await page.reload();
  await expect(page.locator(".tiptap")).toContainText("6. Firma");
});

test("mientras hay seguimiento el formato no se puede cambiar", async ({
  page,
}) => {
  await page.goto("/studio/doc0");
  await page.locator(".tiptap").waitFor();
  await page.getByRole("button", { name: "Sugerir", exact: true }).click();
  await page.getByRole("button", { name: "Formato del documento" }).click();
  await expect(
    page.getByRole("button", { name: "Ver vista previa" }),
  ).toBeDisabled();
});
