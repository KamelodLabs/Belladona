import { expect, test, type Page } from "@playwright/test";
import { dataKey, type DB } from "../src/features/overview/model";

const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
const read = (page: Page) =>
  page.evaluate((key) => JSON.parse(localStorage.getItem(key)!) as DB, dataKey);

test("registro, confirmación, regreso al acceso, recuperación y SSO con segundo factor", async ({
  page,
}) => {
  await page.goto("/login");
  const next = button(page, "Continuar");
  const password = page.getByLabel("Contraseña ficticia");
  const sample = "Clave de simulación 42";
  await page.getByText("Registro", { exact: true }).click();
  await next.click();
  await expect(password).toBeFocused();
  await password.fill(sample);
  await next.click();
  await expect(page).toHaveURL("/confirm");
  await next.click();
  await expect(page).toHaveURL("/onboarding");
  await next.click();
  await next.click();
  await page.getByText("Volver al acceso").click();
  await expect(next).toBeVisible();
  await expect(password).toHaveValue("");
  await page.getByText("Olvidé mi contraseña").click();
  await next.click();
  await expect(page).toHaveURL("/reset");
  await password.fill(sample);
  await next.click();
  await expect(page).toHaveURL("/login");
  await password.fill(sample);
  await next.click();
  await expect(page).toHaveURL("/");
  await page.locator(".appAccount").click();
  await page.getByRole("menuitem", { name: "Cerrar sesión" }).click();
  // No screen draws the second-factor switch any more; the gate stays.
  await page.evaluate(() => {
    const key = "galeeuz-workspace-v1";
    const db = JSON.parse(localStorage.getItem(key)!);
    db.prefs.mfa = "Sí";
    localStorage.setItem(key, JSON.stringify(db));
  });
  await page.reload();
  await page.getByText("SSO", { exact: true }).click();
  await next.click();
  const code = page.getByLabel(/Código de prueba/);
  await code.fill("012345");
  await next.click();
  await expect(page).toHaveURL("/verify");
  await code.fill("123456");
  await next.click();
  await expect(page).toHaveURL("/");
  expect(JSON.stringify(await read(page))).not.toContain(sample);
});

test("una preferencia inexistente no expone el formulario de perfil", async ({
  page,
}) => {
  await page.goto("/settings/constructor");
  await expect(page.locator("main h1")).toHaveText("No encontrado");
  await expect(page.getByLabel("Nombre", { exact: true })).toHaveCount(0);
});
