import { test, expect, type Page } from "@playwright/test";
import { dataKey, type DB } from "../src/features/overview/model";
import { commentSelection, openPanel } from "./studio";

async function selectLast(page: Page) {
  await page.goto("/studio/doc0");
  const ed = page.locator(".sheet .tiptap");
  await ed.press("Control+End");
  await page.keyboard.press("Enter");
  await page.keyboard.type("El mismo importe");
  await page.keyboard.press("Enter");
  await page.keyboard.type("El mismo importe");
  await page.keyboard.press("Shift+Home");
  return ed;
}
const click = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true }).click();
async function comment(page: Page) {
  await commentSelection(page);
  const box = page.getByLabel("Nuevo comentario");
  await expect(box).toBeFocused();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await box.fill("¿Se confirmó el segundo importe?");
  await box.press("Control+Enter");
  await expect(page.locator(".thread")).toContainText("segundo importe");
}

test("ancla el segundo fragmento, conserva formato, responde y reabre tras editar", async ({
  page,
}) => {
  const ed = await selectLast(page);
  await page.keyboard.press("Control+b");
  await comment(page);
  const mark = ed.locator(
    "p:last-child strong [data-thread], p:last-child [data-thread] strong",
  );
  await expect(mark).toHaveText("El mismo importe");
  await expect(ed.locator("[data-thread]")).toHaveCount(1);
  await click(page, "Cerrar panel");
  await mark.click();
  const reply = page.getByLabel("Tu respuesta");
  await reply.fill("Confirmado por el cliente.");
  await reply.press("Control+Enter");
  const rail = page.locator(".ed-panel");
  await expect(rail.locator("time")).toHaveCount(2);
  await expect(rail.getByText("Ana Torres", { exact: true })).toHaveCount(2);
  if (process.env.STUDIO_SCREENSHOTS === "1")
    await page.screenshot({
      animations: "disabled",
      path: ".cache/legal-comments.png",
    });
  await click(page, "Resolver");
  await expect(mark).toHaveCount(0);
  await ed.press("Control+Home");
  await page.keyboard.type("Anterior ");
  await page.reload();
  await openPanel(page, "Comentarios");
  await page.getByRole("button", { name: /Resueltos/ }).click();
  await expect(rail).toContainText("Confirmado por el cliente.");
  await click(page, "Reabrir");
  await expect(mark).toHaveText("El mismo importe");
  await click(page, "Ir al texto: El mismo importe");
  expect(
    await ed
      .locator("p:last-child")
      .evaluate((p) => p.contains(getSelection()?.anchorNode || null)),
  ).toBe(true);
  await page.keyboard.type("Reemplazo");
  await expect(rail).toContainText("Texto modificado");
  await expect(ed.locator("[data-thread]")).toHaveCount(0);
  await page.reload();
  await expect(ed.locator("[data-thread]")).toHaveCount(0);
});
test("el borrador móvil sobrevive al cierre, se puede cancelar y no se publica sobre otro texto", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const ed = await selectLast(page);
  await click(page, "Comentar");
  const box = page.getByLabel("Nuevo comentario");
  await box.fill("Borrador privado");
  if (process.env.STUDIO_SCREENSHOTS === "1")
    await page.screenshot({
      animations: "disabled",
      path: ".cache/legal-comment-mobile.png",
    });
  await click(page, "Cerrar panel");
  await openPanel(page, "Comentarios");
  await expect(box).toHaveValue("Borrador privado");
  await click(page, "Cancelar");
  await expect(box).toHaveCount(0);
  await click(page, "Cerrar panel");
  await ed.press("Control+End");
  await page.keyboard.press("Shift+Home");
  await commentSelection(page);
  await expect(box).toHaveValue("");
  await box.fill("Confirmar");
  await click(page, "Cerrar panel");
  await ed.press("Control+End");
  await page.keyboard.press("Shift+Home");
  await page.keyboard.press("Backspace");
  await openPanel(page, "Comentarios");
  await expect(page.getByRole("button", { name: "Publicar" })).toBeDisabled();
  await expect(page.locator(".ed-panel")).toContainText("Texto modificado");
});

test("una propuesta no modifica una coincidencia distinta ni pierde otras anclas", async ({
  page,
}) => {
  const ed = await selectLast(page);
  await comment(page);
  await ed.press("Control+Home");
  await page.keyboard.press("Shift+End");
  await click(page, "Proponer redacción");
  await page.getByLabel("Texto propuesto").fill("Nuevo título");
  await click(page, "Publicar");
  await click(page, "Aceptar");
  await expect(ed.locator("h1")).toHaveText("Nuevo título");
  await expect(ed.locator("p:last-child [data-thread]")).toHaveText(
    "El mismo importe",
  );
  await ed.press("Control+End");
  await page.keyboard.press("Shift+Home");
  await click(page, "Proponer redacción");
  await page.getByLabel("Texto propuesto").fill("Otro importe");
  await click(page, "Publicar");
  await ed.press("Control+End");
  await page.keyboard.press("Shift+Home");
  await page.keyboard.press("Backspace");
  await expect(
    page.getByRole("button", { name: "Aceptar", exact: true }),
  ).toBeDisabled();
  await click(page, "Rechazar");
  await expect(ed).not.toContainText("Otro importe");
});

test("lectura conserva comentarios anteriores y no permite alterarlos", async ({
  page,
}) => {
  await page.goto("/studio/doc0");
  await page.locator(".tiptap").waitFor();
  await page.evaluate((key) => {
    const db = JSON.parse(localStorage.getItem(key)!) as DB;
    db.prefs.role = "Lector";
    db.items.find((d) => d.id === "doc0")!.notes = [
      {
        quote: "Contrato",
        from: 1,
        to: 9,
        body: "Histórico",
        replies: ["Respuesta anterior"],
      },
    ];
    localStorage.setItem(key, JSON.stringify(db));
  }, dataKey);
  await page.reload();
  // Reading shows no panel until a commented passage is chosen.
  await page.locator(".sheet [data-thread]").click();
  const rail = page.locator(".ed-panel");
  await expect(rail).toContainText("Respuesta anterior");
  await expect(
    rail.getByRole("button", { name: /Resolver|Responder|Añadir comentario/ }),
  ).toHaveCount(0);
  await expect(rail).not.toContainText("Ana Torres");
});
