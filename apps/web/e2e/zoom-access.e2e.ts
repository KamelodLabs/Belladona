import { documentMenu } from "./studio";
import { test, expect, chromium } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

test("Chrome al 200 % permite leer la primera cláusula, abrir el índice y volver a Papel", async ({}, info) => {
  // This test also starts Chrome and waits for its profile to flush on disk.
  test.setTimeout(60000);
  const path = info.outputPath("profile");
  await mkdir(join(path, "Default"), { recursive: true });
  // Chromium stores zoom levels as powers of 1.2. Only the test profile changes.
  await writeFile(
    join(path, "Default", "Preferences"),
    JSON.stringify({
      partition: { default_zoom_level: { x: Math.log(2) / Math.log(1.2) } },
    }),
  );
  const context = await chromium.launchPersistentContext(path, {
    executablePath: process.env.CHROMIUM_PATH,
    viewport: null,
    args: ["--window-size=1440,1000"],
    reducedMotion: "reduce",
    forcedColors: "active",
  });
  try {
    const p = context.pages()[0];
    await p.goto(new URL("/studio/doc0", info.project.use.baseURL).href);
    const editor = p.locator(".sheet .tiptap");
    await expect(editor).toBeVisible();
    expect(await p.evaluate(() => devicePixelRatio)).toBeCloseTo(2, 1);
    await expect(p.locator(".canvas")).toHaveAttribute(
      "data-continuous",
      "true",
    );
    await expect(editor.getByText("PRIMERA. Objeto")).toBeInViewport({
      ratio: 1,
    });
    await p.keyboard.press("Tab");
    await expect(
      p.getByRole("link", { name: "Saltar al contenido" }),
    ).toBeFocused();
    const explorer = p.getByRole("button", {
      name: "Mostrar esquema",
      exact: true,
    });
    await explorer.focus();
    await p.keyboard.press("Enter");
    const clause = p.getByRole("button", { name: "TERCERA. Renovación" });
    await clause.focus();
    await p.keyboard.press("Enter");
    await expect(editor).toBeFocused();
    await documentMenu(p, "Vista de páginas");
    await p.getByRole("button", { name: /Vista y zoom/ }).click();
    await p.getByRole("button", { name: "Papel", exact: true }).click();
    await expect(p.locator(".canvas")).toHaveAttribute(
      "data-continuous",
      "false",
    );
    expect(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  } finally {
    await context.close();
  }
});
