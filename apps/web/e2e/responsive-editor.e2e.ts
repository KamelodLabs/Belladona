import { test, expect, type Page } from "@playwright/test";
import { inspector, openPanel } from "./studio";

// Frame WNmxV: what the editor and the comparison do at its five widths.
const fits = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - innerWidth);

for (const width of [1440, 1280, 1279, 1024, 768, 390])
  test(`editor y comparación a ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/studio/doc0");
    if (width <= 768) {
      await expect(page).toHaveURL(/library\?doc=doc0/);
      await expect(
        page.getByText("Para editar, abre Galeeuz en una computadora"),
      ).toBeVisible();
    } else {
      await page.locator(".sheet .tiptap").waitFor();
      const panel = inspector(page);
      if (width >= 1280) {
        await expect(panel).toBeVisible();
        expect((await panel.boundingBox())!.width).toBe(380);
        expect(
          await panel.evaluate((e) => getComputedStyle(e).position),
        ).not.toBe("absolute");
      } else {
        // Closed until asked for, then it lies over the page.
        await expect(panel).toBeHidden();
        const sheet = () => page.locator(".canvas > .sheet").boundingBox();
        const before = await sheet();
        await openPanel(page, "Comentarios");
        expect(await panel.evaluate((e) => getComputedStyle(e).position)).toBe(
          "absolute",
        );
        expect((await sheet())!.x).toBe(before!.x);
      }
    }
    expect(await fits(page)).toBeLessThanOrEqual(0);
    await page.goto("/compare/doc0/doc0");
    await expect(page.locator("h1:visible").first()).toBeVisible();
    expect(await fits(page)).toBeLessThanOrEqual(0);
  });
