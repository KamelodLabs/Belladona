import { test, expect, type Page } from "@playwright/test";
import { demos } from "../src/features/agent/demo";
import { dataKey } from "../src/features/overview/model";

const box = (p: Page) => p.getByLabel("Consulta", { exact: true });

/** Stores a conversation replaying the events of a design state. */
/** `reset` says the weekly limit has just reset. */
async function seed(p: Page, name: keyof typeof demos, reset = false) {
  await p.goto("/assistant");
  await expect(box(p)).toBeVisible();
  await p.evaluate(
    ({ key, events, reset }) => {
      const db = JSON.parse(localStorage.getItem(key)!);
      db.items.unshift({
        id: "demo",
        kind: "chat",
        name: "Estado del diseño",
        at: Date.now() - 60_000,
        matter: "exp0",
        ids: [],
        messages: [{ q: "Consulta de prueba", a: "", events }],
      });
      if (reset)
        db.items.find((d: { id: string }) => d.id === "usage").data.week = {
          startedAt: Date.now(),
          resetsAt: Date.now() + 7 * 86_400_000,
        };
      localStorage.setItem(key, JSON.stringify(db));
    },
    { key: dataKey, events: demos[name].events, reset },
  );
}

test("en el teléfono la cabecera dice Agente, con el historial y la Bandeja", async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await seed(p, "fuentes");
  await p.goto("/assistant/demo");
  const header = p.locator(".ui-mobile-header");
  await expect(header.getByRole("heading")).toHaveText("Agente");
  await expect(
    header.getByRole("button", { name: "Conversaciones" }),
  ).toBeVisible();
  await expect(header.getByRole("button", { name: "Volver" })).toHaveCount(0);
  await expect(p.locator("main > .appActions")).toBeHidden();
});

test("Enter continúa tras una pregunta y Shift Enter salta de línea", async ({
  page: p,
}) => {
  await seed(p, "pregunta");
  await p.goto("/assistant/demo");
  const first = p.locator(".agQuestion").getByRole("radio").first();
  await first.focus();
  await p.keyboard.press("Space");
  await box(p).fill("una");
  await box(p).press("Shift+Enter");
  await expect(box(p)).toHaveValue("una\n");
  await box(p).fill("");
  await first.focus();
  await p.keyboard.press("Enter");
  await expect(p.locator(".agUser")).toHaveCount(2);
});

test("los atajos globales no actúan dentro del compositor", async ({
  page: p,
}) => {
  await p.goto("/assistant/exp0");
  await box(p).focus();
  for (const key of ["Alt+n", "Alt+u", "Alt+p"]) await p.keyboard.press(key);
  await expect(p).toHaveURL(/assistant\/exp0$/);
  await expect(p.locator("dialog")).toHaveCount(0);
});

test("Esc detiene solo con el foco en el compositor y sin capas abiertas", async ({
  page: p,
}) => {
  await p.route("**/api/agent/status", (route) =>
    route.fulfill({ json: { enabled: true } }),
  );
  await p.route("**/api/agent/chat", () => new Promise(() => {}));
  await p.goto("/assistant/exp0");
  await box(p).fill("Determina el aviso requerido");
  await box(p).press("Enter");
  const stop = p.getByRole("button", { name: "Detener", exact: true });
  await expect(stop).toBeVisible();
  await p.getByRole("button", { name: /^Fuentes:/ }).click();
  await p.keyboard.press("Escape");
  await expect(p.getByRole("menu")).toHaveCount(0);
  await expect(stop).toBeVisible();
  await box(p).focus();
  await p.keyboard.press("Escape");
  await expect(stop).toHaveCount(0);
});

