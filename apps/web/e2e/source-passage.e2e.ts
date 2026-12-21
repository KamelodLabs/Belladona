import { expect, test } from "@playwright/test";
for (const width of [1440, 390]) {
  test(
    "comparar el anexo del expediente sin copiar a mano a " + width,
    async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/studio/doc0");
      const ed = page.locator(".sheet .tiptap");
      const line = ed.locator("p").filter({ hasText: "La renovación será" });
      await line.click({ clickCount: 3 });
      const original = await line.innerText();
      await page
        .getByRole("button", { name: "Herramientas del documento" })
        .click();
      const menu = page.getByRole("group", {
        name: "Herramientas del documento",
      });
      await menu
        .getByRole("button", { name: /Comparar selección con anexo/ })
        .click();
      const source = page.getByLabel("Fuente del expediente");
      await expect(source).toBeVisible();
      await expect(source).not.toContainText("Contrato de suministro");
      await expect(source).not.toContainText("Sucesión");
      await source.selectOption({ label: "Anexo de condiciones.docx" });
      const term = page.getByLabel("Buscar pasaje en la fuente");
      await term.fill("inexistente");
      await expect(
        page.getByText("Sin coincidencias en esta fuente."),
      ).toBeVisible();
      await term.fill("convenio renovacion");
      await page
        .getByRole("button", { name: /Renovación por convenio escrito/ })
        .click();
      await expect(page.locator(".citationOrigin")).toContainText(
        "Anexo de condiciones.docx · línea 4",
      );
      await expect(page.locator(".revisionChoice")).toHaveCount(1);
      await expect(line).toHaveText(original);
      await expect(
        page.getByRole("textbox", { name: "Propuesta", exact: true }),
      ).toHaveValue("Renovación por convenio escrito.");
      await page.getByRole("button", { name: "Aplicar propuesta" }).click();
      await expect(ed).toContainText("Renovación por convenio escrito.");
      await ed.press("Control+z");
      await expect(page.locator(".revisionChoice")).toHaveCount(0);
      await expect(line).toHaveText(original);
    },
  );
}
