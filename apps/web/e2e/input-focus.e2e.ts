import { expect, test, type Locator } from "@playwright/test";

const ring = (target: Locator) =>
  target.evaluate((el) => {
    const style = getComputedStyle(el);
    return style.outlineStyle !== "none" && parseFloat(style.outlineWidth) >= 2;
  });

for (const width of [1440, 390]) {
  test(
    "búsqueda, borrado y creación rápida conservan un foco inequívoco a " +
      width,
    async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await page.goto("/cases");
      const search = page.getByPlaceholder("Buscar expediente");
      const shell = page.locator(".find").filter({ has: search });
      await search.fill("Contrato");
      await expect(search).toBeFocused();
      expect(
        await shell.evaluate((el) => getComputedStyle(el).paddingInlineStart),
      ).toEqual("0px");
      expect(await ring(shell)).toBe(true);
      expect(await ring(search)).toBe(false);
      const size = await shell.boundingBox();
      await search.press("Tab");
      const clear = page.getByRole("button", { name: "Borrar búsqueda" });
      await expect(clear).toBeFocused();
      expect(await ring(clear)).toBe(true);
      expect(await ring(shell)).toBe(false);
      await clear.press("Enter");
      await expect(search).toBeFocused();
      await expect(search).toHaveValue("");
      expect((await shell.boundingBox())?.height).toEqual(size?.height);
      await page.goto("/calendar");
      const quick = page.locator(".quickTask");
      for (const name of ["task", "due"]) {
        const input = quick.locator('[name="' + name + '"]');
        await input.focus();
        expect(await ring(input)).toBe(true);
        expect(await ring(quick)).toBe(false);
      }
      expect(
        await quick.evaluate((el) => el.scrollWidth <= el.clientWidth),
      ).toBe(true);
    },
  );
}

test("alto contraste: el área de escritura cede el foco a las herramientas", async ({
  page,
}) => {
  await page.emulateMedia({ forcedColors: "active" });
  await page.goto("/");
  const input = page.getByLabel("Consulta", { exact: true });
  const composer = page.locator(".composer");
  await input.focus();
  expect(await ring(composer)).toBe(true);
  expect(await ring(input)).toBe(false);
  await input.press("Tab");
  expect(await ring(composer)).toBe(false);
  expect(await ring(page.locator(":focus"))).toBe(true);
});

test("la búsqueda compartida no se recorta en móvil", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of [
    "/clients",
    "/library",
    "/reviews",
    "/settings/account",
    "/templates",
    "/studio",
  ]) {
    await page.goto(path);
    const shell = page.locator(".find").first();
    const input = shell.locator("input");
    await input.fill("prueba");
    await expect(input).toBeFocused();
    expect(await ring(shell), path).toBe(true);
    expect(await ring(input), path).toBe(false);
    expect(
      await shell.evaluate(
        (el) =>
          el.scrollWidth <= el.clientWidth &&
          el.getBoundingClientRect().right <= window.innerWidth,
      ),
      path,
    ).toBe(true);
  }
});

test("el comentario móvil enfocado integra el borde y mantiene el contraste", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/studio/doc0");
  await page.locator(".sheet .tiptap").press("Control+Alt+m");
  const input = page.getByLabel("Nuevo comentario");
  for (const forcedColors of ["none", "active"] as const) {
    await page.emulateMedia({ forcedColors });
    await expect(input).toBeFocused();
    expect(await ring(input)).toBe(true);
    await expect(input).toHaveCSS("outline-offset", "-1px");
    await expect(input).toHaveCSS("resize", "vertical");
    expect(await ring(page.locator(".threadDraft"))).toBe(false);
  }
});
