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
  await editor.locator("h1").dblclick({ position: { x: 36, y: 16 } });
  const selection = await page.evaluate(() =>
    window.getSelection()?.toString(),
  );
  expect(selection?.trim()).toBe("Contrato");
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
  await page.locator(".tiptap").press("Control+j");
  const prompt = page.getByLabel("Instrucción de redacción");
  await prompt.fill("Inventa hechos");
  await prompt.press("Control+Enter");
  await expect(page.locator(".studioAgent [role=alert]")).toContainText(
    "Sin modelo",
  );
  await expect(prompt).toHaveValue("Inventa hechos");
  await prompt.press("Escape");
  await page.getByRole("button", { name: "Insertar", exact: true }).click();
  await page.getByRole("button", { name: "Campo", exact: true }).click();
  await page.locator(".tiptap").press("Enter");
  await page.locator(".tiptap").press("Control+a");
  await page.keyboard.press("Control+j");
  await expect(page.locator(".studioAgent [role=alert]")).toContainText(
    "sin campos",
  );
  await expect(page.locator(".tiptap [data-field]")).toHaveCount(1);
});

test("un solo agente conserva la consulta al editar y permite retomar la conversación", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/studio/doc0");
  const question = page.getByLabel("Consulta", { exact: true });
  await expect(question).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Redactar", exact: true }),
  ).toHaveCount(0);
  await question.fill("¿Cómo funciona la renovación?");
  const editor = page.locator(".tiptap");
  await editor.press("Control+End");
  await editor.press("Control+j");
  const instruction = page.getByLabel("Instrucción de redacción");
  await expect(instruction).toBeFocused();
  await expect(instruction).toHaveValue("");
  await expect(page.locator(".studioAgent textarea")).toHaveCount(1);
  await expect(page.getByLabel("Adjuntar documentos")).toHaveCount(0);
  await instruction.fill("Escribe: pendiente");
  await instruction.press("Escape");
  await expect(question).toHaveValue("¿Cómo funciona la renovación?");
  await question.press("Enter");
  await expect(page.locator(".studioAgent .messages")).toContainText("30 días");
  const threads = page.getByLabel("Conversaciones del documento");
  await threads.selectOption("");
  await expect(page.locator(".studioAgent .messages")).toHaveCount(0);
  await threads.selectOption({ label: "¿Cómo funciona la renovación?" });
  await expect(page.locator(".studioAgent .messages")).toContainText("30 días");
  await page.getByLabel("Minimizar agente").click();
  await expect(question).toBeVisible();
  await expect(page.locator(".studioAgent .messages")).not.toBeVisible();
  await expect(page.locator(".studioAgent")).toBeInViewport({ ratio: 1 });
  await page.goto("/studio/doc1");
  await question.focus();
  await expect(threads).not.toContainText("renovación");
});

test("el agente de selección descarta una respuesta tardía al cancelar", async ({
  page,
}) => {
  await page.goto("/studio/doc0");
  await page.locator(".tiptap").waitFor();
  await page.evaluate((key) => {
    const db = JSON.parse(localStorage.getItem(key)!);
    db.prefs.ollama = "test";
    localStorage.setItem(key, JSON.stringify(db));
  }, dataKey);
  let release!: () => void;
  const hold = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("http://127.0.0.1:11434/**", async (route) => {
    await hold;
    await route.fulfill({ json: { message: { content: "No debe aparecer" } } });
  });
  await page.reload();
  const editor = page.locator(".tiptap");
  await editor.locator("h1").dblclick({ position: { x: 36, y: 16 } });
  await page.getByRole("button", { name: "Editar con el agente" }).click();
  const question = page.getByLabel("Instrucción de redacción");
  await expect(question).toBeFocused();
  await expect(page.locator(".revision")).toContainText("Contrato");
  await question.fill("Simplifica");
  const sent = page.waitForRequest("http://127.0.0.1:11434/**");
  await question.press("Enter");
  await sent;
  await expect(question).toHaveAttribute("readonly", "");
  const stopped = page.waitForEvent("requestfailed", (request) =>
    request.url().startsWith("http://127.0.0.1:11434/"),
  );
  await page.getByRole("button", { name: "Cancelar", exact: true }).click();
  await stopped;
  release();
  await expect(editor).toBeFocused();
  await expect(page.getByText("Aplicar propuesta")).toHaveCount(0);
  await expect(editor.locator("h1")).toContainText("Contrato");
});

