import { expect, test } from "@playwright/test";

test("completar la incorporación guarda ambos pasos; notificaciones y apariencia persisten", async ({
  page,
}) => {
  await page.goto("/onboarding");
  const next = page.getByRole("button", { name: "Continuar" });
  await page.getByLabel("Nombre").fill("Ana López");
  await next.click();
  await page.getByLabel("Nombre del despacho").fill("López Legal");
  await next.click();
  await expect(
    page.getByRole("heading", { name: "Primeros pasos" }),
  ).toBeVisible();
  await page.goto("/settings/firm");
  await expect(page.getByLabel("Nombre comercial")).toHaveValue("López Legal");
  await page.goto("/settings/account");
  await expect(page.getByLabel("Nombre", { exact: true })).toHaveValue(
    "Ana López",
  );
  await page.goto("/settings/notifications");
  const alerts = page.getByLabel("Vencimientos");
  await alerts.selectOption("Desactivar");
  await page.reload();
  await expect(alerts).toHaveValue("Desactivar");
  await page.goto("/settings/style");
  const theme = page.getByRole("combobox", { name: "Tema" });
  await theme.selectOption("dark");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});

test("cancelar la exportación no descarga datos y la confirmación permite descargar", async ({
  page,
}) => {
  await page.goto("/settings/data");
  let downloads = 0;
  page.on("download", () => downloads++);
  const exportButton = page.getByRole("button", { name: /Exportar registros/ });
  await exportButton.click();
  await page.getByRole("button", { name: "Cancelar" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await exportButton.click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Confirmar" }).click();
  expect((await download).suggestedFilename()).toBe("galeeuz.json");
  expect(downloads).toBe(1);
});

test("retroceder conserva el borrador y configurar después no altera el despacho", async ({
  page,
}) => {
  await page.goto("/onboarding");
  const next = page.getByRole("button", { name: "Continuar" });
  await page.getByLabel("Nombre").fill("Ana López");
  await next.click();
  const firm = page.getByLabel("Nombre del despacho");
  await firm.fill("López Legal");
  await page.getByRole("button", { name: "Anterior" }).click();
  await expect(page.getByLabel("Nombre")).toHaveValue("Ana López");
  await next.click();
  await expect(firm).toHaveValue("López Legal");
  await page.getByText("Configurar después").click();
  await expect(page).toHaveURL("/");
  await page.goto("/settings/account");
  await expect(page.getByLabel("Nombre", { exact: true })).toHaveValue(
    "Ana Torres",
  );
  await page.goto("/settings/firm");
  await expect(page.getByLabel("Nombre comercial")).toHaveValue("Torres Legal");
});

test("la simulación de Drive se guarda sin presentar una conexión real", async ({
  page,
}) => {
  await page.goto("/settings/integrations");
  const drive = page.getByRole("button", { name: /Google Drive/ });
  await expect(drive).toHaveAttribute("aria-pressed", "false");
  await drive.click();
  await page.reload();
  await expect(drive).toHaveAttribute("aria-pressed", "true");
  await expect(drive).toContainText("simulación");
  await drive.click();
  await expect(drive).toHaveAttribute("aria-pressed", "false");
});

test("el lector no puede crear registros ni borrar la demostración y puede cambiar su rol", async ({
  page,
}) => {
  await page.goto("/settings/firm");
  const role = page.getByLabel("Simular rol");
  const save = page.getByRole("button", { name: "Guardar preferencias" });
  await role.selectOption("Lector");
  await save.click();
  await page.goto("/cases");
  const create = page.getByRole("button", { name: "Nuevo expediente" });
  await expect(create).toBeDisabled();
  await expect(
    page.getByRole("button", { name: "Crear nuevo" }),
  ).toBeDisabled();
  await page.goto("/settings/data");
  await expect(
    page.getByRole("button", { name: "Restablecer demostración" }),
  ).toBeDisabled();
  await page.goto("/settings/firm");
  await role.selectOption("Editor");
  await save.click();
  await page.goto("/cases");
  await expect(create).toBeEnabled();
});
