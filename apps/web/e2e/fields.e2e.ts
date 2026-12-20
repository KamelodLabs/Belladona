import { test, expect } from "@playwright/test";

test("arroba respeta el correo e inserta el cliente con teclado", async ({
  page,
}) => {
  await page.goto("/studio/doc0");
  const editor = page.locator(".tiptap");
  await editor.click();
  await page.keyboard.press("Control+End");
  await page.keyboard.type(" mail@example.test @");
  const find = page.getByRole("combobox", { name: "Buscar campo" });
  await expect(find).toBeFocused();
  await find.fill("cliente");
  await find.press("Enter");
  await expect(editor).toContainText(
    "mail@example.test Constructora del Norte",
  );
  await expect(editor.locator("[data-field]")).toHaveCount(1);
  await page.reload();
  await expect(editor.locator("[data-field]")).toHaveText(
    "Constructora del Norte",
  );
});

test("móvil: editar moneda valida y actualiza todas las apariciones en una operación", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/studio/doc0");
  const add = page.getByRole("button", { name: "Insertar campo", exact: true });
  await add.click();
  await page.getByRole("button", { name: "Crear campo" }).click();
  await page.getByLabel("Nombre del campo").fill("Honorarios");
  await page.getByLabel("Tipo de campo").selectOption("currency");
  await page.getByLabel("Valor del campo").fill("1234");
  await page.getByRole("dialog").getByText("Insertar", { exact: true }).click();
  await add.click();
  await page.getByRole("option", { name: /Honorarios/ }).click();
  const chips = page.locator(".tiptap [data-field]");
  await expect(chips).toHaveText(["$1,234.00", "$1,234.00"]);
  await chips.first().click();
  const value = page.getByLabel("Valor del campo");
  await value.fill("1.345");
  await page.getByText("Aplicar a todo el documento").click();
  await expect(page.getByRole("dialog").getByRole("alert")).toBeVisible();
  await value.fill("940.5");
  await page.getByText("Aplicar a todo el documento").click();
  await expect(chips).toHaveText(["$940.50", "$940.50"]);
  await page.getByRole("button", { name: "Deshacer", exact: true }).click();
  await expect(chips).toHaveText(["$1,234.00", "$1,234.00"]);
  await page.reload();
  await page.getByRole("button", { name: "Revisar", exact: true }).click();
  await page.getByLabel("Modo de edición").selectOption("Lectura");
  await chips.first().click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});
