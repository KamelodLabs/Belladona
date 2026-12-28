import { test, expect } from "@playwright/test";

test.use({ viewport: { width: 390, height: 844 } });
const banner = "Para editar, abre Galeeuz en una computadora";

test("en un teléfono el editor se abre como lectura, sin controles de edición", async ({
  page,
}) => {
  await page.goto("/studio/doc0");
  await expect(page.getByText(banner)).toBeVisible();
  await expect(page.locator("[contenteditable=true]")).toHaveCount(0);
  await expect(page.locator(".tiptap")).toHaveCount(0);
  await expect(page).toHaveURL(/\/library\?doc=doc0$/);
  await expect(
    page.getByRole("navigation", { name: "Principal" }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Comentarios" })).toBeVisible();
  // Going back leaves the document instead of bouncing into it again.
  await page.getByRole("button", { name: "Volver" }).click();
  await expect(page).toHaveURL(/\/library$/);
});

test("en un teléfono la comparación es un cambio a la vez y no exporta", async ({
  page,
}) => {
  await page.goto("/compare/doc0/doc0/0");
  await expect(page.getByRole("heading", { name: "Comparar" })).toBeVisible();
  await expect(page.getByText(banner)).toBeVisible();
  await expect(
    page.getByText(/→ v2 .* · en línea · solo lectura/),
  ).toBeVisible();
  await expect(page.locator(".dc-sheet del").first()).toBeVisible();
  const count = page.getByRole("button", { name: /^\d+ de \d+$/ });
  await expect(count).toHaveText("1 de 2");
  await page.getByRole("button", { name: "Siguiente" }).click();
  await expect(count).toHaveText("2 de 2");
  await page.getByRole("button", { name: "Anterior" }).click();
  await expect(count).toHaveText("1 de 2");
  await expect(
    page.getByRole("button", { name: "Exportar redline" }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Volver" }).click();
  await expect(page).toHaveURL(/\/library\?doc=doc0$/);
});
