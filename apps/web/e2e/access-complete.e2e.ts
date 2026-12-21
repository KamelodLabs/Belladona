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
  await page.goto("/settings/security");
  await page.getByLabel("Segundo factor simulado").selectOption("Sí");
  await page.getByLabel("Sesión de demostración").selectOption("Compartida");
  await button(page, "Guardar preferencias").click();
  await page.reload();
  await expect(page.getByLabel("Sesión de demostración")).toHaveValue(
    "Compartida",
  );
  await button(page, "Salir de la demo").click();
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

for (const role of ["Propietario", "Editor", "Lector"]) {
  test(
    "permisos de " +
      role +
      " en equipo, despacho, integraciones, consumo y soporte",
    async ({ page }) => {
      test.setTimeout(60000);
      await page.goto("/settings/firm");
      await page.getByLabel("Simular rol").selectOption(role);
      await button(page, "Guardar preferencias").click();
      await page.reload();
      const reader = role === "Lector";
      await expect(page.getByLabel("Nombre comercial")).toBeEnabled({
        enabled: !reader,
      });
      await page.goto("/settings/team");
      const add = button(page, "Añadir integrante");
      await expect(add).toBeEnabled({ enabled: !reader });
      await expect(button(page, "Editar").first()).toBeEnabled({
        enabled: !reader,
      });
      if (!reader) {
        await add.click();
        const dialog = page.getByRole("dialog");
        await dialog.getByLabel("Nombre").fill("Revisor de prueba");
        await dialog.getByLabel("Correo").fill("equipo@example.test");
        await dialog.getByLabel("Rol simulado").selectOption("Lector");
        await dialog.locator("form .primary").click();
        await page.reload();
        const member = page
          .locator(".line")
          .filter({ hasText: "equipo@example.test" });
        await expect(member).toContainText("Lector");
        await member.getByRole("button", { name: "Editar" }).click();
        await dialog.getByLabel("Rol simulado").selectOption("Editor");
        await dialog.locator("form .primary").click();
        await expect(member).toContainText("Editor");
      }
      await page.goto("/settings/integrations");
      const integrations = page.locator(".settings .line button");
      await expect(integrations).toHaveCount(6);
      for (const toggle of await integrations.all()) {
        await expect(toggle).toBeEnabled({ enabled: !reader });
        if (!reader) await toggle.click();
      }
      await page.reload();
      await expect(
        page.locator(".settings .line button[aria-pressed=true]"),
      ).toHaveCount(reader ? 0 : 6);
      await page.goto("/settings/usage");
      for (const provider of ["Google", "Anthropic", "OpenAI", "Local"]) {
        const option = button(page, provider);
        await expect(option).toBeEnabled({ enabled: !reader });
        if (!reader) {
          await option.click();
          await expect(option).toHaveAttribute("aria-pressed", "true");
        }
      }
      await page.goto("/settings/support");
      const submit = button(page, "Registrar solicitud");
      await expect(submit).toBeEnabled({ enabled: !reader });
      if (!reader) {
        await page
          .getByLabel("Asunto", { exact: true })
          .fill("Prueba de soporte");
        await page.getByLabel("Mensaje", { exact: true }).fill("Ejemplo local");
        await submit.click();
        await page.goto("/settings/activity");
        await expect(page.locator(".settings")).toContainText(
          "Prueba de soporte",
        );
      }
      await page.goto("/settings/data");
      await expect(
        page.getByRole("button", { name: /Exportar registros/ }),
      ).toBeEnabled({ enabled: !reader });
      await expect(button(page, "Restablecer demostración")).toBeEnabled({
        enabled: !reader,
      });
    },
  );
}
test("una preferencia inexistente ofrece retorno sin exponer el formulario de perfil", async ({
  page,
}) => {
  await page.goto("/settings/constructor");
  await page.getByRole("link", { name: "Volver a configuración" }).click();
  await expect(page.getByLabel("Nombre", { exact: true })).toBeVisible();
});

test("el cambio de rol en otra pestaña bloquea la exportación que esperaba confirmación", async ({
  page,
}) => {
  await page.goto("/settings/data");
  let downloads = 0;
  page.on("download", () => downloads++);
  await page.getByRole("button", { name: /Exportar registros/ }).click();
  const other = await page.context().newPage();
  await other.goto("/settings/firm");
  await other.getByLabel("Simular rol").selectOption("Lector");
  await button(other, "Guardar preferencias").click();
  await expect(
    page.getByRole("button", {
      name: /Exportar registros/,
      includeHidden: true,
    }),
  ).toBeDisabled();
  await button(page, "Confirmar").click();
  await expect(page.getByText(/Los datos o permisos cambiaron/)).toBeVisible();
  expect(downloads).toBe(0);
});

test("el lector conserva ajustes personales pero no sobrescribe la configuración del agente del despacho", async ({
  page,
}) => {
  await page.goto("/settings/assistant");
  await page
    .getByLabel("Instrucciones del despacho")
    .fill("Indicar las fuentes");
  await page.getByLabel("Tono").selectOption("Conciso");
  await button(page, "Guardar preferencias").click();
  await page.goto("/settings/firm");
  await page.getByLabel("Simular rol").selectOption("Lector");
  await button(page, "Guardar preferencias").click();
  await page.goto("/settings/assistant");
  await expect(page.getByLabel("Instrucciones del despacho")).toHaveValue(
    "Indicar las fuentes",
  );
  await expect(page.getByLabel("Tono")).toBeDisabled();
  await expect(button(page, "Guardar preferencias")).toBeDisabled();
  await page.goto("/onboarding");
  await page.getByText("Cambiar rol simulado").click();
  await expect(page.getByLabel("Nombre comercial")).toBeDisabled();
  await page.goto("/settings/style");
  await page.getByLabel("Densidad").selectOption("compact");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-density", "compact");
});

test("una confirmación de restablecimiento abierta respeta el cambio a Lector", async ({
  page,
}) => {
  await page.goto("/settings/data");
  await button(page, "Restablecer demostración").click();
  const confirm = button(page, "Restablecer datos");
  await expect(confirm).toBeEnabled();
  const other = await page.context().newPage();
  await other.goto("/settings/firm");
  await other.getByLabel("Simular rol").selectOption("Lector");
  await button(other, "Guardar preferencias").click();
  await expect(confirm).toBeDisabled();
  await page.keyboard.press("Escape");
  await expect(button(page, "Restablecer demostración")).toBeDisabled();
  expect((await read(page)).prefs.role).toBe("Lector");
});
