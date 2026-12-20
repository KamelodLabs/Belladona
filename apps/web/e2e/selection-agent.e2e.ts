import { expect, test, type Page } from "@playwright/test";
import { dataKey } from "../src/features/overview/model";

const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
const action = (page: Page) => page.getByLabel("Instrucción de redacción");
const proposal = (page: Page) =>
  page.getByRole("textbox", { name: "Propuesta", exact: true });
const screenshot = async (page: Page, name: string) => {
  if (process.env.STUDIO_SCREENSHOTS === "1")
    await page.screenshot({
      path: ".cache/selection-" + name + ".png",
      animations: "disabled",
    });
};
async function select(page: Page, text: string) {
  const ed = page.locator(".canvas .tiptap");
  await ed.press("Control+End");
  await page.keyboard.press("Enter");
  await page.keyboard.insertText(text);
  await page.keyboard.press("Shift+Home");
  await page.keyboard.press("Control+j");
  await expect(action(page)).toBeFocused();
  await expect(page.locator(".studioAgent textarea")).toHaveCount(1);
  return ed.locator("p:last-child");
}

for (const width of [1280, 390]) {
  test("acciones sin IA en cinta y zoom a " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 720 });
    await page.goto("/studio/doc0");
    await button(page, "Expandir cinta de opciones").click();
    await button(page, "Fijar cinta").click();
    await page.getByRole("tab", { name: "Vista" }).click();
    await button(page, "125 %").click();
    await page.getByRole("tab", { name: "Inicio" }).click();
    const original = "No  pagará  $5,000.";
    const line = await select(page, original);
    await expect(page.locator(".studioAgent")).toBeInViewport({ ratio: 1 });
    await expect(page.locator(".studioAgent")).toContainText("Sin IA");
    await expect(button(page, "Ortografía")).toHaveCount(0);
    await screenshot(page, "local-" + width);
    await button(page, "Limpiar espacios").click();
    await expect(proposal(page)).toHaveValue("No pagará $5,000.");
    await expect(line).toHaveText(original, { useInnerText: false });
    await expect(line).toHaveJSProperty("textContent", original);
    await proposal(page).fill("Pagará $6,000.");
    const warning = page.locator(".studioAgent [role=alert]");
    await expect(warning).toContainText(/cifras.*negaciones/);
    await proposal(page).fill("No pagará $5,000.");
    await expect(warning).toHaveCount(0);
    await button(page, "Aplicar propuesta").click();
    await expect(line).toHaveJSProperty("textContent", "No pagará $5,000.");
    await page.keyboard.press("Control+z");
    await expect(line).toHaveJSProperty("textContent", original);
  });
}

test("atajos con modelo: confirmación antes de enviar, límites de contexto y escritura literal local", async ({
  page,
}) => {
  const payloads: string[] = [];
  await page.route("http://127.0.0.1:11434/**", (route) => {
    payloads.push(route.request().postData() || "");
    return route.fulfill({
      json: { message: { content: "Pagará en 4 días." } },
    });
  });
  await page.goto("/studio/doc0");
  await page.locator(".tiptap").waitFor();
  await page.evaluate((key) => {
    const db = JSON.parse(localStorage.getItem(key)!);
    db.prefs.ollama = "test";
    localStorage.setItem(key, JSON.stringify(db));
  }, dataKey);
  await page.reload();
  const original = "No pagará en 15 días.";
  const line = await select(page, original);
  await screenshot(page, "model");
  await expect(button(page, "Ortografía")).toBeVisible();
  await expect(button(page, "Acortar")).toBeVisible();
  await button(page, "Aclarar obligaciones").click();
  await expect(action(page)).toHaveValue(/obligaciones/);
  await expect(action(page)).toBeFocused();
  expect(payloads).toHaveLength(0);
  await action(page).press("Enter");
  await expect(proposal(page)).toHaveValue("Pagará en 4 días.");
  expect(payloads).toHaveLength(1);
  const request = JSON.parse(payloads[0]);
  expect(request.tools).toBeUndefined();
  expect(request.messages).toHaveLength(2);
  const prompt = JSON.parse(request.messages[1].content);
  expect(prompt).toEqual({
    instruction: expect.stringContaining("obligaciones"),
    original,
  });
  expect(payloads[0]).not.toMatch(/suministro|Constructora|30 días/);
  await expect(page.locator(".studioAgent [role=alert]")).toContainText(
    /cifras.*negaciones/,
  );
  await screenshot(page, "warning");
  await button(page, "Rechazar").click();
  await expect(line).toHaveText(original);
  await page.keyboard.press("Control+j");
  await action(page).fill("Escribe:  NO pagará  ");
  await action(page).press("Enter");
  await expect(proposal(page)).toHaveValue(" NO pagará  ");
  expect(payloads).toHaveLength(1);
});
