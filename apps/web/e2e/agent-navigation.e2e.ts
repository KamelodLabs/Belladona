import { expect, test } from "@playwright/test";

test("retomar conserva pregunta, expediente y documentos", async ({ page }) => {
  await page.goto("/assistant");
  const scope = page.getByLabel("Alcance de la consulta");
  await scope.selectOption("exp0");
  await page.locator(".sourceShelf summary").click();
  await page.locator(".sourceShelf input").first().check();
  const prompt = page.getByLabel("Consulta", { exact: true });
  await prompt.fill("Compara la cláusula de pago");
  await page.reload();
  await expect(prompt).toHaveValue("Compara la cláusula de pago");
  await expect(scope).toHaveValue("exp0");
  await expect(page.locator(".sourceShelf input").first()).toBeChecked();
});

test("el lateral da acceso directo al trabajo sin marca ni paleta", async ({
  page,
}) => {
  await page.goto("/assistant");
  const sidebar = page.locator("aside.sidebar");
  await expect(
    sidebar.getByRole("button", { name: "Cambiar barra lateral" }),
  ).toBeVisible();
  await expect(sidebar).not.toContainText("Galeeuz");
  await expect(
    sidebar.locator(".emblem, .wordmark, .sidebarSearch"),
  ).toHaveCount(0);
  await page.keyboard.press("Control+/");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("button", { name: "Configurar agente" }).click();
  await expect(page.getByRole("dialog")).not.toContainText(/Ollama|Modelo|MCP/);
});

test("consultar el contenido de una fuente sin adjuntarla", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/assistant");
  await page.getByLabel("Alcance de la consulta").selectOption("exp0");
  await page.locator(".sourceShelf summary").click();
  await page
    .getByRole("button", { name: /Ver Contrato de suministro/ })
    .first()
    .click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page.locator(".sourceShelf input:checked")).toHaveCount(0);
});

test("el tema de producto alimenta los roles de Kamelod", async ({ page }) => {
  await page.goto("/assistant");
  await expect(page.locator(".agentStart")).toBeVisible();
  for (const theme of ["light", "dark"]) {
    const roles = await page.evaluate((theme) => {
      const root = document.documentElement;
      root.dataset.theme = theme;
      const styles = getComputedStyle(root);
      const read = (name: string) =>
        styles.getPropertyValue("--" + name).trim();
      return [
        ["canvas", "soft"],
        ["surface", "paper"],
        ["secondary", "muted"],
        ["action", "accent"],
        ["kdl-semantic-color-content-primary", "ink"],
        ["kdl-semantic-color-focus", "focus"],
        ["kdl-identity-font-interface", "font-ui"],
      ].map(([native, product]) => [native, read(native), read(product)]);
    }, theme);
    for (const [name, native, product] of roles) {
      expect(native, name).not.toBe("");
      expect(native, name).toBe(product);
    }
  }
});

test("un borrador dañado requiere confirmar el alcance antes de enviar", async ({
  page,
}) => {
  await page.goto("/assistant");
  const prompt = page.getByLabel("Consulta", { exact: true });
  await prompt.fill("Consulta reservada");
  await page.evaluate(() =>
    sessionStorage.setItem("draft:general:context", "{"),
  );
  await page.reload();
  await expect(prompt).toHaveValue("Consulta reservada");
  const send = page.getByRole("button", { name: "Enviar", exact: true });
  await expect(send).toBeDisabled();
  await prompt.press("Enter");
  await expect(page.locator(".question")).toHaveCount(0);
  await page.getByRole("button", { name: "Confirmar alcance" }).click();
  await expect(send).toBeEnabled();
});
