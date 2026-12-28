import { expect, test } from "@playwright/test";

test("buscar por datos del cliente solo muestra sus expedientes", async ({
  page,
}) => {
  await page.goto("/cases");
  const query = page.locator(".mx-search input");
  for (const value of [
    " CONTACTO0@example.test ",
    "EXP-2026/0418",
    "constructora del norte",
  ]) {
    await query.fill(value);
    await expect(page.locator("tbody a[data-row]")).toHaveCount(1);
    await expect(page.locator("tbody a[data-row]")).toHaveAttribute(
      "href",
      "/cases/exp0",
    );
  }
});

test("alta de cliente y expediente en un solo envío, incluso con doble envío", async ({
  page,
}) => {
  await page.goto("/cases");
  await page.getByRole("button", { name: "Nuevo expediente" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Nombre del expediente").fill("Recurso poniente");
  await dialog.getByRole("button", { name: "Crear cliente nuevo" }).click();
  await dialog.getByLabel("Contraparte").fill("Parte Contraria");
  const create = dialog.getByRole("button", { name: "Crear expediente" });
  await dialog.getByLabel("Nombre del cliente").fill("   ");
  await expect(create).toBeDisabled();
  await dialog.getByLabel("Nombre del cliente").fill("Cliente Poniente");
  await dialog.locator("form").evaluate((form: HTMLFormElement) => {
    form.requestSubmit();
    form.requestSubmit();
  });
  await expect(page.locator("h1")).toHaveText("Recurso poniente");
  await page.goto("/cases");
  await page.locator(".mx-search input").fill("Cliente Poniente");
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await page.goto("/cases?view=clients");
  await expect(page.locator(".mx-clients > tbody > tr")).toHaveCount(6);
});
