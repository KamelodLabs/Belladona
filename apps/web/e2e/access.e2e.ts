import { expect, test, type Page } from "@playwright/test";

const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
const code = (page: Page) => page.getByLabel("Código de 6 dígitos");

test("entrar con correo y código vuelve a la dirección pedida", async ({
  page,
}) => {
  await page.goto("/login?next=/cases");
  await page.getByLabel("Correo").fill("nadie@ejemplo.test");
  await button(page, "Continuar").click();
  await expect(page).toHaveURL("/verify");
  await code(page).fill("615 902");
  await button(page, "Entrar").click();
  await expect(page.locator("main [role=alert]")).toContainText("no coincide");
  await expect(button(page, "Entrar")).toBeDisabled();
  await code(page).fill("123456");
  await button(page, "Entrar").click();
  await expect(page).toHaveURL("/cases");
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain(
    "nadie@ejemplo.test",
  );
});

test("crear despacho se detiene en el pago sin configurar", async ({
  page,
}) => {
  const outside: string[] = [];
  page.on("request", (r) => {
    if (!r.url().startsWith("http://127.0.0.1")) outside.push(r.url());
  });
  await page.goto("/signup/plan");
  await expect(page).toHaveURL("/signup");
  await page.getByLabel("Nombre del despacho").fill("Ibarra & Solís Abogados");
  await page.getByLabel("Tu nombre").fill("Mariana Solís");
  const email = page.getByLabel("Correo de trabajo");
  await email.fill("msolis@gmail.com");
  await button(page, "Enviar código").click();
  await expect(page.getByText("un buzón público")).toBeVisible();
  await email.fill("msolis@ibarrasolis.mx");
  await button(page, "Enviar código").click();
  await code(page).fill("123456");
  await button(page, "Continuar").click();
  await expect(page).toHaveURL("/signup/plan");
  await expect(button(page, "Empezar la prueba")).toBeDisabled();
  await expect(page.locator("main input")).toHaveCount(0);
  // The team screen is reached once a card starts the trial.
  await page.evaluate(() => {
    history.pushState(null, "", "/signup/team");
    dispatchEvent(new PopStateEvent("popstate"));
  });
  await page.getByLabel("Correo").first().fill("dibarra@ibarrasolis.mx");
  await button(page, "Enviar invitaciones y continuar").click();
  await expect(page).toHaveURL("/onboarding");
  expect(outside).toEqual([]);
});

test("la invitación abre, y la vencida no dice de quién era", async ({
  page,
}) => {
  await page.goto("/invite/ejemplo");
  await expect(page.locator("h1")).toHaveText(
    "Únete a Ibarra & Solís Abogados",
  );
  await expect(page.getByLabel("Correo de la invitación")).toHaveAttribute(
    "readonly",
  );
  await page.getByLabel("Tu nombre").fill("Fernanda Rueda");
  await button(page, "Enviar código y unirme").click();
  await expect(page).toHaveURL("/verify");
  await page.goto("/invite/vencida");
  await expect(page.locator("h1")).toHaveText("Esta invitación venció");
  await expect(page.locator("main")).not.toContainText("Ibarra");
});

test("el primer uso guarda lo elegido y no lo omitido", async ({ page }) => {
  await page.goto("/onboarding");
  await button(page, "Arbitraje").click();
  await button(page, "Omitir Jurisdicciones").click();
  await button(page, "Guardar y entrar").click();
  await expect(page).toHaveURL("/");
  const stored = await page.evaluate(() => JSON.stringify(localStorage));
  expect(stored).toContain("Arbitraje");
  expect(stored).not.toContain("México · federal");
});

test("una preferencia inexistente no expone el formulario de perfil", async ({
  page,
}) => {
  await page.goto("/settings/constructor");
  await expect(page.locator("main h1")).toHaveText("No encontrado");
  await expect(page.getByLabel("Nombre", { exact: true })).toHaveCount(0);
});

test("sin sesión el espacio lleva a entrar y vuelve a la misma dirección", async ({
  page,
}) => {
  const response = await page.goto("/cases");
  expect(response!.headers()["content-security-policy"]).toContain(
    "object-src 'none'",
  );
  await page.locator(".appAccount").click();
  await page.getByRole("menuitem", { name: "Cerrar sesión" }).click();
  await expect(page).toHaveURL("/login");
  await page.goto("/cases?view=clients");
  await expect(page).toHaveURL("/login?next=%2Fcases%3Fview%3Dclients");
  await page.getByLabel("Correo").fill("nadie@ejemplo.test");
  await button(page, "Continuar").click();
  await code(page).fill("123456");
  await button(page, "Entrar").click();
  await expect(page).toHaveURL("/cases?view=clients");
});

test("la invitación de otro correo ofrece salida", async ({ page }) => {
  await page.goto("/invite/otra-cuenta");
  await button(page, "Usar otro correo").click();
  await expect(page.locator("h1")).toHaveText(
    "Únete a Ibarra & Solís Abogados",
  );
});

test("Otra agrega un área en el primer uso", async ({ page }) => {
  await page.goto("/onboarding");
  await page
    .getByRole("group", { name: "Áreas de práctica" })
    .getByRole("button", { name: "Otra" })
    .click();
  await page.getByLabel("Otra área").fill("Aduanero");
  await page.getByLabel("Otra área").press("Enter");
  await expect(button(page, "Aduanero")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});
