import { openTools } from "./studio";
import { expect, test } from "@playwright/test";

test("las rutas anidadas no aceptan registros ajenos ni segmentos sobrantes", async ({
  page,
}) => {
  for (const path of [
    "compare/exp0/doc0",
    "compare/doc0/cli0",
    "compare/doc0/doc0/12",
    "cases/exp0/docs/doc0",
    "cases/exp0/no-existe",
    "assistant/exp0/doc0",
    "reviews/new/doc0",
    "studio/doc0/extra",
    "library/doc0/extra",
    "templates/exp0/extra",
  ]) {
    await page.goto("/" + path);
    await expect(page.locator("main h1")).toHaveText("No encontrado");
    await expect(page.locator("main")).not.toContainText(
      "La renovación será automática",
    );
  }
  await page.goto("/cases/exp0/summary?share=new");
  await page.getByRole("button", { name: "Crear enlace" }).click();
  await page.locator(".checklist button").first().click();
  await page.locator("dialog .primary").click();
  const link = await page
    .getByLabel("Enlace", { exact: true })
    .first()
    .inputValue();
  await page.goto(link + "/otro");
  await expect(page.locator("main h1")).toHaveText("Enlace inválido");
  await page.goto(link);
  await expect(page.locator("main summary")).toHaveCount(1);
});

test("el fragmento de comparación conserva destino al recargar y avisa si falta", async ({
  page,
}) => {
  await page.goto("/compare/doc0/doc0");
  const link = page.locator("a[href^='#change']").last();
  const fragment = await link.getAttribute("href");
  await link.click();
  const target = page.locator(fragment!);
  await expect(target).toBeFocused();
  await page.reload();
  await expect(target).toBeFocused();
  await expect(target).toBeInViewport();
  await page.goto("/compare/doc0/doc0#change999999");
  await expect(page.getByRole("status")).toContainText(
    "No se encontró el cambio",
  );
  await page.goBack();
  await expect(target).toBeFocused();
});

test("el editor rechaza direcciones malformadas y mantiene un enlace HTTPS con fragmento", async ({
  page,
}) => {
  await page.goto("/studio/doc0");
  const editor = page.locator(".sheet .tiptap");
  const press = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  const insert = async (value: string) => {
    await openTools(page);
    await editor.press("Control+End");
    await press("Insertar");
    await press("Enlace");
    await page.getByRole("dialog").getByRole("textbox").fill(value);
    await press("Guardar");
  };
  for (const url of [
    "https://",
    "https://ejemplo.test:99999",
    "https://usuario:clave@ejemplo.test",
    "https://ejemplo.test/%zz",
    "javascript:void(0)",
    "data:text/plain,prueba",
  ]) {
    await insert(url);
    await expect(
      page.getByRole("status").filter({ hasText: "HTTPS válida" }),
    ).toBeVisible();
    await expect(editor.locator("a")).toHaveCount(0);
  }
  const value = "https://ejemplo.test/contrato#aviso";
  await insert(value);
  await page.reload();
  const link = editor.locator("a");
  await expect(link).toHaveAttribute("href", value);
  await expect(link).toHaveAttribute("rel", /noreferrer/);
  await openTools(page);
  await link.click();
  await press("Insertar");
  await expect(
    page.getByRole("link", { name: "Abrir enlace en otra pestaña" }),
  ).toHaveAttribute("href", value);
  await press("Quitar enlace");
  await expect(editor.locator("a")).toHaveCount(0);
  await expect(editor).toContainText(value);
});
