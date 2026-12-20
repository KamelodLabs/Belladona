import { expect, test } from "@playwright/test";
import { dataKey, type DB } from "../src/features/overview/model";

test("una actualización externa excluye la fila oculta del lote y de deshacer", async ({
  page,
}) => {
  await page.goto("/cases");
  await page
    .getByRole("combobox", { name: "Etapa", exact: true })
    .selectOption("En revisión");
  await page.getByLabel("Seleccionar todos").check();
  const other = await page.context().newPage();
  await other.goto("/cases");
  await other
    .getByLabel("Etapa de Arrendamiento comercial")
    .selectOption("Sentencia");
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await expect(page.getByText("1 seleccionado", { exact: true })).toBeVisible();
  await page.getByText("Marcar favoritos").click();
  await page.getByText("Restablecer").click();
  await page.getByLabel("Seleccionar Contrato de suministro").check();
  await page.getByLabel("Seleccionar Sucesión intestamentaria").check();
  await page.getByText("Marcar favoritos").click();
  const favorites = () =>
    page.evaluate((key) => {
      const db: DB = JSON.parse(localStorage.getItem(key)!);
      return db.items
        .filter((d) => d.kind === "case" && d.star)
        .map((d) => d.id)
        .sort();
    }, dataKey);
  expect(await favorites()).toEqual(["exp0", "exp1"]);
  await page.getByText("Deshacer").click();
  expect(await favorites()).toEqual(["exp0"]);
});

test("móvil: un cambio de etapa no oculta el filtro activo y se puede deshacer", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/cases");
  const stage = page.getByRole("combobox", { name: "Etapa", exact: true });
  await stage.selectOption("Pruebas");
  const control = page.getByLabel("Etapa de Amparo indirecto");
  await control.selectOption("Sentencia");
  await expect(page.locator("tbody tr")).toHaveCount(0);
  await expect(stage).toHaveValue("Pruebas");
  await page.getByText("Deshacer").click();
  await expect(control).toHaveValue("Pruebas");
  await page.locator("tbody a.start").press("Enter");
  await expect(page.locator("h1")).toHaveText("Amparo indirecto");
  await page.getByRole("link", { name: "Actividad", exact: true }).click();
  await expect(
    page.getByText(/Cambio de etapa deshecho · Amparo/),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: /Etapa actualizada · Amparo/ }),
  ).toHaveCount(0);
  await page.locator(".crumb a").click();
  await expect(stage).toHaveValue("Pruebas");
});

test("corregir el correo del cliente actualiza la búsqueda sin cambiar de expediente", async ({
  page,
}) => {
  await page.goto("/clients/cli1");
  await page.getByRole("button", { name: "Editar", exact: true }).click();
  await page
    .getByRole("dialog")
    .getByLabel("Correo")
    .fill("actualizado@example.test");
  await page.getByRole("dialog").getByText("Guardar").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.goto("/cases");
  const query = page.getByPlaceholder("Buscar expediente");
  await query.fill("contacto1@example.test");
  await expect(page.locator("tbody tr")).toHaveCount(0);
  await query.fill("actualizado@example.test");
  await expect(page.locator("tbody a.start")).toHaveAttribute(
    "href",
    "/cases/exp1",
  );
});

test("cancelar el reemplazo de una vista conserva la búsqueda anterior", async ({
  page,
}) => {
  await page.goto("/cases");
  const query = page.getByPlaceholder("Buscar expediente");
  for (const search of ["Amparo", "Contrato"]) {
    await query.fill(search);
    await page.getByText("Guardar vista").click();
    await page.getByLabel("Contenido").fill("Prioridad");
    await page.getByRole("dialog").getByText("Guardar").click();
  }
  await page.getByRole("dialog").getByText("Cancelar").click();
  await page.reload();
  await page.getByRole("button", { name: "Prioridad" }).click();
  await expect(query).toHaveValue("Amparo");
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await page.locator("tbody td[data-caption=Vencimiento] button").click();
  await expect(page.locator("dialog input[name=name]")).toHaveValue(
    "Presentar alegatos",
  );
});
