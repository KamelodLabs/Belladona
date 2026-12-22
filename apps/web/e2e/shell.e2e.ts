import { test, expect } from "@playwright/test";

for (const [width, height] of [
  [390, 844],
  [1280, 800],
] as const)
  for (const route of ["cases", "reviews"])
    test(`el agente flotante queda en la esquina inferior derecha ${width}px ${route}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height });
      await page.goto("/" + route);
      const dock = page.locator(".agentDock");
      await expect(dock).toBeVisible();
      const box = (await dock.boundingBox())!;
      expect(box.x + box.width).toBeGreaterThan(width - 40);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
      expect(box.y + box.height).toBeGreaterThan(height - 140);
      expect(box.y + box.height).toBeLessThanOrEqual(height);
      expect(box.width).toBe(box.height);
      if (width < 900) {
        const bar = (await page.locator(".bottom").boundingBox())!;
        expect(box.y + box.height).toBeLessThanOrEqual(bar.y);
      }
    });

test("la barra inferior móvil tiene material, línea fina y no deforma el orbe", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/cases/exp0");
  const bar = await page.locator(".bottom").evaluate((e) => {
    const s = getComputedStyle(e);
    return [s.backdropFilter, s.borderTopWidth, s.position];
  });
  expect(bar[0]).toContain("blur");
  expect(bar[1]).not.toBe("0px");
  expect(bar[2]).toBe("sticky");
  const orb = (await page.locator(".mobileAgent .orb").boundingBox())!;
  expect(orb.width).toBe(orb.height);
});

const routes = [
  "assistant",
  "cases",
  "cases/exp0",
  "cases/exp0/docs",
  "cases/exp0/chats",
  "cases/exp0/reviews",
  "cases/exp0/tasks",
  "cases/exp0/activity",
  "cases/exp0/shared",
  "clients",
  "clients/cli0",
  "library",
  "calendar",
  "reviews",
  "compare",
  "guides",
  "tools",
  "templates",
  "forms",
  "flows",
  "history",
  "settings",
  "settings/firm",
  "settings/team",
  "onboarding",
  "login",
  "lab",
  "p/invalid",
];
for (const route of routes)
  test(
    "ninguna ruta desborda en horizontal a 360px: " + route,
    async ({ page }) => {
      await page.setViewportSize({ width: 360, height: 740 });
      await page.goto("/" + route);
      await page.locator("h1").first().waitFor();
      const overflow = await page.evaluate(() => {
        const el = document.documentElement;
        return [
          el.scrollWidth - el.clientWidth,
          document.body.scrollWidth - document.body.clientWidth,
          ...[...document.querySelectorAll("main")].map(
            (m) => m.scrollWidth - m.clientWidth,
          ),
        ];
      });
      expect(Math.max(...overflow)).toBeLessThanOrEqual(0);
    },
  );

test("el aviso sale con transición y permanece hasta terminar", async ({
  page,
}) => {
  await page.goto("/cases");
  await page.evaluate(() => {
    const seen: string[] = ((window as never as { seen: string[] }).seen = []);
    new MutationObserver(() => {
      const t = document.querySelector<HTMLElement>(".toast");
      if (t) seen.push(t.dataset.open!);
    }).observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
    });
  });
  await page.getByRole("button", { name: "Guardar vista" }).click();
  await page.getByRole("dialog").locator("textarea").fill("Mi vista");
  await page.getByRole("button", { name: "Guardar", exact: true }).click();
  await expect(page.locator(".toast")).toHaveText("Vista guardada");
  // The design keeps a toast for at least ten seconds (layer rules).
  await expect(page.locator(".toast")).toHaveCount(0, { timeout: 14000 });
  const seen = await page.evaluate(
    () => (window as never as { seen: string[] }).seen,
  );
  expect(seen[0]).toBe("true");
  expect(seen).toContain("false");
});

test("en móvil el diálogo es una hoja inferior con asa", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/cases");
  await page.getByRole("button", { name: "Nuevo expediente" }).first().click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog.locator(".grabber")).toBeVisible();
  await expect
    .poll(async () => {
      const b = (await dialog.boundingBox())!;
      return Math.round(b.y + b.height);
    })
    .toBe(844);
  expect((await dialog.boundingBox())!.width).toBe(390);
});

test("en el teléfono el agente flotante se aparta al bajar y vuelve al subir sin dejar de ser accesible", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/calendar");
  const dock = page.locator(".agentDock");
  await expect(dock).toBeVisible();
  const scroll = (top: number) =>
    page.evaluate((y) => {
      const list = [...document.querySelectorAll("main, main > section")]
        .reverse()
        .find((el) => el.scrollHeight > el.clientHeight + 100);
      (list ?? document.scrollingElement)!.scrollTo(0, y);
    }, top);
  await scroll(400);
  await expect(dock).toHaveAttribute("data-hidden", "true");
  await expect(dock).toHaveCSS("opacity", "0");
  await expect(dock).toBeAttached();
  await expect(dock).not.toHaveAttribute("aria-hidden");
  await dock.focus();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  await expect(dock).toHaveCSS("opacity", "1");
  await scroll(100);
  await expect(dock).toHaveAttribute("data-hidden", "false");
  await expect(dock).toHaveCSS("opacity", "1");
});
