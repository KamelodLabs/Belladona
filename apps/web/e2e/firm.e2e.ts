// `Despacho`: tabs, permissions, publishing and the read-only phone.
import { expect, test, type Page } from "@playwright/test";
import { firmCanon } from "../src/features/firm/fixtures";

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

/** Puts the design sample firm in place of the derived one. */
async function sample(page: Page) {
  await page.goto("/firm/settings/profile");
  await page.getByLabel("Nombre", { exact: true }).waitFor();
  await page.evaluate((data) => {
    const key = "galeeuz-workspace-v1";
    const db = JSON.parse(localStorage.getItem(key)!);
    db.items = db.items.filter((d: { id: string }) => d.id !== "firm");
    db.items.push({
      id: "firm",
      kind: "firm",
      name: "Despacho",
      at: 1,
      data,
    });
    db.prefs.memberId = data.ownerId;
    localStorage.setItem(key, JSON.stringify(db));
  }, firmCanon());
}

test("aprobar la propuesta agrega una alternativa y publica la versión", async ({
  page,
}) => {
  await sample(page);
  await page.goto("/firm/playbooks/pb-arrendamiento/proposal");
  await expect(
    page.getByRole("heading", { name: /Agregar alternativa 2/ }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Aprobar cambio" }).click();
  await expect(page.getByText("Versión 7 · publicada")).toBeVisible();
  await expect(page.getByText("Alternativa 2", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: /^Desviaciones/ }).click();
  await page.getByRole("button", { name: /^Preaviso de terminación/ }).click();
  await expect(
    page.getByRole("columnheader", { name: "Aviso del arrendador aceptado" }),
  ).toBeVisible();
});

test("la auditoría filtra por tipo y abre el detalle de una ejecución", async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date("2027-01-12T12:00:00"));
  await sample(page);
  await page.goto("/firm/audit");
  await page.getByLabel("Tipo").selectOption("Agente");
  await expect(page.getByRole("table")).not.toContainText("barrera de acceso");
  await page.getByRole("button", { name: /Detalle de ejecución/ }).click();
  await expect(page.getByRole("dialog")).toContainText("run-2027-0112");
});

test("un área se renombra y se archiva con sus cuentas reales", async ({
  page,
}) => {
  await page.goto("/firm/settings/jurisdictions");
  await page.getByRole("button", { name: "Editar áreas" }).click();
  const dialog = page.getByRole("dialog", { name: "Áreas de práctica" });
  for (const area of ["Civil", "Fiscal"]) {
    await dialog.getByLabel("Nueva área").fill(area);
    await dialog.getByRole("button", { name: "Agregar" }).click();
  }
  await dialog.getByLabel("Cambiar nombre de Civil").click();
  await dialog.getByLabel("Nuevo nombre de Civil").fill("Civil y familiar");
  await page.keyboard.press("Enter");
  await dialog.getByLabel("Archivar Fiscal").click();
  await page.reload();
  await page.getByRole("button", { name: "Editar áreas" }).click();
  await expect(dialog).toContainText("Civil y familiar");
  await expect(dialog).toContainText(/Archivadas · \d+ \(.*Fiscal/);
});

test("un guardado rechazado conserva lo escrito", async ({ page }) => {
  await sample(page);
  await page.goto("/firm/templates");
  await page.getByRole("button", { name: "Nueva plantilla" }).first().click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Nombre", { exact: true }).fill("   ");
  await dialog.getByLabel(/^Texto/).fill("Cláusula que costó escribir");
  await dialog.getByRole("button", { name: "Guardar" }).click();
  await expect(page.locator(".toast")).toBeVisible();
  await expect(dialog.getByLabel(/^Texto/)).toHaveValue(
    "Cláusula que costó escribir",
  );
});

test("una sesión cerrada sigue cerrada al recargar", async ({ page }) => {
  await page.goto("/firm/settings/security");
  await page.getByRole("button", { name: "Cerrar las demás sesiones" }).click();
  await page.reload();
  await expect(page.getByText("Chrome en Windows")).toBeVisible();
  await expect(page.getByText("Safari en iPhone")).toHaveCount(0);
});

test("las solicitudes a Galeeuz se confirman y quedan registradas aquí", async ({
  page,
}) => {
  await page.goto("/firm/settings/jurisdictions/ew");
  await expect(
    page.getByRole("button", { name: "Ver el calendario 2027 completo" }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "Solicitar cobertura" }).click();
  await page.getByRole("button", { name: "Cancelar" }).click();
  await page.getByRole("button", { name: "Solicitar cobertura" }).click();
  await page.getByRole("button", { name: "Confirmar" }).click();
  await expect(page.locator(".toast")).toContainText(
    "Todavía no se envía a Galeeuz",
  );
  await page.goto("/firm/settings/security");
  await page.getByRole("button", { name: "Hablar con ventas" }).first().click();
  await page.getByRole("button", { name: "Confirmar" }).click();
  await expect(page.locator(".toast")).toContainText("registrada");
  await expect(
    page.getByRole("button", { name: "Administrar" }),
  ).toBeDisabled();
  const kinds = await page.evaluate(() =>
    JSON.parse(
      JSON.parse(localStorage.getItem("galeeuz-workspace-v1")!).prefs
        .vendorRequests,
    ).map((r: { kind: string }) => r.kind),
  );
  expect(kinds).toEqual(["coverage", "sales"]);
});
