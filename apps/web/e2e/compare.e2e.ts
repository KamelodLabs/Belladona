import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test("comparar: cada cambio se marca como revisado y se conserva", async ({
  page,
}) => {
  await page.goto("/compare/doc0/doc0");
  await expect(page.getByText("0 de 2 revisados")).toBeVisible();
  await page
    .getByRole("checkbox", { name: /^Revisado:/ })
    .first()
    .check({ force: true });
  await expect(page.getByText("1 de 2 revisados")).toBeVisible();
  await page.reload();
  await expect(page.getByText("1 de 2 revisados")).toBeVisible();
});

test("comparar: lado a lado o en línea, sin fallos de accesibilidad", async ({
  page,
}) => {
  await page.goto("/compare/doc0/doc0");
  await expect(page.getByText("Desplazamiento sincronizado")).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.getByRole("radio", { name: "En línea" }).check({ force: true });
  await expect(page).toHaveURL(/view=inline/);
  await expect(
    page.getByRole("region", { name: "Texto comparado" }),
  ).toBeVisible();
  await page.getByTitle("Versión anterior").click();
  await page.getByRole("menuitemradio", { name: /^v2/ }).click();
  await expect(page.getByText("Elige con qué comparar")).toBeVisible();
});

test("comparar en teléfono no desborda", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/compare/doc0/doc0");
  await expect(page.getByRole("heading", { name: "Comparar" })).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});
