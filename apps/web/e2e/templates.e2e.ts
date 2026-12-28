import { expect, test } from "@playwright/test";
import { insertField, openExport } from "./studio";

test("los campos pendientes impiden emitir el documento", async ({ page }) => {
  await page.goto("/studio/doc0");
  await insertField(page);
  await page.getByRole("option", { name: /RFC del cliente/ }).click();
  const dialog = await openExport(page);
  await expect(
    dialog.getByRole("button", { name: "Exportar DOCX" }),
  ).toBeDisabled();
  await expect(dialog).toContainText("1 campo vacío");
});
