import { expect, test, type Page } from "@playwright/test";
import { dataKey, type DB } from "../src/features/overview/model";

async function history(page: Page) {
  await page.getByRole("button", { name: "Historial de versiones" }).click();
}
const action = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true }).click();
async function content(page: Page) {
  return page.evaluate(
    (key) =>
      (JSON.parse(localStorage.getItem(key)!) as DB).items.find(
        (d) => d.id === "doc0",
      )!,
    dataKey,
  );
}
test("compara dos cortes, conserva el borrador y restaura sin reescribir versiones", async ({
  page,
}) => {
  await page.goto("/studio/doc0");
  const editor = page.locator(".sheet .tiptap");
  await history(page);
  const label = page.getByLabel("Nombre de la versión");
  await label.fill("Revisión inicial");
  await page.getByRole("button", { name: "Guardar instantánea" }).click();
  await expect(page.locator(".timeline")).toContainText("Ana Torres");
  const before = (await content(page)).versions!;
  expect(before[1]).toMatchObject({
    author: "Ana Torres",
    label: "Revisión inicial",
  });
  expect(before[1].at).toBeGreaterThan(before[0].at);
  await editor.press("Control+End");
  await page.keyboard.type(" Texto pendiente");
  await expect(page.getByLabel("Versión de destino")).toHaveCount(0);
  await action(page, "Comparar v1");
  const target = page.getByLabel("Versión de destino");
  await expect(target).toHaveValue("current");
  await target.selectOption("1");
  const compare = page.getByRole("region", { name: "Cambios de texto" });
  await expect(compare.locator("del").first()).toContainText("60");
  await expect(compare.locator("ins").first()).toContainText("30");
  await expect(compare).not.toContainText("Texto pendiente");
  await action(page, "Volver al historial");
  await action(page, "Comparar v2");
  await expect(target).toHaveValue("current");
  await expect(compare).toContainText("2 palabras añadidas");
  await expect(compare.locator("ins")).toContainText("Texto pendiente");
  await action(page, "Leer versión");
  await expect(
    page.getByRole("region", { name: "Vista previa de v2" }),
  ).toContainText("30 días");
  await expect(editor).toContainText("Texto pendiente");
  await page
    .getByRole("button", { name: "Restaurar", exact: true })
    .first()
    .click();
  await page.getByRole("dialog").getByText("Confirmar").click();
  await expect(editor).not.toContainText("Texto pendiente");
  await page.reload();
  await expect(editor).toContainText("30 días");
  const saved = (await content(page)).versions!;
  expect(saved.slice(0, 2)).toEqual(before);
  expect(saved).toHaveLength(4);
  expect(saved[2].text).toContain("Texto pendiente");
  expect(saved[3].text).toEqual(before[1].text);
  expect(saved[3].json).toEqual(before[1].json);
  await history(page);
  await action(page, "Leer v3");
  await expect(page.locator("dialog .readerPaper")).toContainText(
    "Texto pendiente",
  );
  await action(page, "Restaurar");
  await action(page, "Confirmar");
  await expect(editor).toContainText("Texto pendiente");
  const recovered = (await content(page)).versions!;
  expect(recovered.slice(0, 4)).toEqual(saved);
  expect(recovered[5].json).toEqual(saved[2].json);
});
test("impide restaurar mientras hay seguimiento", async ({ page }) => {
  await page.goto("/studio/doc0");
  await page.getByRole("button", { name: "Archivo", exact: true }).click();
  await page.getByRole("button", { name: "Control de cambios" }).click();
  await history(page);
  await expect(page.getByLabel("Nombre de la versión")).toBeDisabled();
  await action(page, "Leer v1");
  await expect(
    page.getByRole("button", { name: "Restaurar", exact: true }),
  ).toBeDisabled();
});
test("una edición en otra pestaña anula la restauración pendiente", async ({
  page,
}) => {
  await page.goto("/studio/doc0");
  await history(page);
  await action(page, "Leer v1");
  await page
    .getByRole("button", { name: "Restaurar", exact: true })
    .first()
    .click();
  await expect(
    page.getByRole("dialog", { name: /¿Restaurar v1/ }),
  ).toBeVisible();
  const other = await page.context().newPage();
  await other.goto("/studio/doc0");
  await other.locator(".tiptap").press("Control+End");
  await other.keyboard.insertText(" Otra revisión");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.locator(".tiptap")).toContainText("Otra revisión");
  expect((await content(page)).versions).toHaveLength(1);
});

