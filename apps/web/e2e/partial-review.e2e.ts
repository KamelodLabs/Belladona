import { test, expect, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { unzipSync, strFromU8 } from "fflate";
const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
async function propose(page: Page, target: string) {
  await page.keyboard.press("Control+j");
  const prompt = page.getByLabel("Instrucción de redacción");
  await prompt.fill("Escribe: " + target);
  await prompt.press("Enter");
  await expect(
    page.getByRole("textbox", { name: "Propuesta", exact: true }),
  ).toHaveValue(target);
}
for (const width of [1440, 390]) {
  test(
    "decidir por separado la renovación y su plazo " + width,
    async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/studio/doc0");
      const ed = page.locator(".sheet .tiptap");
      const line = ed.locator("p").filter({ hasText: "La renovación será" });
      await line.click({ clickCount: 3 });
      const original = await line.innerText();
      const wanted = original.replace("automática", "opcional");
      await propose(page, wanted.replace("30", "60"));
      await expect(ed.locator(".pendingRemoval")).toHaveCount(2);
      await expect(line).toBeInViewport({ ratio: 0.95 });
      await expect(button(page, "Aplicar propuesta")).toBeInViewport({
        ratio: 0.95,
      });
      await expect(line).toHaveText(original);
      await button(page, "Conservar original 2: 30").click();
      await expect(ed.locator(".pendingRemoval")).toHaveText("automática");
      await expect(page.locator(".revisionWarning")).toHaveCount(0);
      await page.keyboard.press("Escape");
      await expect(ed.locator(".pendingRemoval")).toHaveCount(0);
      await button(page, "Retomar propuesta").click();
      await expect(button(page, "Conservar original 2: 30")).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      await button(page, "Usar propuesta 2: 60").click();
      await expect(page.locator(".revisionWarning")).toContainText("cifras");
      await button(page, "Conservar original 2: 30").click();
      await button(page, "Aplicar propuesta").click();
      await expect(line).toHaveText(wanted);
      await expect(ed.locator(".pendingInsertion")).toHaveCount(0);
      await ed.press("Control+z");
      await expect(line).toHaveText(original);
      await ed.press("Control+y");
      await expect(line).toHaveText(wanted);
      await page.reload();
      await expect(line).toHaveText(wanted);
      await button(page, "Descargar").click();
      const download = page.waitForEvent("download");
      await page.getByText("Word (.docx)", { exact: true }).click();
      const xml = strFromU8(
        unzipSync(await readFile(await (await download).path()))[
          "word/document.xml"
        ],
      );
      expect(xml).toContain(wanted);
      await button(page, "Explorador").click();
      const explorer = page.locator(".explorer");
      await explorer.locator("input[type=file]").setInputFiles({
        name: "Reapertura.docx",
        mimeType:
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        buffer: await readFile(await (await download).path()),
      });
      await button(page, "Consultar documento: Reapertura.docx").click();
      await expect(page.locator(".inspector")).toContainText(wanted);
    },
  );
}
test("dos textos iguales, negación e importe con actualización concurrente", async ({
  page,
}) => {
  await page.goto("/studio/doc0");
  const ed = page.locator(".sheet .tiptap");
  await ed.press("Control+End");
  const phrase = "No se pagarán 500 pesos.";
  for (let i = 0; i < 2; i++) {
    await ed.press("Enter");
    await page.keyboard.insertText(phrase);
  }
  await ed.press("Shift+Home");
  await propose(page, "Se pagarán 900 pesos.");
  await expect(page.locator(".revisionWarning")).toContainText(
    /cifras.*negaciones/,
  );
  await page.getByRole("button", { name: /Conservar original .*500/ }).click();
  await button(page, "Aplicar propuesta").click();
  await expect(ed.locator("p").last()).toHaveText("Se pagarán 500 pesos.");
  await expect(ed.getByText(phrase, { exact: true })).toHaveCount(1);
  await ed.press("Control+z");
  await expect(ed.getByText(phrase, { exact: true })).toHaveCount(2);
  await ed.locator("p").last().click({ clickCount: 3 });
  await propose(page, "Se pagarán 900 pesos.");
  const other = await page.context().newPage();
  await other.goto("/studio/doc0");
  await other.locator(".tiptap").press("Control+End");
  await other.keyboard.insertText(" Cambio externo");
  await expect(ed).toContainText("Cambio externo");
  await expect(page.locator(".pendingRemoval")).toHaveCount(0);
  await expect(
    page.locator("button:enabled").filter({ hasText: "Aplicar propuesta" }),
  ).toHaveCount(0);
  await page.reload();
  await expect(ed).not.toContainText("900 pesos");
  await expect(ed).toContainText("Cambio externo");
});

test("editar una copia sin modelo y rechazar sin alterar el contrato", async ({
  page,
}) => {
  await page.goto("/studio/doc0");
  const ed = page.locator(".sheet .tiptap");
  const line = ed.locator("p").filter({ hasText: "La renovación será" });
  await line.click({ clickCount: 3 });
  const original = await line.innerText();
  await ed.press("Control+j");
  await button(page, "Editar una copia").click();
  await expect(button(page, "Aplicar propuesta")).toBeDisabled();
  await page
    .getByRole("textbox", { name: "Propuesta", exact: true })
    .fill(original.replace("30", "90"));
  await expect(ed.locator(".pendingRemoval")).toHaveText("30");
  await button(page, "Rechazar").click();
  await expect(ed.locator(".pendingRemoval")).toHaveCount(0);
  await expect(line).toHaveText(original);
});
