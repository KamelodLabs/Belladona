import { test, expect, type Page } from "@playwright/test";
const press = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true }).first().click();
test(
  "expediente conserva búsqueda, edición de etapa y Escape",
  { tag: "@desktop" },
  async ({ page: p }) => {
    await p.goto("/cases");
    const q = p.locator(".mx-search input");
    await q.fill("amparo");
    const stage = p.getByRole("button", { name: /^Etapa de Amparo/ });
    await stage.click();
    await p.getByRole("menuitemradio", { name: "Sentencia" }).click();
    await press(p, "Confirmar");
    await expect(stage).toContainText("Sentencia");
    await p.locator("tbody a[data-row]").click();
    await p.locator(".ui-crumbs a").click();
    await expect(q).toHaveValue("amparo");
    await q.press("Escape");
    await expect(p.locator("tbody tr")).toHaveCount(5);
  },
);
test("alta rápida en expediente hereda el contexto", async ({ page: p }) => {
  await p.goto("/cases/exp0/agenda");
  await press(p, "Nuevo plazo o tarea");
  await expect(
    p.locator(".ag-create").getByLabel("Expediente", { exact: true }),
  ).toHaveValue("exp0");
});
test("Documentos sustituye la búsqueda por la selección y permite recuperar", async ({
  page: p,
}) => {
  await p.goto("/library");
  const item = p.locator(".dc-list tbody input").first();
  const search = p.getByLabel("Buscar por nombre o contenido");
  await expect(item).toBeVisible();
  const count = await p.locator(".dc-list tbody tr").count();
  await item.check({ force: true });
  await expect(p.getByText("1 seleccionado")).toBeVisible();
  await expect(search).toHaveCount(0);
  await p.getByRole("button", { name: "Quitar selección" }).click();
  await expect(search).toBeVisible();
  await item.check({ force: true });
  await press(p, "Eliminar");
  await press(p, "Mover a la papelera");
  await expect(p.locator(".dc-list tbody tr")).toHaveCount(count - 1);
  await p.getByRole("link", { name: "Papelera" }).click();
  await press(p, "Restaurar");
  await p.getByRole("link", { name: "Documentos", exact: true }).click();
  await expect(p.locator(".dc-list tbody tr")).toHaveCount(count);
});
test("las pestañas activas quedan a la vista en pantallas estrechas", async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 360, height: 780 });
  for (const url of ["/cases/exp0/activity"]) {
    await p.goto(url);
    const tab = p.locator("main .tabs a[aria-current=page]").first();
    await expect(tab).toBeInViewport({ ratio: 0.95 });
  }
});
