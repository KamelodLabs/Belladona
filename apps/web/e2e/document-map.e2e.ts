import { test, expect } from "@playwright/test";
import { setMode } from "./studio";

test("leer no escribe; sugerir abre los cambios", async ({ page }) => {
  await page.goto("/studio/doc0");
  const ed = page.locator(".sheet .tiptap");
  await setMode(page, "Leer");
  await expect(ed).toHaveAttribute("contenteditable", "false");
  await expect(page.locator(".ed-panel")).toBeHidden();
  await setMode(page, "Editar");
  await expect(ed).toHaveAttribute("contenteditable", "true");
  await setMode(page, "Sugerir");
  await expect(ed).toHaveAttribute("contenteditable", "true");
  await expect(page.getByRole("tab", { name: "Cambios" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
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
  const current = page.locator(".ed-outline [aria-current]");
  await expect(current).toContainText("Disposición adicional");
  await expect(current).toBeInViewport();
  await ed.press("Control+Home");
  await expect(current).toHaveCount(0);
});
