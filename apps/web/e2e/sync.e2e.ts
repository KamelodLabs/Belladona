import { test, expect, type Page } from "@playwright/test";

const key = "galeeuz-workspace-v1";
// The server stays up: only what the browser reports changes, so a reload works.
async function connection(page: Page, online: boolean) {
  await page.evaluate((online) => {
    sessionStorage.setItem("__offline", online ? "" : "1");
    dispatchEvent(new Event(online ? "online" : "offline"));
  }, online);
}
const state = (page: Page) =>
  page.getByRole("status", { name: "Estado de guardado" });
async function append(page: Page, clause: string, text: string) {
  await page.locator(".tiptap").getByText(clause).click();
  await page.keyboard.press("End");
  await page.keyboard.insertText(text);
}
const stored = (page: Page) =>
  page.evaluate(
    (key) =>
      JSON.parse(localStorage.getItem(key)!).items.find(
        (d: { id: string }) => d.id === "doc0",
      ),
    key,
  );
/** Somebody else rewrites a clause while this computer is offline. */
async function rewrite(page: Page, from: string, to: string) {
  await page.evaluate(
    ([key, from, to]) => {
      const db = JSON.parse(localStorage.getItem(key!)!);
      const doc = db.items.find((d: { id: string }) => d.id === "doc0");
      doc.text = doc.text.replace(from, to);
      doc.json = {
        type: "doc",
        content: doc.text.split("\n").map((text: string) => ({
          type: "paragraph",
          content: [{ type: "text", text }],
        })),
      };
      doc.savedBy = "Fernanda Rueda";
      doc.at += 1;
      localStorage.setItem(key!, JSON.stringify(db));
    },
    [key, from, to],
  );
}
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(Navigator.prototype, "onLine", {
      get: () => sessionStorage.getItem("__offline") !== "1",
    }),
  );
  await page.goto("/studio/doc0");
  await page.locator(".tiptap").waitFor();
});

test("lo escrito sin conexión sobrevive a recargar y se envía una vez", async ({
  page,
}) => {
  await connection(page, false);
  await expect(state(page)).toHaveText("Sin conexión");
  await expect(
    page.getByText(
      "Sin conexión: los cambios se guardan en este equipo. Se enviarán al reconectar.",
    ),
  ).toBeVisible();
  await append(page, "doce meses", " Sin red.");
  expect((await stored(page)).text).not.toContain("Sin red.");
  await page.reload();
  await expect(page.locator(".tiptap")).toContainText("Sin red.");
  await connection(page, true);
  await expect(state(page)).toHaveText("Sincronizado");
  await expect(
    page.getByText(/^Conexión restablecida\. Se envi(ó|aron) \d+ cambios?/),
  ).toBeVisible();
  const text = (await stored(page)).text as string;
  expect(text.split("Sin red.")).toHaveLength(2);
  await page.reload();
  await expect(page.getByText(/^Conexión restablecida/)).toHaveCount(0);
});

test("dos textos para una cláusula: se elige uno y el otro queda en Versiones", async ({
  page,
}) => {
  // The stored record keeps the same blocks the other side rewrites.
  await append(page, "doce meses", " Base.");
  await connection(page, false);
  await append(page, "doce meses", " Lo mío.");
  await rewrite(page, "doce meses", "seis meses");
  await connection(page, true);
  const dialog = page.getByRole("dialog", {
    name: "Fernanda cambió esta cláusula mientras editabas",
  });
  await expect(dialog).toContainText(
    "Ninguna versión se pierde: la que no elijas queda en Versiones.",
  );
  await expect(dialog).toContainText("La tuya");
  await expect(dialog).toContainText("La de Fernanda Rueda");
  await expect(page.getByText("Fernanda edita SEGUNDA")).toBeVisible();
  // Leaving the choice open keeps it marked in the text.
  await dialog
    .getByRole("button", { name: "Ver ambas en el documento" })
    .click();
  await expect(dialog).toHaveCount(0);
  const marked = page.locator(".ed-rival");
  await expect(marked).toContainText("seis meses");
  await expect(page.locator(".tiptap")).toContainText("Lo mío.");
  await page.getByRole("button", { name: "Elegir texto" }).click();
  await dialog.getByRole("button", { name: "Conservar la suya" }).click();
  await expect(page.locator(".tiptap")).toContainText("seis meses");
  await expect(page.locator(".tiptap")).not.toContainText("Lo mío.");
  await expect(marked).toHaveCount(0);
  const doc = await stored(page);
  expect(doc.conflicts ?? []).toEqual([]);
  expect(
    doc.versions.some((v: { text: string }) => v.text.includes("Lo mío.")),
  ).toBe(true);
});

test("un guardado fallido lo dice y ofrece reintentar", async ({ page }) => {
  await page.evaluate(() => {
    const real = Storage.prototype.setItem;
    let fail = true;
    Storage.prototype.setItem = function (k, v) {
      if (fail && k === "galeeuz-workspace-v1") {
        fail = false;
        throw new DOMException("full", "QuotaExceededError");
      }
      real.call(this, k, v);
    };
  });
  await append(page, "doce meses", " Uno.");
  await expect(state(page)).toHaveText("No se guardó");
  await expect(
    page.getByText(
      "No se pudo guardar. Tu texto sigue en este equipo; no cierres la pestaña.",
    ),
  ).toBeVisible();
  await page
    .locator(".ed-notice")
    .getByRole("button", { name: "Reintentar" })
    .click();
  await expect(state(page)).toHaveText("Guardado");
});
