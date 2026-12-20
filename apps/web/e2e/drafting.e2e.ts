import { expect, test } from "@playwright/test";
import { dataKey } from "../src/features/overview/model";

test("propuesta local conserva el original al rechazar y permite deshacer al aplicar", async ({
  page,
}) => {
  await page.goto("/studio/doc0");
  const editor = page.locator(".tiptap");
  await editor.click();
  await page.keyboard.press("Control+End");
  await page.keyboard.press("Enter");
  await page.keyboard.type("/");
  const prompt = page.getByLabel("Instrucción de redacción");
  await prompt.fill("Escribe: Propuesta pendiente");
  await prompt.press("Control+Enter");
  await expect(editor).not.toContainText("Propuesta pendiente");
  await page.getByText("Rechazar", { exact: true }).click();
  await expect(editor).not.toContainText("Propuesta pendiente");
  await editor.press("Control+j");
  await prompt.fill("Escribe: Propuesta aceptada");
  await prompt.press("Control+Enter");
  await page.getByText("Aplicar propuesta").click();
  await expect(editor).toContainText("Propuesta aceptada");
  await page.getByRole("button", { name: "Deshacer", exact: true }).click();
  await expect(editor).not.toContainText("Propuesta aceptada");
});

test("modelo simulado recibe solo la selección y nunca sobrescribe un cambio posterior", async ({
  page,
}) => {
  await page.goto("/studio/doc0");
  await page.locator(".tiptap").waitFor();
  await page.evaluate((key) => {
    const db = JSON.parse(localStorage.getItem(key)!);
    db.prefs.ollama = "test";
    localStorage.setItem(key, JSON.stringify(db));
  }, dataKey);
  const requests: string[] = [];
  await page.route("http://127.0.0.1:11434/**", (route) => {
    requests.push(route.request().postData() || "");
    return route.fulfill({ json: { message: { content: "Texto revisado" } } });
  });
  await page.reload();
  const editor = page.locator(".tiptap");
  await editor.locator("h1").click();
  await page.keyboard.press("Home");
  await page.keyboard.press("Shift+End");
  const selection = await page.evaluate(() =>
    window.getSelection()?.toString(),
  );
  expect(selection).toBeTruthy();
  await page.keyboard.press("Control+j");
  const prompt = page.getByLabel("Instrucción de redacción");
  await prompt.fill("Simplifica el título");
  expect(requests).toHaveLength(0);
  await prompt.press("Control+Enter");
  const apply = page.getByText("Aplicar propuesta");
  await expect(apply).toBeVisible();
  expect(requests).toHaveLength(1);
  expect(
    JSON.parse(JSON.parse(requests[0]).messages[1].content).original,
  ).toEqual(selection);
  expect(requests[0]).not.toContain("30 días");
  expect(requests[0]).not.toContain("tools");
  await editor.click();
  await editor.press("Control+End");
  await page.keyboard.type(" Cambio posterior");
  await expect(apply).toBeDisabled();
  await expect(editor).not.toContainText("Texto revisado");
});

test("una instrucción no compatible conserva el texto; no se reemplazan variables", async ({
  page,
}) => {
  await page.goto("/studio/doc0");
  await page.getByRole("button", { name: "Redactar", exact: true }).click();
  const prompt = page.getByLabel("Instrucción de redacción");
  await prompt.fill("Inventa hechos");
  await prompt.press("Control+Enter");
  await expect(page.locator(".drafting [role=alert]")).toContainText(
    "Sin modelo",
  );
  await expect(prompt).toHaveValue("Inventa hechos");
  await prompt.press("Escape");
  await page.getByLabel("Insertar campo").click();
  await page.getByLabel("Buscar campo").press("Enter");
  await page.locator(".tiptap").press("Control+a");
  await page.keyboard.press("Control+j");
  await expect(page.locator(".drafting [role=alert]")).toContainText(
    "sin campos",
  );
  await expect(page.locator(".tiptap [data-field]")).toHaveCount(1);
});
