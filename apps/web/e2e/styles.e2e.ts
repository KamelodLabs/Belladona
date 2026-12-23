import { test, expect, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { unzipSync, strFromU8 } from "fflate";
import { dataKey, type DB } from "../src/features/overview/model";
import { saveWord, documentMenu, openTools } from "./studio";

const btn = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
const tools = async (page: Page) => {
  await openTools(page);
  await btn(page, "Más herramientas de texto").click();
};
const combo = (page: Page, name: string) =>
  page.getByRole("combobox", { name, exact: true });
test("propiedades reales, selección mixta, vista previa e impresión", async ({
  page,
}) => {
  await page.goto("/studio/doc0");
  const ed = page.locator(".canvas .tiptap");
  await ed.press("Control+End");
  await page.keyboard.press("Enter");
  await page.keyboard.insertText("Cláusula adicional");
  await page.keyboard.press("Shift+Home");
  await page.keyboard.press("Control+b");
  await openTools(page);
  await page.getByRole("button", { name: /^Estilo de párrafo: .+$/ }).click();
  if (process.env.STUDIO_SCREENSHOTS === "1")
    await page.screenshot({
      path: ".cache/styles-gallery.png",
      animations: "disabled",
    });
  await btn(page, "Cuerpo jurídico").click();
  const last = ed.locator("p:last-child");
  await expect(last).toHaveCSS("text-align", "justify");
  await expect(last).toHaveCSS("line-height", "24px");
  await tools(page);
  await combo(page, "Fuente").selectOption("Arial");
  await tools(page);
  await combo(page, "Tamaño en puntos").selectOption("15pt");
  await expect(last.locator("strong")).toHaveText("Cláusula adicional");
  const run = last.locator("[data-format]");
  await expect(run).toHaveCSS("font-size", "20px");
  await expect(run).toHaveCSS("font-family", "Arial");
  await ed.press("Control+a");
  await tools(page);
  await expect(combo(page, "Fuente")).toHaveValue("mixed");
  await expect(combo(page, "Tamaño en puntos")).toHaveValue("mixed");
  await expect(combo(page, "Interlineado")).toHaveValue("mixed");
  await expect(btn(page, "Justificar")).toHaveAttribute(
    "aria-pressed",
    "mixed",
  );
  await expect(btn(page, "Centrar")).toHaveAttribute("aria-pressed", "false");
  if (process.env.STUDIO_SCREENSHOTS === "1")
    await page.screenshot({
      path: ".cache/styles-properties.png",
      animations: "disabled",
    });
  await combo(page, "Interlineado").selectOption("2");
  await expect(ed.locator("h1")).toHaveCSS("line-height", "40px");
  await expect(last).toHaveCSS("line-height", "32px");
  await page.reload();
  await documentMenu(page, "Vista de páginas");
  await btn(page, "Una página").click();
  const preview = page.locator(".pageFlow p:last-child");
  await expect(preview).toHaveCSS("text-align", "justify");
  await expect(
    preview.getByText("Cláusula adicional", { exact: true }),
  ).toHaveCSS("font-size", "20px");
  await page.keyboard.press("Escape");
  await page.emulateMedia({ media: "print" });
  await expect(run).toHaveCSS("font-family", "Arial");
  await page.emulateMedia({ media: "screen" });
  const wait = await saveWord(page);
  const xml = strFromU8(
    unzipSync(await readFile(await (await wait).path()))["word/document.xml"],
  );
  expect(xml).toContain('w:ascii="Arial"');
  expect(xml).toContain('<w:sz w:val="30"');
  expect(xml).toContain('w:line="480"');
  expect(xml).toContain('<w:jc w:val="both"');
  expect(xml).toContain("Cláusula adicional");
});
test("los títulos y las citas conservan el ancla y el campo; deshacer conserva el contenido", async ({
  page,
}) => {
  await page.goto("/studio/doc0");
  const ed = page.locator(".canvas .tiptap");
  await ed.press("Control+End");
  await page.keyboard.press("Enter");
  await page.keyboard.insertText("Comparece ");
  await page.keyboard.type("@");
  await page.keyboard.press("Enter");
  const field = ed.locator("[data-field]");
  await expect(field).toHaveCount(1);
  await ed.locator("p:last-child").dblclick({ position: { x: 30, y: 12 } });
  await page.keyboard.press("Control+Alt+m");
  const draft = page.getByLabel("Nuevo comentario");
  await draft.fill("Verificar");
  await draft.press("Control+Enter");
  await btn(page, "Cerrar panel").click();
  await ed.press("Control+End");
  await openTools(page);
  await page.getByRole("button", { name: /^Estilo de párrafo: .+$/ }).click();
  await btn(page, "Título 2").click();
  await expect(ed.locator("h2 [data-thread]")).toContainText("Comparece");
  await expect(ed.locator("h2 [data-field]")).toHaveCount(1);
  await btn(page, "Deshacer").click();
  await expect(ed.locator("p [data-thread]")).toContainText("Comparece");
  await openTools(page);
  await page.getByRole("button", { name: /^Estilo de párrafo: .+$/ }).click();
  await btn(page, "Cita en bloque").click();
  await expect(ed.locator("blockquote [data-field]")).toHaveCount(1);
  await expect(ed.locator("blockquote [data-thread]")).toContainText(
    "Comparece",
  );
});
test("un estilo almacenado no admite propiedades arbitrarias", async ({
  page,
}) => {
  await page.goto("/studio/doc0");
  const ed = page.locator(".canvas .tiptap");
  await ed.waitFor();
  await page.evaluate((key) => {
    const db = JSON.parse(localStorage.getItem(key)!) as DB;
    db.items.find((i) => i.id === "doc0")!.json = {
      type: "doc",
      content: [
        {
          type: "paragraph",
          attrs: { spacing: "1;display:none" },
          content: [
            {
              type: "text",
              text: "Visible",
              marks: [
                {
                  type: "legalStyle",
                  attrs: {
                    fontFamily: "Arial;display:none",
                    fontSize: "1200pt",
                    color: "transparent",
                  },
                },
              ],
            },
          ],
        },
      ],
    };
    localStorage.setItem(key, JSON.stringify(db));
  }, dataKey);
  await page.reload();
  await expect(ed.getByText("Visible")).toBeVisible();
  await expect(ed.getByText("Visible")).toHaveCSS("font-size", "16px");
});

test("los estilos en pantalla estrecha se aplican al párrafo actual", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 720 });
  await page.goto("/studio/doc0");
  const ed = page.locator(".canvas .tiptap");
  await ed.press("Control+End");
  await tools(page);
  const title = btn(page, "Título 3");
  await title.scrollIntoViewIfNeeded();
  await expect(title).toBeInViewport({ ratio: 1 });
  if (process.env.STUDIO_SCREENSHOTS === "1")
    await page.screenshot({
      path: ".cache/styles-360.png",
      animations: "disabled",
    });
  await title.click();
  await expect(ed.locator("h3")).toContainText("Las partes firmaron");
});
