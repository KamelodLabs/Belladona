import { expect, test } from "@playwright/test";

test("a 1024 la vista previa cabe bajo la barra y deja ver sus acciones", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1024, height: 420 });
  await page.goto("/library");
  await page.locator(".dc-list tbody .dc-open").first().click();
  const panel = page.locator(".dc-preview");
  await expect(panel).toBeVisible();
  const box = (await panel.boundingBox())!;
  expect(Math.round(box.y)).toBe(52);
  await expect(
    page.getByRole("button", { name: "Preguntar al agente" }).last(),
  ).toBeInViewport({ ratio: 1 });
});
