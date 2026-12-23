import { enableAgent } from "./service";
import { test, expect, type Page } from "@playwright/test";
import { dataKey } from "../src/features/overview/model";
const click = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true }).first().click();
async function ask(p: Page, q: string) {
  await p.getByLabel("Consulta", { exact: true }).fill(q);
  await click(p, "Enviar");
}
test("memoria aislada, entrega en Biblioteca y persistencia", async ({
  page: p,
}) => {
  await p.goto("/assistant/exp0");
  await ask(p, "Recuerda que la clave de referencia es Norte");
  await p.reload();
  await ask(p, "¿Qué recuerdas?");
  await expect(p.locator(".agThread")).toContainText("Norte");
  await p.goto("/assistant/exp1");
  await ask(p, "¿Qué recuerdas?");
  await expect(p.locator(".agThread")).not.toContainText("Norte");
  await p.goto("/assistant/exp0");

  await ask(p, "Prepara un informe del contrato");
  await click(p, "Abrir informe");
  await expect(p.locator(".tiptap")).toContainText("30 días");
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
  await expect(p.locator(".agThread")).toContainText("Aviso verificado");
  expect(calls).toBe(2);
  await p.locator(".agThread .cite").click();
  await expect(p.locator(".sourceReader mark").first()).toContainText(
    "30 días de anticipación",
  );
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
  await expect(p.locator('.agTurn[data-phase="running"]')).toBeVisible();
  await p.locator('aside nav a[href="/library"]').click();
  await expect(p.locator("h1")).toHaveText("Biblioteca");
  finish();
  await expect(p.locator(".files")).toContainText("Analizar resoluciones");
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
const note =
  "Cada cláusula se contrasta con su texto original antes de citarla. ";
async function chatWith(p: Page, build: string) {
  await p.goto("/assistant");
  await expect(p.locator(".agHome")).toBeVisible();
  await p.evaluate(
    ({ key, build }) => {
      const db = JSON.parse(localStorage.getItem(key)!);
      const doc = db.items.find((i: { id: string }) => i.id === "doc0");
      const annex = db.items.find((i: { id: string }) => i.id === "annex");
      const messages = new Function("doc", "annex", build)(doc, annex);
      db.items.unshift({
        id: "chat9",
        kind: "chat",
        name: "Prueba",
        at: Date.now(),
        matter: "exp0",
        ids: [],
        messages,
      });
      localStorage.setItem(key, JSON.stringify(db));
    },
    { key: dataKey, build },
  );
  await p.goto("/assistant/chat9");
}
const cited = `
  const cite = (id, d, quote, at, verified = true) => ({
    citationId: id, docId: d.id, version: d.at, quote, verified, at,
  });
  const a = "La renovación es automática. La penalización es del 12 %. El anexo pide convenio.";
  return [{
    q: "¿Qué dice el contrato?", a, key: "reply-x", scope: "exp0",
    citations: [
      cite("c1", doc, "La renovación será automática salvo aviso por escrito con 30 días de anticipación.", 29),
      cite("c2", doc, "El incumplimiento genera una penalización del 12 % del importe.", 55),
      cite("c3", annex, "Renovación tácita por diez años.", a.length, false),
    ],
  }];`;

test("la respuesta se escribe por pasos, sin saltos de diseño, y termina en Listo", async ({
  page: p,
}) => {
  await p.goto("/assistant/exp0");
  await p.evaluate(() => {
    const w = window as unknown as { shift: number };
    w.shift = 0;
    new PerformanceObserver((list) => {
      for (const e of list.getEntries() as unknown as {
        value: number;
        hadRecentInput: boolean;
      }[])
        if (!e.hadRecentInput) w.shift += e.value;
    }).observe({ type: "layout-shift", buffered: true });
  });
  await ask(p, "¿Cómo funciona la renovación?");
  const turn = p.locator(".agTurn");
  await expect(turn).toHaveAttribute("data-phase", "complete");
  await expect(p.locator(".answerText")).toContainText("30 días");
  // Open while running, folded once done; the status line is the only control.
  const status = turn.locator(".agStatus").first();
  await expect(status).toHaveAttribute("aria-expanded", "false");
  await status.click();
  await expect(turn.locator(".agTrace li").first()).toBeVisible();
  expect(
    await p.evaluate(() => (window as unknown as { shift: number }).shift),
  ).toBeLessThan(0.1);
});

test("detener conserva la respuesta parcial marcada y se puede reintentar", async ({
  page: p,
}) => {
  await enableAgent(p);
  const long = Array(160).fill(note).join("");
  await p.route("**/api/agent/chat", (route) =>
    route.fulfill({
      json: { message: { role: "assistant", content: long } },
    }),
  );
  await p.goto("/assistant/exp0");
  await ask(p, "Resume el contrato");
  await expect(p.locator(".answerText")).toContainText("Cada cláusula");
  await click(p, "Detener");
  await expect(p.locator(".agTurn")).toHaveAttribute("data-phase", "stopped");
  await expect(
    p.getByText("Respuesta detenida antes de terminar."),
  ).toBeVisible();
  const kept = (await p.locator(".answerText").innerText()).length;
  expect(kept).toBeGreaterThan(10);
  expect(kept).toBeLessThan(long.length - 500);
  await p.reload();
  await expect(
    p.getByText("Respuesta detenida antes de terminar."),
  ).toBeVisible();
  await expect(p.locator(".agUser")).toHaveCount(1);
  await click(p, "Reintentar");
  await expect(p.locator(".agTurn")).toHaveAttribute("data-phase", "complete", {
    timeout: 15000,
  });
  await expect(
    p.getByText("Respuesta detenida antes de terminar."),
  ).toHaveCount(0);
  await expect(p.locator(".agUser")).toHaveCount(1);
});

test("la cita se numera en el texto, muestra sus comprobaciones y abre la fuente", async ({
  page: p,
}) => {
  await p.goto("/assistant/exp0");
  await ask(p, "¿Cómo funciona la renovación?");
  const pill = p.locator(".cite").first();
  await expect(pill).toContainText("1");
  await pill.hover();
  const card = p.locator(".sourcePopover");
  await expect(card).toContainText("Contrato de suministro.docx");
  await expect(card).toContainText("Coincide");
  await expect(card).toContainText("Sin verificar");
  await expect(card).toContainText("30 días");
  await p.mouse.move(0, 0);
  await expect(card).toHaveCount(0);
  await pill.focus();
  await p.keyboard.press("Escape");
  await expect(card).toHaveCount(0);
  await pill.click();
  const reader = p.locator(".sourceReader");
  await expect(reader.locator("mark").first()).toContainText(
    "30 días de anticipación",
  );
  await expect(reader).toContainText("Cita 1 de 1");
  await p.mouse.move(0, 0);
  await p.keyboard.press("Escape");
  await expect(reader).toHaveCount(0);
  await expect(pill).toBeFocused();
  // Coming back to the chip does not open its card over the next Esc.
  await p.waitForTimeout(400);
  await expect(card).toHaveCount(0);
});

test("solo una persona marca la cita como verificada, y queda guardado", async ({
  page: p,
}) => {
  await p.goto("/assistant/exp0");
  await ask(p, "¿Cómo funciona la renovación?");
  await p.locator(".cite").first().click();
  const reader = p.locator(".sourceReader");
  await reader.getByRole("button", { name: "Marcar verificada" }).click();
  const chip = reader.locator("nav .ui-status");
  await expect(chip).toHaveText("Verificada");
  await expect(chip).toHaveAttribute("title", /^Ana Torres ·/);
  // What is stored is the member's id, and the change is in the activity.
  await expect
    .poll(() =>
      p.evaluate((key) => {
        const { items } = JSON.parse(localStorage.getItem(key)!);
        const chat = items.find((d: { kind: string }) => d.kind === "chat");
        return {
          named: chat.messages.at(-1).citations[0].human.by.includes(" "),
          logged: items.some(
            (d: { kind: string; name: string }) =>
              d.kind === "event" && d.name.includes("Cita 1 marcada"),
          ),
        };
      }, dataKey),
    )
    .toEqual({ named: false, logged: true });
  await expect(
    reader.getByRole("button", { name: "Marcar verificada" }),
  ).toHaveCount(0);
  await p.reload();
  await p.locator(".cite").first().click();
  await expect(chip).toHaveText("Verificada");
  await chip.click();
  await p.getByRole("menuitemradio", { name: "Por revisar" }).click();
  await expect(chip).toHaveText("Por revisar");
});

test("una cita no encontrada se dice, y el panel recorre las citas de la respuesta", async ({
  page: p,
}) => {
  await chatWith(p, cited);
  const pills = p.locator(".cite");
  await expect(pills).toHaveText([/^1/, /^2/, /^3/]);
  await expect(pills.nth(2)).toHaveAttribute("data-problem", "true");
  await pills.nth(2).hover();
  const card = p.locator(".sourcePopover");
  await expect(card).toContainText("No coincide");
  // What the check did not find, a person cannot verify.
  await expect(
    card.getByRole("button", { name: "Marcar verificada" }),
  ).toHaveCount(0);
  await p.mouse.move(0, 0);
  await expect(card).toHaveCount(0);
  await pills.nth(1).click();
  const reader = p.locator(".sourceReader");
  await expect(reader).toContainText("Cita 2 de 3");
  await expect(reader.locator("mark").first()).toContainText("penalización");
  await reader
    .locator("nav")
    .getByRole("button", { name: "Cita siguiente" })
    .click();
  await expect(reader).toContainText("Cita 3 de 3");
  await expect(
    reader.locator("nav").getByRole("button", { name: "Cita siguiente" }),
  ).toBeDisabled();
  await expect(reader).toContainText("No se pudo verificar");
  await reader
    .locator("nav")
    .getByRole("button", { name: "Cita anterior" })
    .click();
  await expect(reader).toContainText("Cita 2 de 3");
});

test("un cambio propuesto se compara y se rechaza o se acepta en el documento", async ({
  page: p,
}) => {
  await p.goto("/assistant/exp0");
  await ask(p, "Cambia el aviso de renovación a 60 días");
  const card = p.locator(".editCard");
  await expect(card).toHaveCount(1);
  await expect(card.locator("del")).toHaveText("30");
  await expect(card.locator("ins")).toHaveText("60");
  await expect(p.locator(".bulkBar")).toHaveCount(0);
  await card.getByRole("button", { name: "Rechazar" }).click();
  await expect(card).toContainText("Rechazado");
  await p.reload();
  await expect(p.locator(".editCard")).toContainText("Rechazado");
  await p.goto("/studio/doc0");
  await expect(p.locator(".sheet .tiptap")).toContainText("30 días");
  await p.goto("/assistant/exp0");
  await ask(p, "Cambia el aviso de renovación a 60 días");
  await p.locator(".editCard").getByRole("button", { name: "Aceptar" }).click();
  await expect(p.locator(".editCard")).toContainText("Aplicado");
  await p.goto("/studio/doc0");
  await expect(p.locator(".sheet .tiptap")).toContainText(
    "con 60 días de anticipación",
  );
});

test("varios cambios traen una barra para decidir todos a la vez", async ({
  page: p,
}) => {
  await chatWith(
    p,
    `return [{
      q: "Ajusta los plazos", a: "Propongo dos cambios.", key: "reply-y", scope: "exp0",
      proposals: [
        { proposalId: "p1", docId: doc.id, before: "30 días", after: "60 días", rationale: "Aviso más largo." },
        { proposalId: "p2", docId: doc.id, before: "12 %", after: "15 %", rationale: "Pena mayor." },
      ],
    }];`,
  );
  await expect(p.locator(".editCard")).toHaveCount(2);
  await expect(p.locator(".bulkBar")).toContainText("2 cambios propuestos");
  await p.getByRole("button", { name: "Aceptar todos" }).click();
  await expect(p.locator(".editCard[data-state=accepted]")).toHaveCount(2);
  await expect(p.locator(".bulkBar")).toHaveCount(0);
  await p.goto("/studio/doc0");
  await expect(p.locator(".sheet .tiptap")).toContainText(
    "con 60 días de anticipación",
  );
  await expect(p.locator(".sheet .tiptap")).toContainText("del 15 %");
});

test("dos expedientes parecidos: el agente pregunta y la respuesta se da en línea", async ({
  page: p,
}) => {
  await p.goto("/assistant");
  await expect(p.locator(".agHome")).toBeVisible();
  await p.evaluate((key) => {
    const db = JSON.parse(localStorage.getItem(key)!);
    const matter = db.items.find((i: { id: string }) => i.id === "exp0");
    db.items.push({ ...matter, id: "exp9", folio: "EXP-2026/0999" });
    localStorage.setItem(key, JSON.stringify(db));
  }, dataKey);
  await p.reload();
  await ask(p, "¿Cómo funciona la renovación del contrato de suministro?");
  const prompt = p.locator(".agQuestion");
  await expect(prompt).toContainText("¿A qué asunto te refieres?");
  await expect(prompt.getByRole("radio")).toHaveCount(2);
  await prompt.locator("label").filter({ hasText: "EXP-2026/0418" }).click();
  await prompt.getByRole("button", { name: "Continuar" }).click();
  await expect(p.locator(".answerText")).toContainText("30 días");
  await expect(prompt).toHaveCount(0);
});
