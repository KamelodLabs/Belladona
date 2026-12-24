import { expect, test } from "@playwright/test";

test("completar la incorporación guarda ambos pasos; y los ajustes los muestran", async ({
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
  await page.goto("/firm/settings/firm");
  await expect(page.getByLabel("Nombre del despacho")).toHaveValue(
    "López Legal",
  );
  await page.goto("/firm/settings/profile");
  await expect(page.getByLabel("Nombre", { exact: true })).toHaveValue(
    "Ana López",
  );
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
  await page.goto("/firm/settings/profile");
  await expect(page.getByLabel("Nombre", { exact: true })).toHaveValue(
    "Ana Torres",
  );
  await page.goto("/firm/settings/firm");
  await expect(page.getByLabel("Nombre del despacho")).toHaveValue(
    "Torres Legal",
  );
});
