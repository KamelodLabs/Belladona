import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { strFromU8, unzipSync } from "fflate";
import { openTools, documentMenu, openExport } from "./studio";

test("plantilla reutilizable, borradores separados y exportación con valores finales", async ({
  page,
}) => {
  await page.goto("/studio/doc0");
  const editor = page.locator(".tiptap");
  await editor.click();
  await page.keyboard.press("Control+a");
  await page.keyboard.type("Convenio para @");
  await page.locator(".tiptap").press("Enter");
  await openTools(page);
  await page.getByRole("button", { name: "Insertar", exact: true }).click();
  await page.getByRole("button", { name: "Campo", exact: true }).click();
  await page.getByRole("option", { name: /Crear campo/ }).click();
  await page.getByLabel("Nombre del campo").fill("Honorarios");
  await page.getByLabel("Tipo de campo").selectOption("currency");
  await page.getByLabel("Valor del campo").fill("111");
  await page.getByRole("form").getByText("Insertar", { exact: true }).click();
  await documentMenu(page, "Guardar como plantilla");
  await page.getByRole("dialog").getByRole("textbox").fill("Convenio base");
  await page.getByRole("dialog").getByText("Guardar", { exact: true }).click();
  await expect(editor).toContainText("$111.00");
  await page.goto("/templates");
  await page.getByRole("link", { name: "Convenio base" }).click();
  const template = page.url();
  await page.getByRole("button", { name: "Exportar", exact: true }).click();
  const advanced = page.locator(".editorMenu:popover-open");
  await expect(advanced.getByRole("button", { name: /json/i })).toHaveCount(0);
  await advanced.locator("summary").click();
  const exported = page.waitForEvent("download");
  await advanced.getByText("Copia editable (.json)").click();
  expect(await readFile(await (await exported).path(), "utf8")).not.toContain(
    '"value":"111"',
  );

  const scope = page.locator("section select").first();
  const amount = page.getByLabel("Honorarios", { exact: true });
  await scope.selectOption("exp0");
  await expect(amount).toHaveValue("");
  await amount.fill("222");
  await scope.selectOption("exp1");
  await expect(amount).toHaveValue("");
  await amount.fill("333");
  await scope.selectOption("exp0");
  await expect(amount).toHaveValue("222");
  await page.getByText("Preparar borrador").click();
  await expect(editor).toContainText("Constructora del Norte");
  await expect(editor).toContainText("$222.00");
  const first = page.url();
  await page.goto(template);
  await scope.selectOption("exp1");
  await amount.fill("444");
  await page.getByText("Preparar borrador").click();
  await expect(editor).toContainText("Elena Morales");
  await expect(editor).not.toContainText("Constructora");
  await expect(editor).toContainText("$444.00");
  for (const format of ["Texto", "Word"]) {
    const downloaded = page.waitForEvent("download");
    if (format === "Texto") await documentMenu(page, "Descargar como texto");
    else {
      const dialog = await openExport(page);
      await dialog.getByRole("button", { name: "Exportar DOCX" }).click();
    }
    const data = await readFile(await (await downloaded).path());
    const text =
      format === "Texto"
        ? data.toString()
        : strFromU8(unzipSync(data)["word/document.xml"]);
    expect(text).toContain("$444.00");
    expect(text).not.toContain("{{");
  }
  await page.goto(first);
  await expect(editor).toContainText("$222.00");
  await page.goto("/studio/doc0");
  await expect(editor).toContainText("$111.00");
});

test("los campos pendientes permiten guardar JSON pero no emitir el documento", async ({
  page,
}) => {
  await page.goto("/studio/doc0");
  await openTools(page);
  await page.getByRole("button", { name: "Insertar", exact: true }).click();
  await page.getByRole("button", { name: "Campo", exact: true }).click();
  await page.getByRole("option", { name: /RFC del cliente/ }).click();
  const dialog = await openExport(page);
  await expect(
    dialog.getByRole("button", { name: "Exportar DOCX" }),
  ).toBeDisabled();
  await expect(dialog).toContainText("1 campo vacío");
  await page.keyboard.press("Escape");
  await page
    .getByRole("button", { name: "Más opciones del documento" })
    .click();
  await expect(
    page.getByRole("menuitem", { name: "Descargar como texto" }),
  ).toBeDisabled();
  const download = page.waitForEvent("download");
  await page.getByRole("menuitem", { name: "Copia editable (.json)" }).click();
  expect((await download).suggestedFilename()).toMatch(/\.json$/);
});
