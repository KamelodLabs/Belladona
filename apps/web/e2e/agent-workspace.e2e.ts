import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
for (const width of [390, 1440]) {
  test("el agente abre sin paneles de tareas " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/");
    await expect(page.getByLabel("Consulta", { exact: true })).toBeInViewport();
    await expect(page.locator(".agHome")).toContainText("Prueba con");
    await expect(page.locator("main")).not.toContainText(
      "Audiencia de herederos",
    );
    await expect(
      page.getByRole("link", { name: "Agente", exact: true }),
    ).toHaveAttribute("href", "/assistant");
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    const { violations } = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    expect(violations.map((v) => [v.id, v.nodes[0].target])).toEqual([]);
  });
}
test("buscar un documento por su contenido y contrastarlo en el lector", async ({
  page,
}) => {
  await page.goto("/library");
  await page
    .getByLabel("Buscar por nombre o contenido")
    .fill("convenio escrito");
  const passage = page.locator(".dc-passage").first();
  await expect(passage).toContainText(/convenio escrito/i);
  await passage.getByRole("button").click();
  await expect(page).toHaveURL(/read\//);
  await expect(page.locator("main")).toContainText("convenio escrito");
});
