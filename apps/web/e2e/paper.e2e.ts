import { test, expect, type Page } from "@playwright/test";
import { dataKey, type DB } from "../src/features/overview/model";

const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
async function settings(page: Page) {
  await button(page, "Archivo").click();
  await button(page, "Configurar página").click();
  await expect(page.getByLabel("Tamaño del papel")).toBeFocused();
}
async function documentPaper(page: Page) {
  return page.evaluate((key) => {
    const db = JSON.parse(localStorage.getItem(key)!) as DB;
    return db.items.find(
      (item) => item.id === location.pathname.split("/").at(-1),
    )?.paper;
  }, dataKey);
}

for (const width of [1440, 390])
  test("configuración de página reversible a " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/studio/doc0");
    await settings(page);
    const size = page.getByLabel("Tamaño del papel");
    const preview = page.getByRole("status", { name: "Dimensiones" });
    await expect(preview).toContainText("21 × 29.7 cm");
    await size.selectOption("Carta");
    await expect(preview).toContainText("21.59 × 27.94 cm");
    await size.press("Escape");
    await expect(button(page, "Archivo")).toBeFocused();
    expect(await documentPaper(page)).toBeUndefined();
    await settings(page);
    await size.selectOption("Oficio");
    await button(page, "Horizontal").click();
    await expect(preview).toContainText("33.02 × 21.59 cm");
    const left = page.getByLabel("Izquierdo", { exact: true });
    expect(
      (await page.locator(".paperSample svg").boundingBox())!.width,
    ).toBeGreaterThan(90);
    await button(page, "Estrecho").click();
    await expect(left).toHaveValue("1.5");
    await button(page, "Normal").click();
    await expect(left).toHaveValue("2");
    if (process.env.STUDIO_SCREENSHOTS === "1")
      await page.screenshot({
        path: ".cache/paper-top-" + width + ".png",
        animations: "disabled",
      });
    await left.fill("");
    await expect(button(page, "Aplicar")).toBeDisabled();
    await left.fill("32");
    await expect(button(page, "Aplicar")).toBeDisabled();
    await left.fill("3.5");
    await page.getByLabel("Encabezado", { exact: true }).fill("Reservado 418");
    await page
      .getByLabel("Pie de página", { exact: true })
      .fill("Confidencial");
    const number = page.getByRole("combobox", {
      name: "Número de página",
      exact: true,
    });
    await number.focus();
    await number.selectOption("right");
    await expect(number).toBeInViewport({ ratio: 1 });
    expect(await documentPaper(page)).toBeUndefined();
    await expect(button(page, "Aplicar")).toBeInViewport({ ratio: 1 });
    if (process.env.STUDIO_SCREENSHOTS === "1")
      await page.screenshot({
        path: ".cache/paper-" + width + ".png",
        animations: "disabled",
      });
    await button(page, "Aplicar").click();
    await page.reload();
    await settings(page);
    await expect(left).toHaveValue("3.5");
    await expect(preview).toContainText("33.02 × 21.59 cm");
    await expect(page.getByLabel("Pie de página", { exact: true })).toHaveValue(
      "Confidencial",
    );
    await size.selectOption("Carta");
    await button(page, "Cancelar").click();
    expect(await documentPaper(page)).toMatchObject({
      size: "Oficio",
      landscape: true,
      numbering: "right",
    });
    await page.goto("/studio/doc1");
    await settings(page);
    await expect(size).toHaveValue("A4");
    await expect(page.getByLabel("Encabezado", { exact: true })).toHaveValue(
      "",
    );
  });

test("las versiones recuperan la página completa; las plantillas no copian datos privados", async ({
  page,
}) => {
  await page.goto("/studio/doc0");
  await settings(page);
  const size = page.getByLabel("Tamaño del papel");
  await size.selectOption("Carta");
  await page.getByLabel("Encabezado", { exact: true }).fill("Privado");
  await page.getByLabel("Pie de página", { exact: true }).fill("Cliente");
  await button(page, "Aplicar").click();
  const original = await documentPaper(page);
  await button(page, "Historial de versiones").click();
  await button(page, "Guardar instantánea").click();
  await settings(page);
  await size.selectOption("Oficio");
  await button(page, "Aplicar").click();
  await button(page, "Historial de versiones").click();
  await button(page, "Leer v2").click();
  await button(page, "Restaurar").click();
  await button(page, "Confirmar").click();
  await expect.poll(() => documentPaper(page)).toEqual(original);
  await button(page, "Archivo").click();
  await button(page, "Guardar como plantilla").click();
  await page.getByRole("dialog").getByRole("textbox").fill("Modelo Carta");
  await button(page, "Guardar").click();
  await page.goto("/templates");
  await page.getByRole("link", { name: "Modelo Carta" }).click();
  await page.locator("section select").first().selectOption("exp1");
  await page.getByText("Preparar borrador").click();
  await settings(page);
  expect(await documentPaper(page)).toMatchObject({
    size: "Carta",
    header: "",
    footer: "",
  });
});

test("una edición remota invalida el panel y lectura impide aplicar", async ({
  page,
}) => {
  await page.goto("/studio/doc0");
  await settings(page);
  await page.getByLabel("Tamaño del papel").selectOption("Carta");
  const other = await page.context().newPage();
  await other.goto("/studio/doc0");
  await settings(other);
  await other.getByLabel("Tamaño del papel").selectOption("Oficio");
  await button(other, "Aplicar").click();
  await expect(button(page, "Aplicar")).toHaveCount(0);
  expect(await documentPaper(page)).toMatchObject({ size: "Oficio" });
  await other.goto("/settings/firm");
  await other.getByLabel("Simular rol").selectOption("Lector");
  await other.getByText("Guardar preferencias").click();
  await expect(page.locator(".tiptap")).toHaveAttribute(
    "contenteditable",
    "false",
  );
  await button(page, "Archivo").click();
  await expect(button(page, "Configurar página")).toBeDisabled();
});
