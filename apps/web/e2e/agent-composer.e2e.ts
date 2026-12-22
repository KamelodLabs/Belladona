import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { dataKey } from "../src/features/overview/model";

const box = (p: import("@playwright/test").Page) =>
  p.getByLabel("Consulta", { exact: true });

test("Enter envía, Shift+Enter agrega una línea y la composición IME no envía", async ({
  page: p,
}) => {
  await p.goto("/assistant/exp0");
  const input = box(p);
  await input.fill("Primera línea");
  await input.press("Shift+Enter");
  await input.type("segunda");
  await expect(input).toHaveValue("Primera línea\nsegunda");
  expect(await input.evaluate((e) => e.clientHeight)).toBeGreaterThan(30);
  // Enter while an input method is composing confirms the word, nothing more.
  await input.evaluate((e) =>
    e.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "Enter",
        isComposing: true,
        keyCode: 229,
        bubbles: true,
        cancelable: true,
      }),
    ),
  );
  await expect(p.locator(".question")).toHaveCount(0);
  await input.press("Enter");
  await expect(p.locator(".question")).toHaveText("Primera línea\nsegunda");
});

test("la barra diagonal ofrece acciones con teclado y un chip se puede quitar", async ({
  page: p,
}) => {
  await p.goto("/assistant/exp0");
  const input = box(p);
  await input.fill("/");
  const menu = p.getByRole("listbox", { name: "Acciones" });
  await expect(menu.getByRole("option", { name: /Cronología/ })).toBeVisible();
  await input.press("ArrowDown");
  await input.press("Enter");
  await expect(menu).toHaveCount(0);
  await expect(input).not.toHaveValue("/");
  await input.fill("/");
  await input.press("Escape");
  await expect(menu).toHaveCount(0);
  await expect(input).toHaveValue("/");
  // Sources show as chips that can be removed one by one.
  await p.getByRole("button", { name: "Adjuntar documentos" }).click();
  await p.locator("dialog input[type=file]").setInputFiles({
    name: "nota-demo.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("Nota ficticia del despacho."),
  });
  const chips = p.getByLabel("Documentos adjuntos");
  await expect(chips).toContainText("nota-demo.txt");
  await chips.getByRole("button", { name: "Quitar nota-demo.txt" }).click();
  await expect(chips).toHaveCount(0);
});

test("arrastrar un archivo muestra la zona de entrega y lo adjunta", async ({
  page: p,
}) => {
  await p.goto("/assistant/exp0");
  const transfer = await p.evaluateHandle(() => {
    const t = new DataTransfer();
    t.items.add(
      new File(["Texto ficticio."], "arrastre.txt", { type: "text/plain" }),
    );
    return t;
  });
  const zone = p.locator(".composer");
  await zone.dispatchEvent("dragenter", { dataTransfer: transfer });
  await expect(p.locator(".dropOverlay")).toBeVisible();
  await zone.dispatchEvent("dragleave");
  await expect(p.locator(".dropOverlay")).toHaveCount(0);
  await zone.dispatchEvent("drop", { dataTransfer: transfer });
  await expect(p.getByLabel("Documentos adjuntos")).toContainText(
    "arrastre.txt",
  );
});

test("el expediente queda fijo y la interfaz explica cómo cambiarlo", async ({
  page: p,
}) => {
  await p.goto("/assistant/exp0");
  const scope = p.getByLabel("Alcance de la consulta");
  await expect(scope).toBeDisabled();
  await expect(p.locator(".composer")).toContainText(
    "El expediente queda fijo mientras dure la conversación",
  );
  await p
    .getByRole("button", {
      name: "Nueva conversación para cambiar de expediente",
    })
    .click();
  await expect(box(p)).toBeVisible();
});

test("«Según el texto seleccionado» solo aparece si hay fuentes elegidas", async ({
  page: p,
}) => {
  await p.goto("/assistant/exp0");
  await box(p).fill("¿Cómo funciona la renovación?");
  await box(p).press("Enter");
  await expect(p.locator(".answerText")).toContainText("30 días");
  await expect(p.locator(".answerText")).not.toContainText(
    "Según el texto seleccionado",
  );
  await expect(p.locator(".answerText .p").first()).toContainText(
    "Según Contrato de suministro.docx: «La renovación",
  );
});

test("al subir en una conversación larga aparece «Ir al final» y lleva abajo", async ({
  page: p,
}) => {
  await p.goto("/assistant");
  await expect(box(p)).toBeVisible();
  await p.evaluate((key) => {
    const db = JSON.parse(localStorage.getItem(key)!);
    const messages = Array.from({ length: 14 }, (_, i) => ({
      q: "Pregunta " + (i + 1),
      a: Array(6)
        .fill("Respuesta ficticia con varias frases para ocupar espacio.")
        .join(" "),
      key: "reply-long-" + i,
      scope: "exp0",
    }));
    db.items.unshift({
      id: "chatLong",
      kind: "chat",
      name: "Larga",
      at: Date.now(),
      matter: "exp0",
      ids: [],
      messages,
    });
    localStorage.setItem(key, JSON.stringify(db));
  }, dataKey);
  await p.goto("/assistant/chatLong");
  const list = p.locator(".messages");
  await expect(p.getByRole("button", { name: "Ir al final" })).toHaveCount(0);
  await list.evaluate((e) => (e.scrollTop = 0));
  const jump = p.getByRole("button", { name: "Ir al final" });
  await expect(jump).toBeVisible();
  await jump.click();
  await expect(jump).toHaveCount(0);
  await expect
    .poll(() =>
      list.evaluate((e) => e.scrollHeight - e.scrollTop - e.clientHeight),
    )
    .toBeLessThan(40);
});

for (const scheme of ["light", "dark"] as const)
  test(
    "la respuesta con citas no tiene fallas de accesibilidad (" + scheme + ")",
    async ({ page: p }) => {
      await p.emulateMedia({ colorScheme: scheme });
      await p.setViewportSize({ width: 360, height: 800 });
      await p.goto("/assistant/exp0");
      await box(p).fill("¿Cómo funciona la renovación?");
      await box(p).press("Enter");
      await expect(p.locator(".cite").first()).toBeVisible();
      await expect(p.locator('.agentTurn[data-phase="running"]')).toHaveCount(
        0,
      );
      const scroll = await p.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      );
      expect(scroll).toBeLessThanOrEqual(0);
      const { violations } = await new AxeBuilder({ page: p }).analyze();
      expect(violations.map((v) => v.id + ": " + v.nodes[0].html)).toEqual([]);
    },
  );
