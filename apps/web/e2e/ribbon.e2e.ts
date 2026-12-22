import AxeBuilder from "@axe-core/playwright";
import { test, expect, type Page } from "@playwright/test";
import { openOutline, outline } from "./studio";

const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
for (const width of [1280, 1920, 390, 320]) {
  test(
    "cinta accesible con selección y paneles a " + width,
    async ({ page }) => {
      await page.setViewportSize({ width, height: 720 });
      await page.goto("/studio/doc0");
      const editor = page.locator(".canvas .tiptap");
      await editor.press("Control+End");
      await page.keyboard.press("Enter");
      await page.keyboard.insertText("Cláusula adicional");
      await page.keyboard.press("Shift+Home");
      const expand = button(page, "Expandir cinta de opciones");
      await expand.click();
      const home = page.getByRole("tab", { name: "Inicio" });
      await expect(home).toBeFocused();
      const pane = page.getByRole("tabpanel");
      await expect(pane).toBeVisible();
      await expect(
        pane.getByRole("button", { name: "Negrita" }),
      ).toBeInViewport({ ratio: 1 });
      await expect(editor.locator("p:last-child")).toBeInViewport();
      if (process.env.STUDIO_SCREENSHOTS === "1")
        await page.screenshot({
          path: ".cache/ribbon-" + width + ".png",
          animations: "disabled",
        });
      if (width < 600) {
        await button(page, "Más herramientas").click();
        await expect(
          page.getByLabel("Interlineado", { exact: true }),
        ).toBeInViewport({ ratio: 1 });
        await button(page, "Más herramientas").click();
      }
      await expect(button(page, "Cuerpo jurídico")).toBeInViewport({
        ratio: 1,
      });
      await button(page, "Cuerpo jurídico").click();
      await expect(editor.locator("p:last-child")).toHaveCSS(
        "text-align",
        "justify",
      );
      await button(page, "Fijar cinta").click();
      await home.press("ArrowRight");
      await expect(page.getByRole("tab", { name: "Insertar" })).toBeFocused();
      await expect(pane.getByRole("button", { name: "Campo" })).toBeVisible();
      await page.keyboard.press("ArrowRight");
      await expect(pane).toContainText("A4");
      if (process.env.STUDIO_SCREENSHOTS === "1" && width === 1280)
        await page.screenshot({
          path: ".cache/ribbon-layout.png",
          animations: "disabled",
        });
      await button(page, "Configurar página").click();
      await expect(page.locator(".inspector")).toBeVisible();
      expect(
        await page.evaluate(() => document.body.scrollWidth <= innerWidth),
      ).toBeTruthy();
      await page.reload();
      await expect(button(page, "Fijar cinta")).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      await page.getByRole("tab", { name: "Vista" }).click();
      await button(page, "Sin páginas").click();
      await expect(page.locator(".canvas")).toHaveAttribute(
        "data-continuous",
        "true",
      );
      await button(page, "Fijar cinta").click();
      await page.keyboard.press("Escape");
      await expect(editor).toBeFocused();
      await expect(expand).toBeVisible();
      await page.keyboard.press("Control+F1");
      await expect(pane).toBeVisible();
      await editor.click();
      await expect(pane).toBeHidden();
    },
  );
}

test("estado de guardado distingue cambios solo en memoria", async ({
  page,
}) => {
  await page.goto("/studio/doc0");
  const editor = page.locator(".canvas .tiptap");
  await editor.press("Control+End");
  const status = page.getByRole("status", { name: "Estado de guardado" });
  await expect(status).toHaveText("Guardado local");
  await page.evaluate(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException("QuotaExceededError");
    };
  });
  await page.keyboard.insertText(" No guardado");
  await expect(status).toHaveText("Sin guardar");
  await expect(editor).toContainText("No guardado");
});

test("cinta contextual de tabla y teclado, también en concentración", async ({
  page,
}) => {
  await page.goto("/studio/doc0");
  const editor = page.locator(".canvas .tiptap");
  await editor.press("Control+End");
  await page.keyboard.press("Control+F1");
  const insert = page.getByRole("tab", { name: "Insertar" });
  await insert.click();
  await button(page, "Tabla").press("Enter");
  await expect(button(page, "1 fila, 1 columna")).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(editor.locator("tr")).toHaveCount(2);
  const table = page.getByRole("tab", { name: "Tabla" });
  await table.click();
  await table.press("ArrowDown");
  const add = button(page, "Añadir fila");
  await expect(add).toBeFocused();
  await add.press("Enter");
  await expect(editor.locator("tr")).toHaveCount(3);
  await button(page, "Eliminar tabla").click();
  await expect(table).toHaveCount(0);
  await button(page, "Fijar cinta").click();
  await button(page, "Concentración").click();
  await expect(page.getByRole("tabpanel")).toBeHidden();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("tabpanel")).toBeVisible();
});

test("la cinta se ajusta al espacio sin superponer botones ni recortar la fila", async ({
  page,
}) => {
  await page.goto("/studio/doc0");
  await (
    await openOutline(page)
  )
    .getByRole("button", { name: "Ocultar esquema" })
    .click();
  await expect(outline(page)).toBeHidden();
  await button(page, "Expandir cinta de opciones").click();
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect.soft(violations.map((v) => [v.id, v.nodes[0].target])).toEqual([]);
  for (const width of [2560, 1280, 1081, 901, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 720 });
    for (const name of ["Inicio", "Insertar", "Disposición", "Vista"]) {
      await page.getByRole("tab", { name, exact: true }).click();
      const pane = page.getByRole("tabpanel");
      await expect(pane).toHaveAccessibleName(name);
      expect
        .soft(
          await pane.evaluate((el) => el.scrollHeight - el.clientHeight),
          name + " " + width,
        )
        .toBeLessThanOrEqual(1);
      if (width >= 1280)
        expect
          .soft(
            await pane.evaluate((el) => el.scrollWidth - el.clientWidth),
            name + " " + width,
          )
          .toBeLessThanOrEqual(1);
      expect
        .soft(
          await page
            .locator(".ribbonTabs")
            .evaluate((el) => el.scrollWidth - el.clientWidth),
          name + " " + width,
        )
        .toBeLessThanOrEqual(1);
      if (process.env.STUDIO_SCREENSHOTS === "1" && [2560, 320].includes(width))
        await page.screenshot({
          path: ".cache/ribbon-" + width + "-" + name + ".png",
          animations: "disabled",
        });
    }
  }
});