for (const width of [1440, 390]) {
  test(
    "la barra ancla el agente sin duplicar el chat y deja escribir rutas a " +
      width,
    async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await page.goto("/studio/doc0");
      const editor = page.locator(".sheet .tiptap");
      await editor.press("Control+End");
      await page.keyboard.type(" 12/09/2026 https://ejemplo.test/a/b");
      await expect(editor).toContainText("12/09/2026 https://ejemplo.test/a/b");
      await editor.press("Enter");
      await page.keyboard.type("/");
      const instruction = page.getByLabel("Instrucción de redacción");
      await expect(instruction).toBeFocused();
      const agent = page.locator(".studioAgent");
      await expect(agent.locator("textarea")).toHaveCount(1);
      await expect(agent).toHaveCSS("position", "absolute");
      const line = editor.locator("p:last-child");
      const checkAnchor = async () => {
        await expect(agent).toBeInViewport({ ratio: 1 });
        const a = (await agent.boundingBox())!,
          b = (await line.boundingBox())!;
        const distance = Math.max(b.y - a.y - a.height, a.y - b.y - b.height);
        expect(distance).toBeGreaterThanOrEqual(-4);
        expect(distance).toBeLessThan(30);
      };
      await checkAnchor();
      if (process.env.STUDIO_SCREENSHOTS === "1")
        await page.screenshot({
          animations: "disabled",
          path: ".cache/legal-slash-" + width + ".png",
        });
      if (width === 390)
        await page.getByRole("button", { name: "Escribir /" }).click();
      else await instruction.press("Escape");
      await expect(editor).toBeFocused();
      await expect(line).toHaveText("/");
      await page.keyboard.type("expedientes/2026");
      await expect(line).toHaveText("/expedientes/2026");
      await editor.press("Enter");
      await page.keyboard.type("/");
      await page
        .getByRole("button", { name: "Antecedentes", exact: true })
        .click();
      await expect(instruction).toBeFocused();
      await expect(instruction).toHaveValue(/Antecedentes/i);
      await page.keyboard.type("Acuerdo del 12 de septiembre");
      await instruction.press("Enter");
      const proposal = page.getByRole("textbox", {
        name: "Propuesta",
        exact: true,
      });
      await expect(proposal).toHaveValue(/Acuerdo del 12 de septiembre/);
      await checkAnchor();
      await proposal.press("Escape");
      await expect(editor).toBeFocused();
      await expect(editor).not.toContainText("Acuerdo del 12");
      await page.getByRole("button", { name: "Retomar propuesta" }).click();
      await expect(proposal).toHaveValue(/Acuerdo del 12/);
      await page.getByRole("button", { name: "Ajustar instrucción" }).click();
      await instruction.press("Escape");
      await expect(proposal).toHaveValue(/Acuerdo del 12/);
      await page.getByRole("button", { name: "Aplicar propuesta" }).click();
      await expect(editor).toContainText("Acuerdo del 12");
      await editor.press("Control+z");
      await expect(editor).not.toContainText("Acuerdo del 12");
    },
  );
}
test("el agente presenta el reemplazo junto a la selección y respeta el formato", async ({
  page,
}) => {
  await page.goto("/studio/doc0");
  const editor = page.locator(".sheet .tiptap");
  await editor.locator("h1").dblclick({ position: { x: 36, y: 16 } });
  await page.keyboard.press("Control+b");
  await page.keyboard.press("Control+j");
  const input = page.getByLabel("Instrucción de redacción");
  await input.fill("Escribe: Convenio ");
  await input.press("Enter");
  const proposal = page.getByRole("textbox", {
    name: "Propuesta",
    exact: true,
  });
  await expect(proposal).toBeFocused();
  await expect(page.locator(".revision del")).toContainText("Contrato");
  await expect(editor.locator("h1 strong")).toContainText("Contrato");
  if (process.env.STUDIO_SCREENSHOTS === "1")
    await page.screenshot({
      animations: "disabled",
      path: ".cache/legal-proposal.png",
    });
  await page.getByRole("button", { name: "Aplicar propuesta" }).click();
  await expect(editor.locator("h1 strong")).toContainText("Convenio");
  await expect(editor.locator("h1")).toHaveText("Convenio de suministro");
  await editor.press("Control+z");
  await expect(editor.locator("h1 strong")).toContainText("Contrato");
});
test("la composición de texto en una orden no solicita una propuesta", async ({
  page,
}) => {
  await page.goto("/studio/doc0");
  const ed = page.locator(".sheet .tiptap");
  await ed.press("Control+End");
  await ed.press("Enter");
  await page.keyboard.type("/");
  const input = page.getByLabel("Instrucción de redacción");
  await input.fill("Escribe: Sin enviar");
  await input.dispatchEvent("keydown", { key: "Enter", isComposing: true });
  await expect(input).toHaveValue("Escribe: Sin enviar");
  await expect(page.getByText("Aplicar propuesta")).toHaveCount(0);
});
