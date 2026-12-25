import { expect, test } from "@playwright/test";

test("retomar conserva la pregunta y el expediente", async ({ page }) => {
  await page.goto("/assistant/exp0");
  const prompt = page.getByLabel("Consulta", { exact: true });
  await prompt.fill("Compara la cláusula de pago");
  await page.reload();
  await expect(prompt).toHaveValue("Compara la cláusula de pago");
  await expect(
    page.getByRole("note", { name: /^Expediente fijo:/ }),
  ).toBeVisible();
});

test("el lateral da acceso directo al trabajo sin marca ni paleta", async ({
  page,
}) => {
  await page.goto("/assistant");
  const sidebar = page.locator("aside.appSide");
  await expect(
    sidebar.getByRole("navigation", { name: "Principal" }).getByRole("link"),
  ).toHaveText(["Agente", "Expedientes", "Documentos", "Agenda", "Despacho"]);
  await expect(sidebar).not.toContainText("Galeeuz");
  await page.keyboard.press("Control+/");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.locator("main")).not.toContainText(/Ollama|Modelo|MCP/);
});

test("el tema de producto alimenta los roles de Kamelod", async ({ page }) => {
  await page.goto("/assistant");
  await expect(page.locator(".agHome")).toBeVisible();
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
  await expect(page.locator(".agUser")).toHaveCount(0);
  await page.getByRole("button", { name: "Confirmar alcance" }).click();
  await expect(send).toBeEnabled();
});

test("un expediente sin conversaciones no dice que no hay ninguna", async ({
  page,
}) => {
  await page.goto("/assistant/all");
  const filter = page.getByRole("combobox", { name: "Expediente" });
  const matters = await filter.locator("option").count();
  for (let i = 1; i < matters; i++) {
    await filter.selectOption({ index: i });
    await expect(page.getByText("Todavía no hay conversaciones")).toHaveCount(
      0,
    );
  }
});
