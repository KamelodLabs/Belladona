import { test, expect } from "@playwright/test";
for (const width of [1440, 390]) {
  test(
    "Del buscador al párrafo y su comentario a " + width,
    async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/studio/doc0");
      const ed = page.locator(".sheet .tiptap");
      await expect(ed).toBeVisible();
      const original = await ed.innerText();
      if (width === 390)
        await page
          .getByRole("button", { name: "Buscar comandos y cláusulas" })
          .click();
      else await page.keyboard.press("Control+Shift+k");
      const field = page.getByLabel("Acción o cláusula");
      await field.fill("renovacion");
      await field.press("Enter");
      await expect(ed).toBeFocused();
      const open = async () => {
        if (width === 390)
          await page.getByRole("button", { name: "Índice del texto" }).click();
        await page
          .getByRole("button", { name: "Revisión por cláusulas" })
          .click();
      };
      await open();
      const modal = page.getByRole("dialog", {
        name: "Revisión por cláusulas",
      });
      await modal.getByRole("button", { name: /Importes/ }).click();
      await expect(modal.locator("mark")).toHaveText("12 %");
      await modal.getByText("Ir al párrafo").click();
      expect(
        await page.evaluate(() => window.getSelection()?.toString()),
      ).toContain("penalización del 12 %");
      await open();
      await modal.getByRole("button", { name: /Plazos/ }).click();
      await modal.getByRole("button", { name: /TERCERA.*aviso/ }).click();
      await expect(modal.locator("mark")).toHaveText("30 días");
      await modal.getByText("Comentar párrafo").click();
      const box = page.getByLabel("Nuevo comentario");
      await box.fill("Verificar plazo de aviso");
      await box.press("Control+Enter");
      await expect(page.locator(".thread")).toContainText(
        "Verificar plazo de aviso",
      );
      await expect(page.locator(".thread")).toContainText("renovación");
      expect(await ed.innerText()).toEqual(original);
    },
  );
}
