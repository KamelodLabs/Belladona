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
      // Tracking is running: what is agreed is the stored version.
      doc.versions = [
        {
          name: doc.name,
          text: "Texto acordado.",
          at: 1,
          json: {
            type: "doc",
            content: [
              {
                type: "paragraph",
                content: [{ type: "text", text: "Texto acordado." }],
              },
            ],
          },
        },
      ];
      doc.baseline = 0;
      doc.text = "Texto acordado Borrador reservado.";
      doc.json = {
        type: "doc",
        content: [
          {
            type: "paragraph",
            content: [
              { type: "text", text: "Texto acordado." },
              {
                type: "text",
                text: " Borrador reservado.",
                marks: [{ type: "insertion", attrs: { author: "Ana Torres" } }],
              },
            ],
          },
        ],
      };
      doc.redline = [
        {
          title: "TERCERA.",
          parts: [{ del: "Aviso viejo" }, { ins: "Nuevo" }],
        },
      ];
      // Shared with the link guest; the external is assigned to the matter.
      db.items.push({
        id: "sh1",
        kind: "share",
        name: "Entrega",
        at: 1,
        matter: doc.matter,
        ids: [doc.id],
        copies: [
          {
            id: doc.id,
            kind: "doc",
            name: doc.name,
            text: "Texto acordado.",
            at: 1,
          },
        ],
      });
      const matter = db.items.find((d: { id: string }) => d.id === doc.matter);
      matter.team = [db.prefs.name];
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

for (const [who, prefs] of [
  ["invitado", { guest: "exp0", role: "Lector" }],
  ["externo", { external: "Sí" }],
] as const)
  test(`un ${who} lee solo el texto acordado, sin autores`, async ({
    page,
  }) => {
    await as(page, prefs);
    for (const address of ["/read/doc0", "/library?doc=doc0", "/library"]) {
      await page.goto(address);
      await expect(page.locator("main")).toBeVisible();
      if (address === "/read/doc0")
        await expect(page.getByText("Texto acordado.").first()).toBeVisible();
      await expect(page.getByText("Borrador reservado")).toHaveCount(0);
      await expect(page.locator("main ins, main del")).toHaveCount(0);
    }
  });

test("un externo recorre la aplicación sin errores ni trabajo interno", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await as(page, { external: "Sí" });
  for (const address of ["/", "/assistant", "/cases", "/reviews", "/library"]) {
    await page.goto(address);
    await expect(page.locator("main").first()).toBeVisible();
    await expect(page.getByText("Borrador reservado")).toHaveCount(0);
  }
  expect(errors).toEqual([]);
});
