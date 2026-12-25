import { openPanel, discardTracked } from "./studio";
import { expect, test, type Page } from "@playwright/test";
import type { RichText } from "../src/contracts";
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
  await openPanel(page, "Cambios");
  await page
    .getByRole("checkbox", { name: "Vista previa sin cambios" })
    .check();
  await page.getByRole("button", { name: "Aceptar todos" }).click();
  await page.getByRole("button", { name: /^Aceptar \d+ cambios?$/ }).click();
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
  await discardTracked(page);
  await expect(editor).toContainText("60 días");
  await expect(editor).not.toContainText("SIN MARCA");
  await expect(editor.locator("del, ins")).toHaveCount(0);
});

async function redlineChanges(page: Page) {
  await page.goto("/compare/doc0/doc0");
  await page.getByRole("button", { name: "Exportar redline" }).click();
  await expect(page.locator(".sheet .tiptap del").first()).toContainText("60");
  await openPanel(page, "Cambios");
  return page.getByRole("region", { name: "Cambios pendientes" });
}

test("cada cambio se decide por separado y todos tras la vista previa", async ({
  page,
}) => {
  const panel = await redlineChanges(page);
  const editor = page.locator(".sheet .tiptap");
  const all = panel.getByRole("button", { name: "Aceptar todos" });
  await expect(all).toBeDisabled();
  await panel.getByRole("checkbox").check();
  await expect(editor.locator("del").first()).toBeHidden();
  await expect(all).toBeEnabled();
  await panel.getByRole("checkbox").uncheck();
  await panel.getByRole("button", { name: "Aceptar", exact: true }).click();
  await panel.getByRole("button", { name: "Rechazar", exact: true }).click();
  await expect(editor.locator("del, ins")).toHaveCount(0);
  await expect(editor).toContainText("30 días");
  await expect(editor).toContainText("5 %");
  // The redline flattened the styles, so closing it is still a decision, and
  // the export dialog says which one.
  await page.getByRole("button", { name: "Exportar", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: /^Exportar / });
  await expect(dialog.getByRole("alert")).toContainText(
    "No quedan cambios marcados",
  );
  await dialog.getByRole("button", { name: "Ver cambios" }).click();
  await page.getByRole("button", { name: "Aceptar todos" }).click();
  await expect(editor).toContainText("30 días");
});

test("decidir uno a uno mueve el original y cierra el seguimiento", async ({
  page,
}) => {
  await redlineChanges(page);
  const id = new URL(page.url()).pathname.split("/")[2];
  // An original that differs from the redline only by its marks.
  await page.evaluate(
    ([key, id]) => {
      const db = JSON.parse(localStorage.getItem(key)!) as DB;
      const doc = db.items.find((i) => i.id === id)!;
      const strip = (n: RichText): RichText => ({
        ...n,
        ...(n.marks && { marks: [] }),
        ...(n.content && {
          content: n.content
            .filter((c) => !c.marks?.some((m) => m.type === "insertion"))
            .map(strip),
        }),
      });
      doc.versions![0]!.json = strip(doc.json!);
      localStorage.setItem(key, JSON.stringify(db));
    },
    [dataKey, id],
  );
  await page.reload();
  await openPanel(page, "Cambios");
  const panel = page.getByRole("region", { name: "Cambios pendientes" });
  await panel.getByRole("button", { name: "Aceptar", exact: true }).click();
  await panel.getByRole("button", { name: "Rechazar", exact: true }).click();
  await expect(page.getByText("No hay cambios pendientes.")).toBeVisible();
});

test("comparar: la versión nueva elegida se conserva y una versión vacía no es un escaneo", async ({
  page,
  context,
}) => {
  await context.clearCookies();
  await page.goto("/compare/addendum/addendum/0?to=2");
  // Every sample version has text: empty the first one.
  await expect(page.getByTitle("Versión nueva")).toBeVisible();
  await page.evaluate((key) => {
    const db = JSON.parse(localStorage.getItem(key)!);
    const doc = db.items.find((i: { id: string }) => i.id === "addendum");
    doc.versions[0] = { ...doc.versions[0], text: "", json: undefined };
    localStorage.setItem(key, JSON.stringify(db));
  }, dataKey);
  await page.reload();
  await expect(
    page.getByText("Esta versión no tiene texto guardado"),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Reconocer texto y reintentar" }),
  ).toHaveCount(0);
  await page.goto("/compare/addendum/addendum/2");
  await page.getByTitle("Versión nueva").click();
  await page.getByRole("menuitemradio", { name: /^v3/ }).click();
  await expect(page).toHaveURL(/to=2/);
  await page.reload();
  await expect(page.getByTitle("Versión nueva")).toContainText("v3");
});
