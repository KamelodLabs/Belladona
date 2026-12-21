import { enableAgent } from "./service";
import { test, expect, type Page } from "@playwright/test";
const click = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true }).first().click();
async function ask(p: Page, q: string) {
  await p.getByLabel("Consulta", { exact: true }).fill(q);
  await click(p, "Enviar");
}
test("inicio limpio sin comandos ni sugerencias", async ({ page: p }) => {
  await p.goto("/");
  await expect(p.locator(".orb")).toBeVisible();
  await p.keyboard.press("Control+k");
  await expect(p.locator("dialog")).toHaveCount(0);
  await expect(p.locator("body")).not.toContainText(
    /Retomar trabajo|Resumir expediente|Probar con|Revisar contrato/,
  );
});
test("memoria aislada, entrega en Biblioteca y persistencia", async ({
  page: p,
}) => {
  await p.goto("/assistant/exp0");
  await ask(p, "Recuerda que la clave de referencia es Norte");
  await p.reload();
  await ask(p, "¿Qué recuerdas?");
  await expect(p.locator(".messages")).toContainText("Norte");
  await p.goto("/assistant/exp1");
  await ask(p, "¿Qué recuerdas?");
  await expect(p.locator(".messages")).not.toContainText("Norte");
  await p.goto("/assistant/exp0");

  await ask(p, "Prepara un informe del contrato");
  await click(p, "Abrir informe");
  await expect(p.locator(".tiptap")).toContainText("30 días");
});
test("programación vencida se ejecuta una vez", async ({ page: p }) => {
  await p.goto("/assistant/exp0");
  await click(p, "Programaciones");
  await p.locator("[name=goal]").fill("Pendientes legales");
  await p.locator("[name=next]").fill("2025-01-01T09:00");
  await click(p, "Programar");
  await expect(p.locator("dialog")).toContainText("Ver informe");
  const jobs = p.getByLabel(/Encargos ·/);
  await jobs.selectOption("En pausa");
  await expect(p.locator("dialog")).toContainText("Sin encargos");
  await jobs.selectOption("Completada");
  await expect(p.locator("dialog")).toContainText("Ver informe");
  await p.goto("/library");
  await expect(p.getByText(/Informe · Pendientes legales/)).toHaveCount(1);
});
test("mover a carpeta por arrastre, deshacer y abrir con un clic", async ({
  page: p,
}) => {
  await p.goto("/library");
  await click(p, "Crear carpeta");
  await p.locator("input[name=name]").fill("Carpeta Azul");
  await click(p, "Crear");
  const source = p
      .locator(".file")
      .filter({ hasText: "Contrato de suministro.docx" }),
    dest = p.locator(".file").filter({ hasText: "Carpeta Azul" });
  await source.locator(".grow").dragTo(dest);
  await expect(source).toHaveCount(0);
  await p.getByRole("button", { name: "Deshacer" }).click({ delay: 110 });
  await expect(source).toBeVisible();
  await source.locator(".grow").dragTo(dest);
  await expect(source).toHaveCount(0);
  await dest.locator(".grow").click({ delay: 110 });
  await expect(p).toHaveURL(/library\//);
  await expect(source).toBeVisible();
});
test("el agente pide una herramienta y recibe sus datos", async ({
  page: p,
}) => {
  let calls = 0;
  await enableAgent(p);
  await p.route("**/api/agent/chat", async (route) => {
    const { messages } = route.request().postDataJSON();
    calls++;
    await route.fulfill({
      json: {
        message:
          calls === 1
            ? {
                role: "assistant",
                tool_calls: [
                  { function: { name: "documentos", arguments: {} } },
                ],
              }
            : {
                role: "assistant",
                content: messages.at(-1).content.includes("30 días")
                  ? JSON.stringify({
                      answer: "Aviso verificado",
                      source: "F1",
                      quote: "30 días de anticipación",
                    })
                  : "Faltan datos",
              },
      },
    });
  });
  await p.goto("/assistant/exp0");
  await ask(p, "Determina el aviso requerido");
  await expect(p.locator(".messages")).toContainText("Aviso verificado");
  expect(calls).toBe(2);
  await p.locator(".messages .source").click();
  await expect(p.locator("dialog mark").first()).toContainText(
    "30 días de anticipación",
  );
});
test("MCP descubre y adjunta solo tras autorizar", async ({ page: p }) => {
  let called = 0;
  await enableAgent(p);
  await p.route("**/api/agent/tools", async (route) => {
    const { id, method, params } = route.request().postDataJSON();
    if (method === "tools/call") {
      expect(params.arguments).toEqual({ folio: "EXP-10" });
      called++;
    }
    await route.fulfill({
      json: {
        jsonrpc: "2.0",
        id,
        result:
          method === "initialize"
            ? { protocolVersion: "2025-06-18" }
            : method === "tools/list"
              ? {
                  tools: [
                    {
                      name: "consultar",
                      inputSchema: {
                        type: "object",
                        required: ["folio"],
                        properties: {
                          folio: { type: "string", title: "Folio de consulta" },
                        },
                      },
                    },
                  ],
                }
              : { content: [{ type: "text", text: "Fuente local" }] },
      },
    });
  });
  await p.goto("/");
  await click(p, "Configurar agente");
  await click(p, "Integraciones");
  await click(p, "Descubrir herramientas");
  await click(p, "consultar");
  await click(p, "Revisar operación");
  await p.getByLabel("Folio de consulta").fill("EXP-10");
  await click(p, "Revisar operación");
  await expect(p.locator(".operationReview")).toContainText("EXP-10");
  await click(p, "Cancelar solicitud");
  await click(p, "Revisar operación");
  await p.getByLabel("Folio de consulta").fill("EXP-11");
  await expect(p.locator(".operationReview")).toHaveCount(0);
  await p.getByLabel("Folio de consulta").fill("EXP-10");
  await click(p, "Revisar operación");
  expect(called).toBe(0);
  await click(p, "Autorizar y adjuntar resultado");
  await expect(p.locator(".composer > textarea")).toHaveValue(/Fuente local/);
  expect(called).toBe(1);
});

test("el objetivo continúa al cambiar de vista", async ({ page: p }) => {
  let finish!: () => void;
  const response = new Promise<void>((resolve) => {
    finish = resolve;
  });
  await enableAgent(p);
  await p.route("**/api/agent/chat", async (route) => {
    await response;
    await route.fulfill({
      json: { message: { role: "assistant", content: "Informe terminado" } },
    });
  });
  await p.goto("/assistant/exp0");

  await ask(p, "Analizar resoluciones");
  await expect(p.locator(".working")).toBeVisible();
  await p.locator('aside nav a[href="/library"]').click();
  await expect(p.locator("h1")).toHaveText("Biblioteca");
  finish();
  await expect(p.locator(".files")).toContainText("Analizar resoluciones");
});
test("importa una skill y conserva el objetivo al utilizarla", async ({
  page: p,
}) => {
  await p.goto("/assistant/exp0");
  await p.locator(".composer > textarea").fill("Analiza el contrato");
  await click(p, "Configurar agente");
  await click(p, "Skills");
  await p.locator("dialog input[type=file]").setInputFiles({
    name: "Formato interno.md",
    mimeType: "text/markdown",
    buffer: Buffer.from("Cita las cláusulas"),
  });
  await click(p, "Formato interno");
  await expect(p.locator(".composer > textarea")).toHaveValue(
    "Cita las cláusulas\n\nAnaliza el contrato",
  );
  await click(p, "Configurar agente");
  await click(p, "Conectores");
  const download = p.waitForEvent("download");
  await click(p, "Exportar agenda al calendario (.ics)");
  expect((await download).suggestedFilename()).toMatch(/\.ics$/);
});
test("arrastre de varios archivos con ratón y persistencia", async ({
  page: p,
}) => {
  await p.goto("/library");
  await click(p, "Crear carpeta");
  await p.locator("input[name=name]").fill("Nuevo archivo");
  await click(p, "Crear");
  const source = p
      .locator(".file")
      .filter({ hasText: "Contrato de suministro.docx" }),
    dest = p.locator(".file").filter({ hasText: "Nuevo archivo" });
  await source.getByRole("checkbox").check();
  await p
    .getByLabel("Seleccionar Inventario de bienes.docx", { exact: true })
    .check();
  const a = (await source.locator(".grow").boundingBox())!,
    b = (await dest.boundingBox())!;
  await p.mouse.move(a.x + 10, a.y + 10);
  await p.mouse.down();
  await p.mouse.move(b.x + 60, b.y + 20, { steps: 15 });
  await p.mouse.up();
  await expect(source).toHaveCount(0);
  await p.reload();
  await dest.locator(".grow").click();
  await expect(p.locator(".file")).toHaveCount(2);
});
test("la memoria se edita en su expediente y el formulario no cruza ámbitos", async ({
  page: p,
}) => {
  await p.goto("/assistant/exp0");
  await click(p, "Configurar agente");
  const note = p.getByLabel("Nueva memoria");
  await note.fill("Nota de prueba");
  await click(p, "Recordar");
  await p
    .locator(".memoryEntry summary")
    .filter({ hasText: "Nota de prueba" })
    .click();
  await p.getByLabel("Editar memoria").fill("Plazo confirmado");
  await click(p, "Guardar memoria");
  await note.fill("Texto provisional");
  const scope = p.locator("dialog select").first();
  await scope.selectOption("exp1");
  await expect(note).toHaveValue("");
  await expect(p.locator("dialog")).not.toContainText("Plazo confirmado");
  await scope.selectOption("exp0");
  await expect(p.locator("dialog")).toContainText("Plazo confirmado");
});
test("filtrar sesiones por expediente y actividad", async ({ page: p }) => {
  await p.goto("/assistant/exp0");
  await ask(p, "¿Cómo funciona la renovación?");
  await expect(p.locator(".messages")).toContainText("30 días");
  await click(p, "Historial");
  const filters = p.locator(".sessionFilters select");
  await filters.first().selectOption("exp1");
  await filters.last().selectOption("chat");
  await expect(p.locator("dialog")).not.toContainText(
    "¿Cómo funciona la renovación?",
  );
  await filters.first().selectOption("exp0");
  await expect(p.locator("dialog")).toContainText(
    "¿Cómo funciona la renovación?",
  );
  await click(p, "Limpiar filtros");
  await expect(filters.first()).toHaveValue("");
});
