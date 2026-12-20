import { test, expect } from "@playwright/test";

for (const [width, height] of [
  [1440, 900],
  [390, 844],
]) {
  test(
    "espacio de redacción sin paneles ni barras superpuestas a " + width,
    async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto("/studio/doc0");
      const editor = page.locator(".tiptap");
      await expect(editor).toBeVisible();
      await expect(page.locator(".explorer,.inspector")).toHaveCount(0);
      const box = await editor.boundingBox();
      expect(box!.y).toBeLessThan(245);
      expect(box!.width).toBeGreaterThan(width === 390 ? 320 : 580);
      const toolbar = page.locator(".toolbar");
      expect(
        await toolbar
          .locator("button:visible,select:visible,input:visible")
          .count(),
      ).toBeLessThanOrEqual(9);
      expect(
        await toolbar.evaluate(
          (el) =>
            el.scrollWidth <= el.clientWidth &&
            el.scrollHeight <= el.clientHeight,
        ),
      ).toBe(true);
      const format = page.getByRole("button", { name: "Formato", exact: true });
      await format.press("Enter");
      const font = page.getByRole("combobox", { name: "Fuente", exact: true });
      await expect(font).toBeVisible();
      await font.press("Escape");
      await expect(font).not.toBeVisible();
      await expect(format).toBeFocused();
      await expect(editor).not.toContainText("Ctrl");
    },
  );
}
