import { expect, test } from "@playwright/test";

test("corregir el correo del cliente actualiza la búsqueda sin cambiar de expediente", async ({
  page,
}) => {
  await page.goto("/cases?view=clients");
  await page
    .getByRole("button", { name: /^Editar / })
    .nth(1)
    .click();
  await page
    .getByRole("dialog")
    .getByLabel("Correo")
    .fill("actualizado@example.test");
  await page.getByRole("dialog").getByText("Guardar").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.goto("/cases");
  const query = page.locator(".mx-search input");
  await query.fill("contacto1@example.test");
  await expect(page.locator("tbody tr")).toHaveCount(0);
  await query.fill("actualizado@example.test");
  await expect(page.locator("tbody a[data-row]")).toHaveAttribute(
    "href",
    "/cases/exp1",
  );
});
