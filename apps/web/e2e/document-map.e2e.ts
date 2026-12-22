import { test, expect } from "@playwright/test";
import { openOutline, setMode } from "./studio";

for (const width of [1440, 390]) {
  test(
    "recorrer y seleccionar una sección del contrato a " + width,
    async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/studio/doc0");
      const ed = page.locator(".sheet .tiptap");
      await expect(ed).toBeVisible();
      const open = () => openOutline(page);
      const map = await open();
      const search = map.getByRole("textbox");
      await search.fill("zzzz");
      await expect(map).toContainText("Sin coincidencias");
      await search.fill("anticipacion");
      await map.getByRole("button", { name: /aviso por escrito/ }).click();
      await expect(ed).toBeFocused();
      await open();
      // A sheet reopens with a clean search; the docked outline keeps it.
      const clear = map.getByRole("button", {
        name: "Limpiar búsqueda del documento",
      });
      if (await clear.isVisible()) await clear.click();
      await expect(map.locator("[aria-current]")).toContainText("Renovación");
      await map.getByRole("button", { name: "Seleccionar sección" }).click();
      const selection = await page.evaluate(() =>
        window.getSelection()?.toString(),
      );
      expect(selection).toContain("TERCERA. Renovación");
      expect(selection).toContain("30 días");
      expect(selection).not.toContain("CUARTA.");
      await page.keyboard.press("Control+Alt+m");
      await expect(page.getByLabel("Nuevo comentario")).toBeFocused();
      const box = page.getByLabel("Nuevo comentario");
      await box.fill("Confirmar el aviso");
      await box.press("Control+Enter");
      await expect(page.locator(".thread")).toContainText("Confirmar el aviso");
      await page.getByRole("button", { name: "Cerrar panel" }).click();
      await open();
      await map.getByRole("button", { name: /Pendientes 1/ }).click();
      const note = map.getByRole("button", { name: /Confirmar el aviso/ });
      await expect(note).toContainText("TERCERA. Renovación");
      await note.click();
      await expect(page.locator(".thread")).toContainText("Confirmar el aviso");
    },
  );
}
test("lectura, anotación y seguimiento desde el documento", async ({
  page,
}) => {
  await page.goto("/studio/doc0");
  const review = page.getByRole("group", { name: "Herramientas de revisión" });
  const ed = page.locator(".sheet .tiptap");
  await setMode(page, "Leer");
  await expect(ed).toHaveAttribute("contenteditable", "false");
  await expect(review).toHaveCount(0);
  await setMode(page, "Redactar");
  await expect(ed).toHaveAttribute("contenteditable", "true");
  await expect(review).toHaveCount(0);
  await setMode(page, "Revisar");
  await expect(ed).toHaveAttribute("contenteditable", "true");
  await expect(page.locator(".inspector")).toBeVisible();
  await review.getByText("Registrar cambios").click();
  await expect(review.getByText("Ver seguimiento")).toBeVisible();
});
test("el índice sigue al cursor hasta la última cláusula y vuelve al inicio", async ({
  page,
}) => {
  await page.goto("/studio/doc0");
  const ed = page.locator(".sheet .tiptap");
  await ed.press("Control+End");
  await ed.press("Enter");
  await ed.evaluate((el) => {
    const clipboardData = new DataTransfer();
    clipboardData.setData(
      "text/plain",
      Array.from(
        { length: 55 },
        (_, i) => "Artículo " + (i + 1) + ". Disposición adicional",
      ).join("\n"),
    );
    el.dispatchEvent(
      new ClipboardEvent("paste", {
        clipboardData,
        bubbles: true,
        cancelable: true,
      }),
    );
  });
  await ed.press("Control+End");
  const current = page.locator(".mapList [aria-current]");
  await expect(current).toContainText("Artículo 55.");
  await expect(current).toBeInViewport();
  await page.getByRole("button", { name: "Sección anterior" }).click();
  await expect(current).toContainText("Artículo 54.");
  await expect(ed).toBeFocused();
  await ed.press("Control+Home");
  await expect
    .poll(() =>
      ed.evaluate((el) =>
        el
          .querySelector("h1")
          ?.contains(window.getSelection()?.anchorNode ?? null),
      ),
    )
    .toBe(true);
  await expect(current).toHaveCount(0);
  await page.getByRole("button", { name: "Sección siguiente" }).click();
  await expect(current).toContainText("PRIMERA.");
  await expect(current).toBeInViewport();
});
