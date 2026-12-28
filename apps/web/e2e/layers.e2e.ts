import { expect, test, type Page } from "@playwright/test";

// The component page only exists under `next dev` (see playwright.config.ts).
test.use({ baseURL: "http://127.0.0.1:3841" });

async function lab(page: Page) {
  await page.goto("/lab", { timeout: 60000 });
  await page.waitForLoadState("networkidle");
  return page.locator("#xUxdo, #layers");
}

// Components spec, "Layer rules": open, close, where the focus goes.
const layers = [
  {
    name: "menú",
    opener: "Tipo",
    layer: (page: Page) => page.getByRole("menu", { name: "Tipo" }).first(),
    exits: ["Escape", "outside", "Tab"],
  },
  {
    name: "diálogo",
    opener: "Abrir diálogo",
    layer: (page: Page) =>
      page.getByRole("dialog", { name: "Exportar Addendum 2026" }),
    exits: ["Escape", "outside", "Cerrar", "Cancelar"],
  },
  {
    name: "panel lateral",
    opener: "Abrir panel",
    layer: (page: Page) =>
      page.getByRole("complementary", { name: "Versiones" }).last(),
    exits: ["Escape", "Cerrar"],
  },
];

for (const { name, opener, layer, exits } of layers)
  for (const exit of exits)
    test(`${name}: ${exit} cierra la capa`, async ({ page }) => {
      const scope = await lab(page);
      const trigger = scope
        .getByRole("button", { name: opener, exact: true })
        .first();
      await trigger.click();
      await expect(layer(page)).toBeVisible();
      if (exit === "outside") await page.mouse.click(5, 5);
      else if (exit === "Escape" || exit === "Tab")
        await page.keyboard.press(exit);
      else await layer(page).getByRole("button", { name: exit }).click();
      await expect(layer(page)).toBeHidden();
      // Tab moves on and a click outside lands elsewhere.
      if (exit !== "Tab") await expect(trigger).toBeFocused();
    });

test("el panel lateral no se cierra al pulsar fuera", async ({ page }) => {
  const scope = await lab(page);
  await scope.getByRole("button", { name: "Abrir panel" }).click();
  await page.mouse.click(5, 5);
  await expect(
    page.getByRole("heading", { name: "Versiones" }).last(),
  ).toBeVisible();
});

test("Escape cierra solo la capa superior", async ({ page }) => {
  const scope = await lab(page);
  await scope.getByRole("button", { name: "Abrir panel" }).click();
  const panel = page.getByRole("complementary", { name: "Versiones" }).last();
  await panel.getByRole("button", { name: "Tipo" }).click();
  await expect(panel.getByRole("menu")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(panel.getByRole("menu")).toBeHidden();
  await expect(panel).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();
});

test("con datos sin guardar el diálogo pregunta antes de cerrar", async ({
  page,
}) => {
  const scope = await lab(page);
  await scope.getByRole("button", { name: "Abrir diálogo" }).click();
  const dialog = page.getByRole("dialog", { name: "Exportar Addendum 2026" });
  await dialog.getByLabel("Nombre del archivo").fill("borrador");
  await page.keyboard.press("Escape");
  const ask = page.getByRole("dialog", { name: "¿Descartar los cambios?" });
  await expect(
    ask.getByRole("button", { name: "Seguir editando" }),
  ).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(ask).toBeHidden();
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await ask.getByRole("button", { name: "Descartar" }).click();
  await expect(dialog).toBeHidden();
});

test("el aviso no toma el foco y Escape lo cierra con el foco dentro", async ({
  page,
}) => {
  const scope = await lab(page);
  const trigger = scope.getByRole("button", { name: "Mostrar aviso" });
  await trigger.click();
  const toast = page.locator(".toast");
  await expect(toast).toBeVisible();
  await expect(trigger).toBeFocused();
  await toast.getByRole("button", { name: "Cerrar aviso" }).focus();
  await page.keyboard.press("Escape");
  await expect(toast).toHaveCount(0);
});
