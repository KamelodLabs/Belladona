import { test, expect, type Page } from "@playwright/test";

const key = "galeeuz-workspace-v1";
/** Gives doc0 an internal comment and signs in as an outsider. */
async function as(page: Page, prefs: Record<string, string>) {
  await page.goto("/library");
  await page
    .getByRole("button", { name: /Contrato de suministro/ })
    .first()
    .waitFor();
  await page.evaluate(
    ([key, prefs]) => {
      const db = JSON.parse(localStorage.getItem(key as string)!);
      const doc = db.items.find((d: { id: string }) => d.id === "doc0");
      doc.notes = [
        {
          from: 1,
          to: 2,
          quote: "Contrato",
          author: "Ana Torres",
          body: "Nota interna: ceder hasta 10 %.",
        },
      ];
      doc.redline = [
        {
          title: "TERCERA.",
          parts: [{ del: "Aviso viejo" }, { ins: "Nuevo" }],
        },
      ];
      Object.assign(db.prefs, prefs);
      localStorage.setItem(key as string, JSON.stringify(db));
    },
    [key, prefs] as const,
  );
}
const secret = async (page: Page) => {
  await expect(page.getByText("Nota interna")).toHaveCount(0);
  await expect(page.getByText("Aviso viejo")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Comentarios" })).toHaveCount(
    0,
  );
  await expect(page.getByRole("tab", { name: /Comentarios/ })).toHaveCount(0);
};

for (const [who, prefs] of [
  ["invitado", { guest: "exp0", role: "Lector" }],
  ["externo", { external: "Sí" }],
] as const) {
  test(`un ${who} no ve comentarios ni cambios en un teléfono`, async ({
    page,
  }) => {
    await as(page, prefs);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/library?doc=doc0");
    await expect(page.locator(".dc-reading")).toBeVisible();
    await secret(page);
  });
  test(`un ${who} no llega al editor ni a la comparación`, async ({ page }) => {
    await as(page, prefs);
    await page.goto("/studio/doc0");
    const gone = page.getByRole("button", {
      name: /^Ir a (Documentos|Expedientes)$/,
    });
    // An external reads it on the reading page; a guest is told nothing.
    if ("external" in prefs) await expect(page).toHaveURL(/\/read\/doc0$/);
    else await expect(gone).toBeVisible();
    await expect(page.locator(".tiptap")).toHaveCount(0);
    await secret(page);
    await page.goto("/compare/doc0/doc0/0");
    await expect(gone).toBeVisible();
    await expect(page.getByRole("heading", { name: "Comparar" })).toHaveCount(
      0,
    );
  });
}
