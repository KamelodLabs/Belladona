import { expect, test } from "@playwright/test";

test("buscar por datos del cliente solo muestra sus expedientes", async ({
  page,
}) => {
  await page.goto("/cases");
  const query = page.getByPlaceholder("Buscar expediente");
  for (const value of [
    " CONTACTO0@example.test ",
    "EXP-2026/0418",
    "constructora del norte",
  ]) {
    await query.fill(value);
    await expect(page.locator("tbody a.start")).toHaveCount(1);
    await expect(page.locator("tbody a.start")).toHaveAttribute(
      "href",
      "/cases/exp0",
    );
  }
});

test("cambiar de cliente conserva el borrador sin crear contactos ocultos", async ({
  page,
}) => {
  await page.goto("/clients/cli0");
  const create = page.getByRole("button", { name: "Nuevo expediente" });
  await create.click();
  const dialog = page.getByRole("dialog");
  const client = dialog.locator("select[name=client]");
  await expect(client).toHaveValue("cli0");
  await client.selectOption({ label: "Registrar nuevo cliente" });
  const name = dialog.getByLabel("Nombre del cliente");
  await name.fill("Borrador de prueba");
  await client.selectOption("cli1");
  await expect(name).toBeHidden();
  await client.selectOption({ label: "Registrar nuevo cliente" });
  await expect(name).toHaveValue("Borrador de prueba");
  await dialog.getByText("Cancelar").click();
  await create.click();
  await expect(client).toHaveValue("cli0");
  await client.selectOption({ label: "Registrar nuevo cliente" });
  await expect(name).toHaveValue("");
  await name.fill("Borrador de prueba");
  await client.selectOption("cli1");
  await dialog.getByLabel("Asunto").fill("Recurso sur");
  await dialog.getByRole("button", { name: "Crear", exact: true }).click();
  await expect(page.locator("h1")).toHaveText("Recurso sur");
  await page.goto("/cases");
  const row = page.locator("tbody tr").filter({ hasText: "Recurso sur" });
  await expect(row).toContainText("Elena Morales");
  await page.goto("/clients");
  await expect(page.locator("tbody tr")).toHaveCount(5);
});

test("alta de cliente y expediente en un solo envío, incluso con doble envío", async ({
  page,
}) => {
  await page.goto("/cases");
  await page.getByRole("button", { name: "Nuevo expediente" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Asunto").fill("Recurso poniente");
  await dialog
    .locator("select[name=client]")
    .selectOption({ label: "Registrar nuevo cliente" });
  await dialog.getByLabel("Nombre del cliente").fill("   ");
  await dialog.getByRole("button", { name: "Crear", exact: true }).click();
  await expect(dialog).toBeVisible();
  await dialog.getByLabel("Nombre del cliente").fill("Cliente Poniente");
  await dialog.getByLabel("Teléfono").fill("+52 (55) 1234-5678");
  await dialog.locator("form").evaluate((form: HTMLFormElement) => {
    form.requestSubmit();
    form.requestSubmit();
  });
  await expect(page.locator("h1")).toHaveText("Recurso poniente");
  await page.goto("/cases");
  await page.getByPlaceholder("Buscar expediente").fill("5512345678");
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await expect(page.locator("tbody tr")).toContainText("Cliente Poniente");
  await page.goto("/clients");
  await expect(page.locator("tbody tr")).toHaveCount(6);
});
