// `Despacho`: tabs, permissions, publishing and the read-only phone.
import { expect, test, type Page } from "@playwright/test";

/** Demotes the session from a second tab, as an administrator would. */
async function readOnly(other: Page) {
  await other.goto("/firm/settings/profile");
  await other.evaluate(() => {
    const key = "galeeuz-workspace-v1";
    const db = JSON.parse(localStorage.getItem(key)!);
    db.prefs.role = "Lector";
    localStorage.setItem(key, JSON.stringify(db));
  });
}

test("invitar valida el correo y marca a quien está fuera del dominio", async ({
  page,
}) => {
  await page.goto("/firm/team");
  const email = page.getByLabel("Invitar por correo");
  await email.fill("sin-arroba");
  await page.getByRole("button", { name: "Enviar invitación" }).click();
  await expect(page.locator(".toast")).toContainText("correo válido");
  await email.fill("perito@otra.mx");
  await page.getByRole("button", { name: "Enviar invitación" }).click();
  const pending = page.getByRole("list", { name: "Invitaciones pendientes" });
  await expect(pending).toContainText("perito@otra.mx");
  await page.reload();
  await expect(pending).toContainText("Externo");
});

test("un borrador no cambia la versión hasta publicarlo y queda en auditoría", async ({
  page,
}) => {
  await page.goto("/firm/playbooks");
  await page.getByRole("link", { name: "Contratos de suministro" }).click();
  await expect(page.getByText("Versión 1 · publicada")).toBeVisible();
  await page.getByRole("button", { name: "Editar Estándar" }).click();
  await page.getByLabel("Redacción").fill("Máximo 4 %");
  await page.getByRole("button", { name: "Guardar en el borrador" }).click();
  await expect(page.getByText("Versión 1 · publicada")).toBeVisible();
  await page.getByRole("button", { name: "Publicar cambios" }).click();
  await page.getByRole("button", { name: "Publicar versión 2" }).click();
  await expect(page.getByText("Versión 2 · publicada")).toBeVisible();
  await page.goto("/firm/audit");
  await expect(page.getByRole("table")).toContainText(
    "publicó la versión 2 de",
  );
});

test("un invitado no ve equipo, playbooks ni auditoría", async ({ page }) => {
  await page.goto("/firm/team");
  await page.getByRole("table", { name: "Equipo" }).waitFor();
  await page.evaluate(() => {
    const key = "galeeuz-workspace-v1";
    const db = JSON.parse(localStorage.getItem(key)!);
    db.prefs.external = "Sí";
    localStorage.setItem(key, JSON.stringify(db));
  });
  for (const path of ["/firm/team", "/firm/playbooks", "/firm/audit"]) {
    await page.goto(path);
    await expect(page.locator("main h1")).toBeVisible();
    await expect(page.locator(".fm-table")).toHaveCount(0);
  }
  await page.goto("/firm/settings/profile");
  await expect(page.getByLabel("Nombre", { exact: true })).toBeDisabled();
});

test("el perfil guarda tema e idioma; el despacho guarda su nombre", async ({
  page,
}) => {
  await page.goto("/firm/settings/profile");
  await page.getByText("Oscuro", { exact: true }).click();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.goto("/firm/settings/firm");
  const name = page.getByLabel("Nombre del despacho");
  await name.fill("López Legal");
  await name.blur();
  await page.reload();
  await expect(name).toHaveValue("López Legal");
});

test("cancelar la exportación no descarga y confirmarla sí", async ({
  page,
}) => {
  await page.goto("/firm/settings/security");
  const ask = page.getByRole("button", { name: "Solicitar exportación" });
  await ask.click();
  await page.getByRole("button", { name: "Cancelar" }).click();
  await ask.click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Confirmar" }).click();
  expect((await download).suggestedFilename()).toBe("galeeuz.json");
});

test("usar una plantilla abre un borrador en el editor", async ({ page }) => {
  await page.goto("/firm/templates");
  await page.getByRole("button", { name: "Usar plantilla" }).click();
  await expect(page).toHaveURL(/studio\//);
  await expect(page.locator(".tiptap")).toContainText("I. HECHOS");
});

test("en el teléfono Despacho solo se lee", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/firm/team");
  await expect(
    page.getByText("Para editar, abre Galeeuz en una computadora"),
  ).toBeVisible();
  await expect(page.getByLabel("Invitar por correo")).toHaveCount(0);
});

test("perder el permiso mientras se confirma cancela la exportación", async ({
  page,
}) => {
  await page.goto("/firm/settings/security");
  let downloads = 0;
  page.on("download", () => downloads++);
  await page.getByRole("button", { name: "Solicitar exportación" }).click();
  await readOnly(await page.context().newPage());
  await page.getByRole("button", { name: "Confirmar" }).click();
  await expect(page.locator(".toast")).toContainText("permiso");
  expect(downloads).toBe(0);
});
