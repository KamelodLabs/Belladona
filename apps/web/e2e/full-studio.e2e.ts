import { test, expect } from "@playwright/test";

test("los datos de la plantilla y la vista del borrador se corresponden", async ({
  page,
}) => {
  await page.goto("/templates");
  await page.getByRole("link", { name: /Escrito inicial/ }).click();
  const client = page.getByLabel("cliente", { exact: true });
  const occurrences = page.locator(
    ".assemblyPaper [data-reader-field=cliente]",
  );
  await occurrences.last().click();
  await expect(client).toBeFocused();
  await client.fill("Persona de prueba");
  await expect(occurrences).toHaveText([
    "Persona de prueba",
    "Persona de prueba",
  ]);
  await expect(page.locator(".assemblyProgress")).toContainText(
    "1 de 4 completos",
  );
});