for (const width of [1440, 1280, 1024, 768, 390])
  test("el borrador y el hilo caben a " + width, async ({ page: p }) => {
    await p.setViewportSize({ width, height: 900 });
    await seed(p, "borrador");
    await p.goto("/assistant/demo");
    const panel = p.locator(".agDraft");
    await expect(panel).toBeVisible();
    expect(
      await p.evaluate(() => document.documentElement.scrollWidth - innerWidth),
    ).toBeLessThanOrEqual(0);
    const box = (await panel.boundingBox())!;
    if (width >= 1440) expect(box.width).toBeGreaterThan(600);
    else if (width >= 1280) expect(box.width).toBe(380);
    else if (width > 768) {
      // Over the thread, which keeps its place underneath.
      expect(box.width).toBeLessThan(width - 100);
      await expect(p.locator(".agColumn")).toBeVisible();
    } else expect(box.width).toBe(width);
  });

test("la Bandeja ofrece reanudar y nada se reanuda solo", async ({
  page: p,
}) => {
  await seed(p, "pausado", true);
  await p.goto("/assistant/demo");
  await expect(p.locator(".agTurn")).toHaveAttribute("data-phase", "paused");
  await p.getByRole("button", { name: /^Bandeja/ }).click();
  const inbox = p.getByRole("dialog", { name: "Bandeja" });
  await expect(inbox).toContainText("No se reanudan solos");
  await expect(p.locator(".agTurn")).toHaveAttribute("data-phase", "paused");
  await inbox.getByRole("button", { name: "Reanudar todos" }).click();
  await expect(p.getByText("Continuó donde se quedó")).toBeVisible();
});

test("junto al lector, la autoridad se abre angosta y fuera de la columna", async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 1440, height: 900 });
  await seed(p, "fuentes");
  await p.goto("/assistant/demo");
  await p.getByRole("button", { name: /^Cita 2:/ }).click();
  await expect(p.locator(".sourceReader")).toBeVisible();
  await p.getByRole("button", { name: /^Cita 5:/ }).click();
  const card = p.locator(".sourcePopover[data-authority]");
  await expect(card).toBeVisible();
  const box = (await card.boundingBox())!;
  expect(box.width).toBeLessThanOrEqual(360);
  // It starts where the thread column ends, not over the answer.
  const column = (await p.locator(".agThread .turn").first().boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(column.x + column.width);
});

test("la pregunta pone cada opción en una fila y no ofrece copiar", async ({
  page: p,
}) => {
  await seed(p, "pregunta");
  await p.goto("/assistant/demo");
  const row = p.locator(".agQuestion fieldset > label").first();
  const radio = (await row.getByRole("radio").boundingBox())!;
  const name = (await row.locator("b").boundingBox())!;
  expect(name.x).toBeGreaterThan(radio.x + radio.width);
  expect(Math.abs(name.y - radio.y)).toBeLessThan(20);
  await expect(p.getByRole("button", { name: /^Copiar/ })).toHaveCount(0);
});

for (const [name, card] of [
  ["pregunta", "Pregunta del agente"],
  ["pausado", "Trabajo en pausa"],
  ["interrumpida", undefined],
  ["cobertura", "Sin cobertura"],
] as const)
  test("un Lector lee y no decide: " + name, async ({ page: p }) => {
    await seed(p, name);
    await p.evaluate((key) => {
      const db = JSON.parse(localStorage.getItem(key)!);
      db.prefs.role = "Lector";
      localStorage.setItem(key, JSON.stringify(db));
    }, dataKey);
    await p.goto("/assistant/demo");
    const turn = p.locator(".agTurn");
    await expect(turn).toBeVisible();
    if (card)
      await expect(
        p
          .getByRole("region", { name: card })
          .or(p.getByRole("form", { name: card })),
      ).toBeVisible();
    for (const verb of [
      /^(Continuar|Omitir|Reanudar|Reintentar)/,
      /^(Pedir cobertura|Pedir restablecimiento|Crear documento)/,
    ])
      await expect(turn.getByRole("button", { name: verb })).toHaveCount(0);
    await expect(
      p.getByRole("button", { name: "Adjuntar documentos" }),
    ).toBeDisabled();
  });
