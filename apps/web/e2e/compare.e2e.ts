import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { dataKey, type DB } from "../src/features/overview/model";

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

test("un redline no pasa por texto vigente hasta resolver sus cambios", async ({
  page,
}) => {
  await page.goto("/compare/doc0/doc0");
  await page.getByRole("button", { name: "Exportar redline" }).click();
  await expect(page).toHaveURL(/studio\//);
  const editor = page.locator(".sheet .tiptap");
  await expect(editor.locator("del").first()).toContainText("60");
  const stored = () =>
    page.evaluate((key) => {
      const db = JSON.parse(localStorage.getItem(key)!) as DB;
      return db.items.find((i) => i.name.startsWith("Redline"))!.text;
    }, dataKey);
  await editor.press("Control+End");
  await page.keyboard.type(" Fin");
  await expect.poll(stored).toContain("Fin");
  expect(await stored()).not.toContain("60 días");
  await page.getByRole("button", { name: "Panel del documento" }).click();
  await page.getByRole("tab", { name: /^Comentarios/ }).click();
  await page.getByRole("button", { name: "Aceptar todos" }).click();
  await expect(editor.locator("del, ins")).toHaveCount(0);
  await expect(editor).toContainText("30 días");
});

test("copiar no lleva texto tachado y rechazar devuelve el original", async ({
  page,
}) => {
  await page.goto("/compare/doc0/doc0");
  await page.getByRole("button", { name: "Exportar redline" }).click();
  const editor = page.locator(".sheet .tiptap");
  await expect(editor.locator("del").first()).toContainText("60");
  await editor.press("Control+a");
  const copied = await page.evaluate(() => {
    const data = new DataTransfer();
    document.querySelector(".sheet .tiptap")!.dispatchEvent(
      new ClipboardEvent("copy", {
        clipboardData: data,
        bubbles: true,
        cancelable: true,
      }),
    );
    return data.getData("text/html") + data.getData("text/plain");
  });
  expect(copied).toContain("30 días");
  expect(copied).not.toMatch(/60 días|<del|<ins|data-author/);
  await editor.press("Control+End");
  await page.keyboard.type(" SIN MARCA");
  await page.getByRole("button", { name: "Panel del documento" }).click();
  await page.getByRole("tab", { name: /^Comentarios/ }).click();
  await page.getByRole("button", { name: "Rechazar todos" }).click();
  await expect(editor).toContainText("60 días");
  await expect(editor).not.toContainText("SIN MARCA");
  await expect(editor.locator("del, ins")).toHaveCount(0);
});

test("rechazar vuelve al inicio del seguimiento aunque haya versiones nuevas", async ({
  page,
}) => {
  await page.goto("/compare/doc0/doc0");
  await page.getByRole("button", { name: "Exportar redline" }).click();
  await expect(page).toHaveURL(/studio\//);
  // What an agent edit leaves while tracking: one more version at the end.
  const id = new URL(page.url()).pathname.split("/")[2];
  await page.evaluate(
    ([key, id]) => {
      const db = JSON.parse(localStorage.getItem(key)!) as DB;
      const doc = db.items.find((i) => i.id === id)!;
      doc.versions!.push({
        name: doc.name,
        text: "Antes del cambio del agente",
        at: Date.now(),
      });
      localStorage.setItem(key, JSON.stringify(db));
    },
    [dataKey, id],
  );
  await page.reload();
  const panel = async () => {
    await page.getByRole("button", { name: "Panel del documento" }).click();
    await page.getByRole("tab", { name: /^Comentarios/ }).click();
  };
  await panel();
  await page.getByRole("button", { name: "Revisar uno a uno" }).click();
  await expect(page).toHaveURL(/compare\/[^/]+\/[^/]+\/0$/);
  await page.goBack();
  await panel();
  await page.getByRole("button", { name: "Rechazar todos" }).click();
  await expect(page.locator(".sheet .tiptap")).toContainText("60 días");
});
