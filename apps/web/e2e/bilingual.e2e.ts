import { test, expect, type Page } from "@playwright/test";
import { bilingual } from "../src/features/editor/fixtures";
import { setMode } from "./studio";

const key = "galeeuz-workspace-v1";
const world = {
  items: [bilingual()],
  prefs: {
    name: "Ana Torres",
    firm: "Torres Legal",
    role: "Propietario",
    theme: "light",
  },
};
const column = (page: Page, name: string) =>
  page.getByRole("region", { name, exact: true });
const stored = (page: Page) =>
  page.evaluate((key) => JSON.parse(localStorage.getItem(key)!).items[0], key);
test.beforeEach(async ({ page }) => {
  await page.addInitScript(
    ([key, data]) => {
      if (!localStorage.getItem(key!)) localStorage.setItem(key!, data!);
    },
    [key, JSON.stringify(world)],
  );
  await page.goto("/studio/settlement");
});

test("dos idiomas: el cambio se decide en ambos y editar uno marca el otro", async ({
  page,
}) => {
  await expect(
    page.getByText("prevalece la versión en inglés (cláusula 4)"),
  ).toBeVisible();
  const en = column(page, "English"),
    es = column(page, "Español");
  await expect(en).toContainText("SETTLEMENT AGREEMENT");
  await expect(es).toContainText("CONVENIO TRANSACCIONAL");
  await expect(
    page.getByRole("heading", { name: "1 cambio pendiente · 2 idiomas" }),
  ).toBeVisible();
  // Nothing is typed unmarked while changes wait for a decision.
  await expect(es.getByRole("textbox")).toHaveAttribute(
    "contenteditable",
    "false",
  );
  await page.getByRole("button", { name: "Exportar", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Exportar DOCX" }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "Cancelar" }).click();
  await page.getByRole("button", { name: "Aceptar en ambos" }).click();
  await expect(en.locator("del")).toHaveCount(0);
  await expect(es.locator("del")).toHaveCount(0);
  await expect(es).toContainText("2,100,000");
  await setMode(page, "Editar");
  await en.getByText("In case of discrepancy").click();
  await page.keyboard.press("End");
  await page.keyboard.insertText(" Agreed.");
  await expect(es.getByRole("heading").first()).toContainText("Por revisar");
  const doc = await stored(page);
  expect(doc.tag).toBe("");
  expect(JSON.stringify(doc.parallel.json)).toContain("2,100,000");
});

test("rechazar deja el texto original en las dos columnas", async ({
  page,
}) => {
  await page.getByRole("button", { name: "Rechazar", exact: true }).click();
  for (const name of ["English", "Español"]) {
    await expect(column(page, name)).toContainText("1,850,000");
    await expect(column(page, name)).not.toContainText("2,100,000");
  }
});
