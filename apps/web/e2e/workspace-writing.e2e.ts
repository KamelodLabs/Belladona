import { dataKey } from "../src/features/overview/model";
import { test, expect } from "@playwright/test";

test.beforeEach(({ page }) => {
  page.on("pageerror", (error) => {
    throw error;
  });
});
for (const [width, height] of [
  [1440, 900],
  [820, 844],
]) {
  test(
    "espacio de redacción sin paneles ni barras superpuestas a " + width,
    async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto("/studio/doc0");
      const editor = page.locator(".tiptap");
      await expect(editor).toBeVisible();
      // The panel is docked on wide windows and closed on a phone.
      await expect(page.locator(".ed-panel")).toBeVisible({
        visible: width === 1440,
      });
      if (process.env.STUDIO_SCREENSHOTS === "1")
        await page.screenshot({ path: ".cache/studio-" + width + ".png" });
      const box = await editor.boundingBox();
      expect(box!.y).toBeLessThan(245);
      expect(box!.width).toBeGreaterThan(width === 820 ? 320 : 550);
      const toolbar = page.locator(".ed-format");
      expect(
        await toolbar.locator("button:visible").count(),
      ).toBeLessThanOrEqual(9);
      expect(
        await toolbar.evaluate((el) => el.scrollHeight <= el.clientHeight),
      ).toBe(true);
      await expect(editor).not.toContainText("Ctrl");
    },
  );
}

for (const width of [1440, 820]) {
  test(
    "selección accesible y menú dentro del lienzo a " + width,
    async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await page.goto("/studio/doc0");
      const editor = page.locator(".sheet .tiptap");
      await editor.locator("h1").dblclick({ position: { x: 36, y: 16 } });
      const group = page.getByRole("group", { name: "Formato de selección" });
      await expect(group).toBeVisible();
      await expect(group).toBeInViewport({ ratio: 1 });
      await editor.press("ArrowRight");
    },
  );
}

test("el nombre del despacho no se corta y el panel no tapa la hoja", async ({
  page,
}) => {
  await page.goto("/studio/doc0");
  const firm = page.locator(".appFirm b").first();
  await expect(firm).toHaveAttribute("title", /Torres Legal/);
  await expect(firm).toHaveCSS("text-overflow", "ellipsis");
  const panel = page.locator(".ed-panel");
  const sheet = page.locator(".canvas .sheet");
  const box = (await sheet.boundingBox())!;
  expect(box.x + box.width).toBeLessThanOrEqual((await panel.boundingBox())!.x);
});
test("pantalla estrecha y modo oscuro conservan papel y controles visibles", async ({
  page,
}) => {
  await page.setViewportSize({ width: 800, height: 720 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/studio/doc0");
  await page.locator(".sheet .tiptap").waitFor();
  await page.evaluate((key) => {
    const db = JSON.parse(localStorage.getItem(key)!);
    db.prefs.theme = "dark";
    localStorage.setItem(key, JSON.stringify(db));
  }, dataKey);
  await page.reload();
  await expect(page.locator(".sheet")).toHaveCSS(
    "background-color",
    "rgb(255, 255, 255)",
  );
  for (const target of [".ed header", ".ed-main", ".sheet"]) {
    const el = page.locator(target);
    expect(
      await el.evaluate((el) => el.scrollWidth <= el.clientWidth),
      target,
    ).toBe(true);
  }
  if (process.env.STUDIO_SCREENSHOTS === "1")
    await page.screenshot({ path: ".cache/studio-dark-800.png" });
});