test("restaura campos y formato aunque el texto de dos versiones coincida", async ({
  page,
}) => {
  await page.goto("/studio/doc0");
  const editor = page.locator(".sheet .tiptap");
  await editor.press("Control+End");
  await page.keyboard.type(" @Cliente");
  await editor.press("Enter");
  await expect(editor.locator("[data-field]")).toHaveText(
    "Constructora del Norte",
  );
  await history(page);
  const save = page.getByRole("button", { name: "Guardar instantánea" });
  await save.click();
  await editor.locator("h1").dblclick({ position: { x: 36, y: 16 } });
  await page.keyboard.press("Control+b");
  await expect(editor.locator("strong")).toContainText("Contrato");
  await action(page, "Comparar v2");
  await expect(page.getByRole("dialog")).toContainText("El texto coincide");
  await page.keyboard.press("Escape");
  await save.click();
  const previous = await content(page);
  await editor.press("Control+a");
  await page.keyboard.type("Sustituto");
  await action(page, "Leer v3");
  await page
    .getByRole("button", { name: "Restaurar", exact: true })
    .first()
    .click();
  await page.getByRole("dialog").getByText("Confirmar").click();
  await page.reload();
  await expect(editor.locator("strong")).toContainText("Contrato");
  await expect(editor.locator("[data-field]")).toHaveText(
    "Constructora del Norte",
  );
  expect((await content(page)).json).toEqual(previous.json);
});
test("el historial móvil permite comparar sin restaurar en lectura", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/studio/doc0");
  await page.getByRole("button", { name: "Archivo", exact: true }).click();
  await page.getByLabel("Modo de edición").selectOption("Lectura");
  await history(page);
  await action(page, "Leer v1");
  await expect(
    page.getByRole("button", { name: "Restaurar", exact: true }),
  ).toBeDisabled();
  await expect(page.locator("dialog .readerPaper h1")).toHaveText(
    "Contrato de suministro",
  );
  await action(page, "Comparar");
  await expect(page.getByLabel("Versión de destino")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Siguiente cambio" }),
  ).toBeInViewport();
  if (process.env.STUDIO_SCREENSHOTS === "1")
    await page.screenshot({
      animations: "disabled",
      path: ".cache/legal-history-mobile.png",
    });
  await action(page, "Volver al historial");
  await expect(page.getByRole("button", { name: "Leer v1" })).toBeFocused();
  expect(
    await page
      .locator(".versionHistory")
      .evaluate((el) => el.scrollWidth <= el.clientWidth),
  ).toBe(true);
});

test("el historial abre primero la cronología y recorre cambios distantes sin desplazar el editor", async ({
  page,
}) => {
  await page.goto("/studio/doc0");
  const ed = page.locator(".sheet .tiptap");
  await ed.waitFor();
  await page.evaluate((key) => {
    const db = JSON.parse(localStorage.getItem(key)!) as DB;
    const doc = db.items.find((d) => d.id === "doc0")!;
    const text = Array.from(
      { length: 140 },
      (_, i) =>
        "Cláusula " + (i + 1) + ". Se exige una notificación por escrito.",
    ).join("\n");
    delete doc.json;
    doc.text = "Contrato de suministro\n" + text + "\nSe firma el lunes.";
    doc.versions = [
      {
        name: doc.name,
        label: "Proyecto de contrato",
        author: "Ana Torres",
        at: Date.now(),
        text:
          "Contrato de suministro\n" +
          text.replace("exige", "solicita") +
          "\nSe firma el martes.",
      },
    ];
    localStorage.setItem(key, JSON.stringify(db));
  }, dataKey);
  await page.reload();
  await history(page);
  await expect(ed).toContainText("Se firma el lunes");
  await expect(page.locator(".timeline time")).toHaveCount(1);
  await expect(
    page.getByRole("button", { name: "Guardar instantánea" }),
  ).toHaveCSS("white-space", "nowrap");
  await expect(page.locator(".timeline")).toContainText("Proyecto de contrato");
  await expect(page.locator(".revisionDiff")).toHaveCount(0);
  await page.getByLabel("Nombre de la versión").fill("Propuesta para firma");
  await action(page, "Guardar instantánea");
  if (process.env.STUDIO_SCREENSHOTS === "1")
    await page.screenshot({
      animations: "disabled",
      path: ".cache/legal-timeline.png",
    });
  await action(page, "Comparar v1");
  const diff = page.getByRole("region", { name: "Cambios de texto" });
  const paper = diff.locator(".readerPaper");
  expect((await paper.boundingBox())!.width).toBeGreaterThan(650);
  expect(
    await paper.evaluate((el) => el.scrollHeight <= el.clientHeight + 1),
  ).toBe(true);
  await expect(diff).toContainText("2 palabras añadidas");
  await expect(diff).toContainText("2 palabras eliminadas");
  await expect(diff).toContainText("1 de 2");
  await expect(paper.locator("ins").first()).toBeInViewport();
  if (process.env.STUDIO_SCREENSHOTS === "1")
    await page.screenshot({
      animations: "disabled",
      path: ".cache/legal-compare.png",
    });
  await action(page, "Siguiente cambio");
  await expect(diff).toContainText("2 de 2");
  await expect(paper.locator("ins").last()).toBeInViewport();
  await action(page, "Cambio anterior");
  await expect(paper.locator("del").first()).toBeInViewport();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Comparar v1" })).toBeFocused();
  await expect(ed).toContainText("Se firma el lunes");
});
