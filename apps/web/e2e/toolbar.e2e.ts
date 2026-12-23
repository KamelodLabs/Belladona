import { openTools } from "./studio";
import { test, expect } from "@playwright/test";

test("seleccionar una tabla con flechas, cancelar y editar solo dentro de la tabla", async ({
  page,
}) => {
  await page.goto("/studio/doc0");
  const editor = page.locator(".sheet .tiptap");
  await openTools(page);
  await editor.press("Control+End");
  const insert = page.getByRole("button", { name: "Insertar", exact: true });
  const menu = page.getByRole("group", { name: "Insertar", exact: true });
  const table = menu.getByRole("button", { name: "Tabla", exact: true });
  await insert.press("Enter");
  await expect(menu).toBeVisible();
  if (process.env.STUDIO_SCREENSHOTS === "1")
    await page.screenshot({
      animations: "disabled",
      path: ".cache/legal-insert.png",
    });
  await expect(page.locator("select[aria-label=Insertar]")).toHaveCount(0);
  await expect(menu.getByText("Referencias jurídicas")).toBeVisible();
  await table.press("Enter");
  await expect(
    menu.getByRole("button", { name: "1 fila, 1 columna", exact: true }),
  ).toBeFocused();
  // A native popover can deliver its queued toggle after the grid took focus.
  await menu.evaluate((popup) =>
    popup.dispatchEvent(
      new ToggleEvent("toggle", { oldState: "closed", newState: "open" }),
    ),
  );
  await expect(
    menu.getByRole("button", { name: "1 fila, 1 columna", exact: true }),
  ).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(editor.locator("table")).toHaveCount(0);
  await expect(insert).toBeFocused();
  await insert.press("Enter");
  await table.press("Enter");
  for (const key of ["ArrowDown", "ArrowRight", "ArrowRight", "ArrowRight"])
    await page.keyboard.press(key);
  await expect(
    menu.getByRole("button", { name: "2 filas, 4 columnas" }),
  ).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(editor.locator("tr")).toHaveCount(2);
  await expect(editor.locator("td")).toHaveCount(8);
  await expect(editor).toBeFocused();
  const options = page.getByRole("button", { name: "Editar tabla" });
  await options.click();
  await page.getByRole("button", { name: "Añadir fila" }).click();
  await expect(editor.locator("tr")).toHaveCount(3);
  await options.click();
  await page.getByRole("button", { name: "Eliminar tabla" }).click();
  await expect(editor.locator("table")).toHaveCount(0);
  await expect(options).toHaveCount(0);
  await page.getByLabel("Deshacer", { exact: true }).click();
  await expect(editor.locator("tr")).toHaveCount(3);
});
test("las herramientas de texto respetan la selección y reúnen las marcas de texto en un solo menú", async ({
  page,
}) => {
  await page.goto("/studio/doc0");
  const editor = page.locator(".sheet .tiptap");
  await openTools(page);
  await editor.locator("h1").dblclick({ position: { x: 36, y: 16 } });
  await page
    .getByLabel("Más herramientas de texto", { exact: true })
    .first()
    .click();
  const tools = page.locator(".editorMenu:popover-open");
  if (process.env.STUDIO_SCREENSHOTS === "1")
    await page.screenshot({
      animations: "disabled",
      path: ".cache/legal-format.png",
    });
  await expect(tools.getByRole("button", { name: "Negrita" })).toHaveCount(1);
  await tools.getByRole("button", { name: "Tachado" }).click();
  await expect(editor.locator("s")).toContainText("Contrato");
  await expect(editor).toBeFocused();
});
test.describe("insertar con el dedo", () => {
  test.use({ hasTouch: true, viewport: { width: 360, height: 720 } });
  test("tabla de tamaño personalizado y referencia jurídica", async ({
    page,
  }) => {
    await page.goto("/studio/doc0");
    const editor = page.locator(".sheet .tiptap");
    await openTools(page);
    await editor.press("Control+End");
    const insert = page.getByRole("button", { name: "Insertar", exact: true });
    await insert.tap();
    await page.getByRole("button", { name: "Cita jurídica" }).tap();
    await page.getByRole("dialog").getByRole("textbox").fill("Artículo 1");
    await page.getByRole("dialog").getByText("Guardar").tap();
    await expect(editor.locator('[data-reference="legalCitation"]')).toHaveText(
      "Artículo 1",
    );
    await insert.tap();
    await page.getByRole("button", { name: "Tabla", exact: true }).tap();
    const picker = page.locator(".editorMenu:popover-open");
    if (process.env.STUDIO_SCREENSHOTS === "1")
      await page.screenshot({
        animations: "disabled",
        path: ".cache/legal-table.png",
      });
    await expect(picker).toBeInViewport({ ratio: 1 });
    expect(await picker.evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(
      true,
    );
    await picker.getByRole("spinbutton", { name: "Filas" }).fill("7");
    await picker.getByRole("spinbutton", { name: "Columnas" }).fill("2");
    await picker.getByRole("button", { name: "Insertar tabla" }).tap();
    await expect(editor.locator("tr")).toHaveCount(7);
    await expect(editor.locator("td")).toHaveCount(14);
  });
});
