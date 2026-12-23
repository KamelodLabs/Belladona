import { test, expect, type Page } from "@playwright/test";
import { openPanel, openTools } from "./studio";

async function insertClient(page: Page) {
  await openTools(page);
  await page.getByRole("button", { name: "Insertar", exact: true }).click();
  await page.getByRole("button", { name: "Campo", exact: true }).click();
  await page.locator(".tiptap").press("Enter");
  await expect(page.locator(".tiptap [data-field]")).toHaveCount(1);
}
async function paste(page: Page, html: string) {
  const editor = page.locator(".tiptap");
  await editor.click();
  await editor.press("Control+End");
  await editor.evaluate((el, html) => {
    const clipboardData = new DataTransfer();
    clipboardData.setData("text/html", html);
    el.dispatchEvent(
      new ClipboardEvent("paste", {
        bubbles: true,
        cancelable: true,
        clipboardData,
      }),
    );
  }, html);
}
test("pegar un campo toma el valor del documento de destino, nunca el de origen", async ({
  page,
}) => {
  await page.goto("/studio/doc0");
  await insertClient(page);
  const fields = page.locator(".tiptap [data-field]");
  const html = await fields.evaluate((el) => el.outerHTML);
  await paste(page, html);
  await expect(fields).toHaveText([
    "Constructora del Norte",
    "Constructora del Norte",
  ]);
  await page.goto("/studio/doc1");
  await paste(page, html);
  await expect(fields).toHaveAttribute("data-pending", "true");
  await expect(page.locator(".tiptap")).not.toContainText(
    "Constructora del Norte",
  );
  await expect(
    page.getByRole("button", { name: "Compartir", exact: true }),
  ).toBeDisabled();
  await fields.first().click();
  await page.getByLabel("Valor del campo").fill("Elena Morales");
  await page.getByText("Aplicar a todo el documento").click();
  await paste(page, html);
  await expect(fields).toHaveText(["Elena Morales", "Elena Morales"]);
});

test("una edición en otra pestaña invalida el campo abierto y el historial anterior", async ({
  page,
}) => {
  await page.goto("/studio/doc0");
  await insertClient(page);
  await page.locator(".tiptap [data-field]").click();
  await page.getByLabel("Valor del campo").fill("Edición pendiente");
  const other = await page.context().newPage();
  await other.goto("/studio/doc0");
  const editor = other.locator(".tiptap");
  await editor.click();
  await editor.press("Control+End");
  await editor.press("End");
  await other.keyboard.insertText("Actualización externa");
  await expect(page.locator(".tiptap")).toContainText("Actualización externa");
  await expect(page.getByText("Aplicar a todo el documento")).toHaveCount(0);
  await openTools(page);
  await page.getByLabel("Deshacer", { exact: true }).click();
  await page.reload();
  await expect(page.locator(".tiptap")).toContainText("Actualización externa");
  await expect(page.locator(".tiptap [data-field]")).toHaveText(
    "Constructora del Norte",
  );
});

test("el cambio de rol en otra pestaña cierra la propuesta y desactiva el editor", async ({
  page,
}) => {
  await page.goto("/studio/doc0");
  await page.locator(".tiptap").press("Control+j");
  const input = page.getByLabel("Instrucción de redacción");
  await input.fill("Escribe: Cambio no autorizado");
  await input.press("Control+Enter");
  await expect(page.getByText("Aplicar propuesta")).toBeVisible();
  const other = await page.context().newPage();
  await other.goto("/settings/firm");
  await other.getByLabel("Simular rol").selectOption("Lector");
  await other.getByText("Guardar preferencias").click();
  await expect(page.locator(".tiptap")).toHaveAttribute(
    "contenteditable",
    "false",
  );
  await expect(page.getByText("Aplicar propuesta")).toHaveCount(0);
  await openPanel(page, "Versiones");
  await page.locator(".ed-version-row").first().click();
  await expect(
    page.getByRole("button", { name: "Nombrar versión" }),
  ).toBeDisabled();
});
