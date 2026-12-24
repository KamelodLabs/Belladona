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
test("elegir fecha filtra sin abrir un registro ni arrastrar", async ({
  page,
}) => {
  await page.goto("/calendar");
  const dates = page.locator(".dateRail button");
  await dates.first().click();
  await expect(page.locator("main")).toContainText("Audiencia de herederos");
  await expect(page.locator("main")).not.toContainText(
    "Contestar vista sobre pericial",
  );
  await dates.nth(1).click();
  await expect(page.locator("main")).toContainText(
    "Contestar vista sobre pericial",
  );
  await expect(page.locator("dialog")).toHaveCount(0);
  await page.getByText("Quitar día").click();
  await expect(page.locator("main")).toContainText("Audiencia de herederos");
});
test("vista del destinatario previa al enlace, sin código ni contenido privado", async ({
  page,
}) => {
  await page.goto("/cases/exp0/summary?share=new");
  await page.getByRole("button", { name: "Crear enlace" }).click();
  const form = page.locator("dialog form");
  await form.locator(".checklist button").first().click();
  await form.locator("[name=pin]").fill("7319");
  await form.locator("[name=upload]").check();
  await form.locator("[name=request]").fill("Anexo firmado");
  await form.locator("[name=form]").selectOption({ label: "Datos del asunto" });
  await form.getByText("Vista del cliente antes de compartir").click();
  const preview = form.locator(".clientProof");
  await expect(preview).toContainText("Anexo firmado");
  await expect(preview).toContainText("¿Qué sucedió?");
  await expect(preview).not.toContainText("7319");
  await expect(preview.locator("details")).toHaveCount(1);
  await form.locator("[name=recipient]").fill("Persona de prueba");
  await expect(preview).toHaveCount(0);
});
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
