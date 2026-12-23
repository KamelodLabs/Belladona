import { test, expect } from "@playwright/test";
import { setMode, openTools } from "./studio";

test("arroba respeta el correo e inserta el cliente con teclado", async ({
  page,
}) => {
  await page.goto("/studio/doc0");
  const editor = page.locator(".tiptap");
  await editor.click();
  await page.keyboard.press("Control+End");
  await page.keyboard.type(" mail@example.test @");
  const choices = page.getByRole("listbox", { name: "Campos disponibles" });
  await expect(editor).toBeFocused();
  await expect(choices).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.keyboard.type("clien");
  await expect(editor).toContainText("mail@example.test @clien");
  await page.keyboard.press("ArrowDown");
  await expect(choices.getByRole("option").nth(1)).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Enter");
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
  const add = page.getByRole("button", { name: "Insertar", exact: true });
  await openTools(page);
  await add.click();
  await page.getByRole("button", { name: "Campo", exact: true }).click();
  await page.getByRole("option", { name: /Crear campo/ }).click();
  await page.getByLabel("Nombre del campo").fill("Honorarios");
  await page.getByLabel("Tipo de campo").selectOption("currency");
  await page.getByLabel("Valor del campo").fill("1234");
  await page.getByRole("form").getByText("Insertar", { exact: true }).click();
  await openTools(page);
  await add.click();
  await page.getByRole("button", { name: "Campo", exact: true }).click();
  await page.getByRole("option", { name: /Honorarios/ }).click();
  const chips = page.locator(".tiptap [data-field]");
  await expect(chips).toHaveText(["$1,234.00", "$1,234.00"]);
  await page.getByRole("button", { name: "Cerrar panel" }).click();
  await chips.first().click();
  const value = page.getByLabel("Valor del campo");
  await value.fill("1.345");
  await page.getByText("Aplicar a todo el documento").click();
  await expect(page.getByRole("form").getByRole("alert")).toBeVisible();
  await value.fill("940.5");
  await page.getByText("Aplicar a todo el documento").click();
  await expect(chips).toHaveText(["$940.50", "$940.50"]);
  await openTools(page);
  await page.getByRole("button", { name: "Deshacer", exact: true }).click();
  await expect(chips).toHaveText(["$1,234.00", "$1,234.00"]);
  await page.reload();
  await setMode(page, "Leer");
  await chips.first().click();
  await expect(page.getByLabel("Valor del campo")).toHaveCount(0);
});

test("arroba literal, espacio y cancelación no modifican la prosa", async ({
  page,
}) => {
  await page.goto("/studio/doc0");
  const editor = page.locator(".tiptap");
  await editor.click();
  await editor.press("Control+End");
  await page.keyboard.type(" correo@ejemplo.test");
  const list = page.getByRole("listbox", { name: "Campos disponibles" });
  await expect(list).toHaveCount(0);
  await page.keyboard.type(" @literal");
  await expect(list).toBeVisible();
  await editor.press("Escape");
  await expect(list).toHaveCount(0);
  await page.keyboard.type("es");
  await expect(list).toHaveCount(0);
  await page.keyboard.type(" @ ");
  await expect(list).toHaveCount(0);
  await expect(editor).toContainText("correo@ejemplo.test @literales @");
  await page.keyboard.type("@Folio");
  await editor.press("Enter");
  await expect(editor.locator("[data-field]")).toHaveCount(1);
  await editor.press("Control+z");
  await expect(editor).toContainText("@Folio");
  await expect(editor.locator("[data-field]")).toHaveCount(0);
});

test.describe("sugerencias táctiles", () => {
  test.use({ hasTouch: true, viewport: { width: 360, height: 600 } });
  test("los resultados siguen al cursor y se aceptan sin diálogo", async ({
    page,
  }) => {
    await page.goto("/studio/doc0");
    const editor = page.locator(".tiptap");
    await editor.tap();
    await editor.press("Control+a");
    await page.keyboard.insertText("Texto de prueba ".repeat(36) + " @cli");
    const list = page.getByRole("listbox", { name: "Campos disponibles" });
    await expect(list).toBeVisible();
    await expect(editor).toBeFocused();
    const box = page.locator(".fieldPanel");
    await expect(box).toBeInViewport({ ratio: 1 });
    const canvas = page.locator(".canvas");
    const initial = (await box.boundingBox())!;
    await canvas.evaluate((el) => {
      el.scrollTop += 28;
    });
    await expect
      .poll(async () => (await box.boundingBox())!.y)
      .not.toEqual(initial.y);
    await expect(box).toBeInViewport({ ratio: 1 });
    await editor.dispatchEvent("keydown", { key: "Enter", isComposing: true });
    await expect(editor.locator("[data-field]")).toHaveCount(0);
    await expect(list).toBeVisible();
    await list.getByRole("option").first().tap();
    await expect(editor.locator("[data-field]")).toHaveText(
      "Constructora del Norte",
    );
    await expect(editor).not.toContainText("@cli");
    await page.keyboard.type(" @Honorarios");
    await page.keyboard.press("Enter");
    await expect(page.getByLabel("Nombre del campo")).toHaveValue("Honorarios");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(box).toBeInViewport({ ratio: 1 });
    await page.getByLabel("Nombre del campo").press("Escape");
    await expect(editor).toBeFocused();
    await expect(editor).toContainText("@Honorarios");
  });
});
