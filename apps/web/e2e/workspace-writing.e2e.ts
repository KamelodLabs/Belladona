import { dataKey } from "../src/features/overview/model";
import { test, expect } from "@playwright/test";

test.beforeEach(({ page }) => {
  page.on("pageerror", (error) => {
    throw error;
  });
});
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
      await expect(page.locator(".inspector")).toHaveCount(0);
      if (process.env.STUDIO_SCREENSHOTS === "1")
        await page.screenshot({ path: ".cache/studio-" + width + ".png" });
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
      const format = page.getByRole("button", {
        name: "Más herramientas de texto",
        exact: true,
      });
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

for (const width of [1440, 390]) {
  test(
    "Concentración conserva el documento y el agente a " + width,
    async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await page.goto("/studio/doc0");
      const editor = page.locator(".sheet .tiptap");
      await editor.press("Control+End");
      await page.keyboard.type(" Mi borrador");
      const input = page.getByLabel("Consulta", { exact: true });
      await input.fill("Consulta pendiente");
      await page.getByLabel("Minimizar agente").click();
      await page
        .getByRole("button", { name: "Concentración", exact: true })
        .click();
      const exit = page.getByRole("button", { name: "Salir de concentración" });
      await expect(exit).toBeInViewport({ ratio: 1 });
      await expect(page.locator(".sidebar")).not.toBeVisible();
      await expect(page.locator(".bottom")).not.toBeVisible();
      await expect(page.locator(".mobile")).not.toBeVisible();
      await expect(page.locator(".toolbar")).not.toBeVisible();
      await expect(editor).toBeFocused();
      await page.keyboard.type(" completo");
      await expect(editor).toContainText("Mi borrador completo");
      await page.keyboard.type(" @");
      await expect(page.getByRole("listbox")).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(exit).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(exit).not.toBeVisible();
      await expect(input).toHaveValue("Consulta pendiente");
      await expect(
        page.getByRole("button", { name: "Concentración", exact: true }),
      ).toBeInViewport({ ratio: 1 });
    },
  );
}

for (const width of [1440, 390]) {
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
      const bold = group.getByRole("button", { name: "Negrita" });
      if (width > 900) {
        await page.keyboard.press("Alt+F10");
        await expect(bold).toBeFocused();
        await page.keyboard.press("Enter");
      } else await bold.click();
      await expect(editor.locator("strong")).toContainText("Contrato");
      await editor.press("ArrowRight");
      await page
        .getByLabel("Atajos de escritura", { exact: true })
        .first()
        .click();
      await expect(page.locator(".shortcutList")).toBeInViewport({ ratio: 1 });
      await page.keyboard.press("Escape");
      await expect(page.locator(".shortcutList")).not.toBeVisible();
      expect(
        await page
          .locator(".editing")
          .evaluate((el) => el.scrollWidth <= el.clientWidth),
      ).toBe(true);
    },
  );
}

test("el nombre del despacho no se corta y el agente no tapa la última línea", async ({
  page,
}) => {
  await page.goto("/studio/doc0");
  const firm = page.locator(".account small").first();
  await expect(firm).toHaveAttribute("title", /Torres Legal/);
  await expect(firm).toHaveCSS("text-overflow", "ellipsis");
  const editor = page.locator(".sheet .tiptap");
  await editor.press("Control+End");
  await page.keyboard.insertText(" texto".repeat(700));
  const agent = page.getByRole("region", { name: "Agente del documento" });
  const last = () =>
    editor.evaluate(
      () => window.getSelection()?.getRangeAt(0).getBoundingClientRect().bottom,
    );
  await expect.poll(last).toBeGreaterThan(0);
  await expect.poll(last).toBeLessThan((await agent.boundingBox())!.y);
  await expect(agent.locator(".conversation")).toHaveCSS("overflow", "visible");
});
test("pantalla estrecha y modo oscuro conservan papel y controles visibles", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 720 });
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
  for (const target of [
    ".writingBar",
    ".status",
    ".studioAgent",
    "header",
    ".sheet",
  ]) {
    const el = page.locator(target);
    expect(
      await el.evaluate((el) => el.scrollWidth <= el.clientWidth),
      target,
    ).toBe(true);
  }
  await expect(
    page.getByLabel("Concentración", { exact: true }),
  ).toBeInViewport({ ratio: 1 });
  const controls = page.locator("header > .flex > button");
  expect(
    await controls.evaluateAll(
      (buttons) =>
        new Set(
          buttons
            .filter((el) => el.getClientRects().length)
            .map((el) => el.getBoundingClientRect().top),
        ).size,
    ),
  ).toBe(1);
  await page
    .getByRole("button", { name: "Más herramientas de texto", exact: true })
    .click();
  await expect(page.locator(".editorMenu:popover-open")).toBeInViewport({
    ratio: 1,
  });
  await page.keyboard.press("Escape");
  if (process.env.STUDIO_SCREENSHOTS === "1")
    await page.screenshot({ path: ".cache/studio-dark-320.png" });
});
