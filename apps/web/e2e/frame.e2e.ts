import { expect, test, type Page } from "@playwright/test";

const ready = async (page: Page, path = "/cases") => {
  await page.goto(path);
  await page.getByRole("button", { name: /^Bandeja/ }).waitFor();
};

// Frame WNmxV: what the shell is at each drawn width.
for (const [width, side, rail, tabs] of [
  [1440, 248, 0, 0],
  [1280, 248, 0, 0],
  [1024, 0, 56, 0],
  [768, 0, 0, 1],
  [390, 0, 0, 1],
] as const)
  test("el marco se adapta a " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await ready(page);
    const wide = async (selector: string) =>
      (await page.locator(selector).count())
        ? Math.round((await page.locator(selector).boundingBox())!.width)
        : 0;
    expect(await wide("aside.appSide")).toBe(side);
    expect(await wide(".ui-rail")).toBe(rail);
    await expect(page.locator(".ui-tabbar")).toHaveCount(tabs);
    const header = page.locator(".appTop, .ui-mobile-header");
    expect(
      Math.round((await header.boundingBox())!.height),
    ).toBeLessThanOrEqual(53);
    if (width === 1024) expect(await wide(".appSearchTrigger")).toBe(32);
    if (tabs)
      expect(
        Math.round((await page.locator(".ui-tabbar").boundingBox())!.height),
      ).toBe(84);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  });

// Frame P203S: the keys the shell owns.
test("las teclas globales, de la paleta y de la Bandeja", async ({ page }) => {
  await ready(page);
  const palette = page.locator("dialog.appPalette");
  await page.keyboard.press("Control+k");
  await expect(palette).toBeVisible();
  const field = palette.getByRole("combobox");
  const active = () => field.getAttribute("aria-activedescendant");
  const first = await active();
  await page.keyboard.press("ArrowDown");
  expect(await active()).not.toBe(first);
  await page.keyboard.press("ArrowUp");
  expect(await active()).toBe(first);
  await page.keyboard.press("End");
  expect(await active()).not.toBe(first);
  await page.keyboard.press("Home");
  expect(await active()).toBe(first);
  await page.keyboard.press("Escape");
  await expect(palette).toHaveCount(0);

  await page.keyboard.press("Control+k");
  await field.fill("pago");
  await page.keyboard.press("Control+Enter");
  await expect(page).toHaveURL(/\/assistant\/new\//);
  await expect(page.getByLabel("Consulta", { exact: true })).toHaveValue(
    "pago",
  );

  await ready(page);
  await page.keyboard.press("Alt+n");
  await expect(page).toHaveURL(/\/assistant\/new\//);

  await ready(page);
  await page.keyboard.press("Alt+u");
  await expect(page).toHaveURL(/\/library$/);
  await ready(page);
  await page.keyboard.press("Alt+p");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");

  await ready(page);
  await page.evaluate(() => {
    const key = "galeeuz-workspace-v1";
    const db = JSON.parse(localStorage.getItem(key)!);
    // A notice with no card behind it is kept: it asks for no decision.
    const notice = (id: string, n: string) => ({
      id,
      type: "review_finished",
      group: "decision",
      values: { n },
      targetId: "x",
      at: Date.now(),
    });
    db.items.find((d: { id: string }) => d.id === "inbox").data.notices = [
      notice("k1", "2"),
      notice("k2", "3"),
    ];
    localStorage.setItem(key, JSON.stringify(db));
  });
  await page.reload();
  const bell = page.getByRole("button", { name: /^Bandeja/ });
  await bell.click();
  const inbox = page.getByRole("dialog", { name: "Bandeja" });
  const items = inbox.getByRole("listitem");
  await expect(items.first()).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(items.nth(1)).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("End");
  await expect(items.last()).toBeFocused();
  await page.keyboard.press("Home");
  await expect(items.first()).toBeFocused();
  const before = await items.count();
  await page.keyboard.press("e");
  await expect(items).toHaveCount(before - 1);
  await page.keyboard.press("Escape");
  await expect(inbox).toBeHidden();
});

test("con movimiento reducido las capas solo cambian de opacidad", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await ready(page);
  const moving = () =>
    page.evaluate(() =>
      document
        .getAnimations()
        // The rule: with reduced motion only opacity changes.
        .filter(
          (a) =>
            Number(a.effect!.getTiming().duration) > 1 &&
            (a as CSSTransition).transitionProperty !== "opacity",
        )
        .map((a) => {
          const { target } = a.effect as KeyframeEffect;
          const name =
            (a as CSSTransition).transitionProperty ??
            (a as CSSAnimation).animationName;
          return target?.className + " " + name;
        }),
    );
  for (const open of [
    () => page.keyboard.press("Control+k"),
    () => page.getByRole("button", { name: /^Bandeja/ }).click(),
    () => page.locator(".appAccount").click(),
  ]) {
    await open();
    expect(await moving()).toEqual([]);
    await page.keyboard.press("Escape");
  }
});
