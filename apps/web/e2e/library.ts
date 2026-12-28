import { expect, type Page } from "@playwright/test";

type Files = Parameters<ReturnType<Page["locator"]>["setInputFiles"]>[0];

/** Picks files in Documentos and confirms where they go. */
export async function upload(page: Page, files: Files) {
  await page.locator("main input[type=file]").setInputFiles(files);
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Subir", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
}

export const docRow = (page: Page, name: string) =>
  page.locator(".dc-list tbody tr").filter({ hasText: name }).first();

/** Opens a document from the list into the reader or the editor. */
export async function openDoc(page: Page, name: string) {
  await docRow(page, name).locator(".dc-open").click();
  await page
    .locator(".dc-preview")
    .getByRole("button", { name: "Abrir", exact: true })
    .click();
}
