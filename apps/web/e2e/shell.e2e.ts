import { test, expect, type Page } from "@playwright/test";

const routes = [
  "assistant",
  "cases",
  "cases/exp0",
  "cases/exp0/docs",
  "cases/exp0/chats",
  "cases/exp0/reviews",
  "cases/exp0/tasks",
  "cases/exp0/activity",
  "cases/exp0/shared",
  "clients",
  "clients/cli0",
  "library",
  "calendar",
  "reviews",
  "compare",
  "history",
  "firm/playbooks",
  "firm/templates",
  "firm/scheduled",
  "firm/team",
  "firm/settings/profile",
  "firm/settings/firm",
  "firm/settings/jurisdictions",
  "firm/settings/security",
  "firm/audit",
  "onboarding",
  "login",
  "p/invalid",
];
for (const route of routes)
  test(
    "ninguna ruta desborda en horizontal a 360px: " + route,
    async ({ page }) => {
      await page.setViewportSize({ width: 360, height: 740 });
      await page.goto("/" + route);
      await page.locator("h1").first().waitFor();
      const overflow = await page.evaluate(() => {
        const el = document.documentElement;
        return [
          el.scrollWidth - el.clientWidth,
          document.body.scrollWidth - document.body.clientWidth,
          ...[...document.querySelectorAll("main")].map(
            (m) => m.scrollWidth - m.clientWidth,
          ),
        ];
      });
      expect(Math.max(...overflow)).toBeLessThanOrEqual(0);
    },
  );

test("el aviso sale con transición y permanece hasta terminar", async ({
  page,
}) => {
  await page.goto("/cases");
  await page.evaluate(() => {
    const seen: string[] = ((window as never as { seen: string[] }).seen = []);
    new MutationObserver(() => {
      const t = document.querySelector<HTMLElement>(".toast");
      if (t) seen.push(t.dataset.open!);
    }).observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
    });
  });
  await page.getByRole("button", { name: /^Etapa de Amparo/ }).click();
  await page.getByRole("menuitemradio", { name: "Sentencia" }).click();
  await page.getByRole("button", { name: "Confirmar" }).click();
  await expect(page.locator(".toast")).toHaveText("Etapa actualizada");
  // The design keeps a toast for at least ten seconds (layer rules).
  await expect(page.locator(".toast")).toHaveCount(0, { timeout: 14000 });
  const seen = await page.evaluate(
    () => (window as never as { seen: string[] }).seen,
  );
  expect(seen[0]).toBe("true");
  expect(seen).toContain("false");
});

test("en móvil el diálogo es una hoja inferior con asa", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/cases?view=clients");
  await page.getByRole("button", { name: "Nuevo cliente" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog.locator(".grabber")).toBeVisible();
  await expect
    .poll(async () => {
      const b = (await dialog.boundingBox())!;
      return Math.round(b.y + b.height);
    })
    .toBe(844);
  expect((await dialog.boundingBox())!.width).toBe(390);
});

test("el enlace de salto lleva al contenido", async ({ page }) => {
  await page.goto("/cases");
  await page.locator("h1").first().waitFor();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(page.locator("#main-content")).toBeFocused();
});

for (const [width, chrome] of [
  [1440, "aside.appSide"],
  [1024, ".ui-rail"],
  [390, ".ui-tabbar"],
] as const)
  test("la navegación tiene cinco destinos a " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/cases");
    const links = page.locator(chrome).getByRole("navigation").first();
    const nav = chrome === ".ui-tabbar" ? page.locator(chrome) : links;
    await expect(nav.getByRole("link")).toHaveCount(5);
  });

test("un identificador desconocido y uno sin acceso dan la misma página", async ({
  page,
}) => {
  const seen = [];
  for (const path of ["/cases/no-existe", "/cases/cli0"]) {
    await page.goto(path);
    await expect(page.getByText("No encontramos esta página")).toBeVisible();
    seen.push(await page.locator("main").innerText());
  }
  expect(seen[0]).toBe(seen[1]);
});

test("Alt N abre una conversación salvo dentro de un campo", async ({
  page,
}) => {
  await page.goto("/cases");
  await page
    .getByRole("textbox")
    .or(page.getByRole("searchbox"))
    .first()
    .focus();
  await page.keyboard.press("Alt+n");
  await expect(page).toHaveURL(/\/cases$/);
  await page.locator("h1").first().click();
  await page.keyboard.press("Alt+n");
  await expect(page).toHaveURL(/\/assistant\/new\//);
});

test("sin conexión un aviso lo dice hasta que vuelve", async ({
  page,
  context,
}) => {
  await page.goto("/cases");
  await page.locator("h1").first().waitFor();
  await context.setOffline(true);
  const banner = page.getByText("Sin conexión. Puedes leer lo que ya abriste");
  await expect(banner).toBeVisible();
  await context.setOffline(false);
  await expect(banner).toBeHidden();
});

test("cambiar de despacho no deja datos del anterior", async ({ page }) => {
  await page.goto("/cases");
  await page.locator("h1").first().waitFor();
  await page.evaluate(() => {
    localStorage.setItem(
      "galeeuz-workspaces",
      JSON.stringify([
        { id: "", name: "Primero", job: "Propietario" },
        { id: "otro", name: "Segundo despacho", job: "Miembro" },
      ]),
    );
    sessionStorage.setItem("draft:general", "del primero");
  });
  await page.reload();
  const recent = page.getByRole("navigation", { name: "Recientes" });
  await expect(recent.getByRole("link").first()).toBeVisible();
  await page.locator("button.appFirm").click();
  await page.getByRole("menuitemradio", { name: /Segundo/ }).click();
  await expect(page.locator("button.appFirm")).toContainText("Segundo");
  await expect(recent.getByRole("link")).toHaveCount(0);
  expect(
    await page.evaluate(() => sessionStorage.getItem("draft:general")),
  ).toBeNull();
});

// The notices of the sample firm live in the full workspace.
test.describe("Bandeja", () => {
  test.use({ storageState: { cookies: [], origins: [] } });
  const bell = /^Bandeja, \d+/;
  const count = (page: Page) => page.locator(".appBell b");

  test("la cuenta son sus filas, y aprobar quita el aviso", async ({
    page,
  }) => {
    await page.goto("/cases");
    await page.getByRole("button", { name: bell }).click();
    const inbox = page.getByRole("dialog", { name: "Bandeja" });
    const rows = inbox.locator("li[data-type]");
    await expect(rows.first()).toBeVisible();
    const before = await rows.count();
    await expect(count(page)).toHaveText(String(before));
    await inbox.getByRole("button", { name: "Aprobar", exact: true }).click();
    await expect(count(page)).toHaveText(String(before - 1));
    await page.reload();
    await expect(count(page)).toHaveText(String(before - 1));
  });

  test("Enter abre una solicitud de aprobación, no la aprueba", async ({
    page,
  }) => {
    await page.goto("/cases");
    await page.getByRole("button", { name: bell }).click();
    await page.locator('li[data-type="approval"]').focus();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/assistant\/h-limite$/);
    await expect(
      page.getByRole("region", { name: "Aprobación pendiente" }),
    ).toBeVisible();
  });

  test("un Lector no ve decisiones en la Bandeja", async ({ page }) => {
    await page.goto("/cases");
    await page.locator("tbody a[data-row]").first().waitFor();
    await page.evaluate(() => {
      const db = JSON.parse(localStorage.getItem("galeeuz-workspace-v1")!);
      db.prefs.role = "Lector";
      localStorage.setItem("galeeuz-workspace-v1", JSON.stringify(db));
    });
    await page.reload();
    await page.getByRole("button", { name: bell }).click();
    const inbox = page.getByRole("dialog", { name: "Bandeja" });
    await expect(inbox.locator("li[data-type]").first()).toBeVisible();
    await expect(
      inbox.getByRole("button", {
        name: /^(Aprobar|Rechazar|Reanudar|Marcar cumplido)/,
      }),
    ).toHaveCount(0);
  });
});
