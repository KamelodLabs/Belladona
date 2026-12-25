// HTTP mode: the app built with NEXT_PUBLIC_GALEEUZ_API against the contract.
import { expect, test, type Page } from "@playwright/test";
import { app, contractServer, serveHttpMode } from "./http-contract";

test.use({ baseURL: app, storageState: { cookies: [], origins: [] } });

let stop = () => {};
test.beforeAll(async () => {
  test.setTimeout(600_000);
  stop = await serveHttpMode();
});
test.afterAll(() => stop());

test("sign in with a code, boot and open a matter", async ({ page }) => {
  const server = await contractServer(page, { signedIn: false });
  await page.goto("/cases");
  // The first load answers 401: sign-in, keeping the address.
  await expect(page).toHaveURL("/login?next=%2Fcases");
  await page.getByLabel("Correo").fill("msolis@ibarrasolis.mx");
  await page.getByRole("button", { name: "Continuar", exact: true }).click();
  await page.getByLabel("Código de 6 dígitos").fill("123456");
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(page).toHaveURL("/cases");
  await page.locator("tbody a[data-row]").first().click();
  await expect(page).toHaveURL(/\/cases\/./);
  await expect(page.locator("h1")).toBeVisible();
  expect(server.sent("POST auth/verify")).toHaveLength(1);
});

test("a record edited twice in a row adopts the server's version", async ({
  page,
}) => {
  const server = await contractServer(page);
  await page.goto("/cases");
  for (const next of ["Sentencia", "Audiencia"]) {
    await page.getByRole("button", { name: /^Etapa de Amparo/ }).click();
    await page.getByRole("menuitemradio", { name: next }).click();
    await page.getByRole("button", { name: "Confirmar" }).click();
    await expect(
      page.getByRole("button", { name: /^Etapa de Amparo/ }),
    ).toContainText(next);
  }
  await expect.poll(() => server.sent("POST batch").length).toBe(2);
  const [first, second] = server
    .sent("POST batch")
    .map((s) =>
      s.body.mutations.find(
        (m: { entity?: { kind: string } }) => m.entity?.kind === "case",
      ),
    );
  // The second write names the stamp of the server, not the browser's clock.
  expect(second.expectedAt).toBeGreaterThan(1_000_000);
  expect(second.expectedAt).toBeLessThan(first.entity.at);
  await expect(page.locator(".toast")).not.toContainText("cambiaron");
});

test("a usage command shows pending, the refusal and then the new plan", async ({
  page,
}) => {
  const server = await contractServer(page);
  await page.goto("/firm/settings/plan?view=billing");
  await page.getByRole("button", { name: "Cambiar a anual" }).click();
  const dialog = page.getByRole("dialog");
  const confirm = dialog.getByRole("button", { name: "Cambiar a anual" });
  server.state.fail = [
    /usage\/commands/,
    "forbidden",
    "Tu banco rechazó el pago",
  ];
  await confirm.click();
  await expect(dialog).toContainText("Tu banco rechazó el pago");
  server.state.fail = undefined;
  server.state.slow = [/usage\/commands/, 500];
  await dialog
    .getByRole("button", { name: /Cambiar a anual|Reintentar/ })
    .click();
  await expect(
    dialog.locator("button[aria-busy=true], button:disabled"),
  ).not.toHaveCount(0);
  await expect(dialog).toBeHidden();
  await expect(page.getByText("facturación anual")).toBeVisible();
  expect(server.sent("POST usage/commands").map((s) => s.body)).toEqual([
    { type: "annual" },
    { type: "annual" },
  ]);
});

test("a firm command pauses a scheduled task", async ({ page }) => {
  const server = await contractServer(page);
  await page.goto("/firm/scheduled");
  const pause = page.getByRole("button", { name: /^Pausar / }).first();
  const name = (await pause.getAttribute("aria-label"))!.slice(7);
  await pause.click();
  await expect(
    page.getByRole("button", { name: "Reanudar " + name }),
  ).toBeVisible();
  expect(server.sent("POST firm/commands")[0]!.body).toMatchObject({
    type: "job",
    paused: true,
  });
});

test("Bandeja approves a confirmation and archives a notice", async ({
  page,
}) => {
  const server = await contractServer(page);
  await page.goto("/cases");
  const bell = page.getByRole("button", { name: /^Bandeja/ });
  await bell.click();
  await page.getByRole("button", { name: "Aprobar", exact: true }).click();
  await expect(page.locator(".toast")).toContainText("Aprobado");
  expect(server.sent("POST confirmations/commands")[0]!.body).toMatchObject({
    type: "approve",
    chatId: "h-limite",
  });
  await expect
    .poll(() => server.sent("POST inbox/n-approval/archive"))
    .toHaveLength(1);
  await bell.click();
  const review = page.locator("li[data-type=review_finished]").first();
  await review.focus();
  await page.keyboard.press("e");
  await expect
    .poll(() => server.sent("POST inbox/n-review/archive"))
    .toHaveLength(1);
  await expect(page.locator("li[data-type=review_finished]")).toHaveCount(0);
});

test("a table review is tried, started and followed to its end", async ({
  page,
}) => {
  const server = await contractServer(page);
  await page.goto("/reviews/new?matter=plaza");
  await page.getByText(/Seleccionar todos los contratos/).click();
  await page.getByLabel("Nombre de la revisión").fill("Rentas");
  await page.getByRole("button", { name: "Probar", exact: true }).click();
  await expect(page.locator(".tr-trial tbody tr")).toHaveCount(3);
  expect(
    server.sent("POST reviews/sample-run")[0]!.body.documentIds,
  ).toHaveLength(3);
  await page.getByRole("button", { name: "Crear revisión" }).click();
  const confirm = page.getByRole("dialog", { name: "Crear revisión" });
  if (await confirm.isVisible())
    await confirm.getByRole("button", { name: "Crear revisión" }).click();
  await expect(page).toHaveURL(/\/reviews\/(?!new)/);
  const id = page.url().split("/reviews/")[1]!.split("?")[0]!;
  const stop = page.getByRole("button", { name: "Detener" });
  await expect(stop).toBeVisible();
  expect(server.sent(`POST reviews/${id}/run`)).toHaveLength(1);
  // The server finishes and says so.
  const review = (await server.store.get(id)) as { table?: object };
  await server.change(id, { table: { ...review.table, state: "finished" } });
  await server.announce([id]);
  await expect(stop).toBeHidden();
});

test("a stream event refreshes a record on screen", async ({ page }) => {
  const server = await contractServer(page);
  await page.goto("/cases");
  await expect(page.locator('tbody a[href="/cases/plaza"]')).toBeVisible();
  await server.change("plaza", { name: "Plaza renombrada" });
  await server.announce(["plaza"]);
  await expect(page.locator('tbody a[href="/cases/plaza"]')).toContainText(
    "Plaza renombrada",
  );
  expect(server.sent("GET entities/plaza")).toHaveLength(1);
});

test("a 401 on any call returns to sign-in", async ({ page }) => {
  const server = await contractServer(page);
  await page.goto("/cases");
  await expect(page.locator("tbody a[data-row]").first()).toBeVisible();
  server.state.signedIn = false;
  await page.getByRole("button", { name: /^Etapa de Amparo/ }).click();
  await page.getByRole("menuitemradio", { name: "Sentencia" }).click();
  await page.getByRole("button", { name: "Confirmar" }).click();
  await expect(page).toHaveURL("/login?next=%2Fcases");
});

test("an agent turn streams, and the stored chat is read back", async ({
  page,
}) => {
  const server = await contractServer(page);
  await page.goto("/assistant");
  await page.getByLabel("Consulta", { exact: true }).fill("Resume lo recibido");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/assistant\/(?!new)./);
  await expect(page.getByText("Respuesta del servidor.")).toHaveCount(1);
  const id = page.url().split("/assistant/")[1]!;
  expect(server.sent(`POST chats/${id}/turns`)).toHaveLength(1);
  // The chat was created before the turn and written once by the client.
  expect(server.sent("POST batch")).toHaveLength(1);
});

test("the portal: verify, answer and submit by link", async ({ page }) => {
  const server = await contractServer(page, { signedIn: false });
  await page.goto("/p/7Kd2-QmX9");
  await page.getByLabel("Código de 6 dígitos").fill("482913");
  await page.getByRole("button", { name: "Completar lo pendiente" }).click();
  await page.getByLabel(/obras o adaptaciones/).fill("Aire en 2022");
  await expect
    .poll(() => server.state.seen.some((s) => s.body?.value === "Aire en 2022"))
    .toBe(true);
  await page.getByRole("button", { name: /^Enviar lo que tengo/ }).click();
  await expect(page.locator("h1")).toHaveText("Recibimos lo que enviaste");
  expect(server.sent("POST portal/7Kd2-QmX9/submit")).toHaveLength(1);
  // A guest only ever calls the portal.
  expect(
    server.state.seen.filter((s) => !s.path.startsWith("portal/")),
  ).toEqual([]);
});

test("sessions and the second factor go through the access port", async ({
  page,
}) => {
  const server = await contractServer(page);
  await page.goto("/firm/settings/security");
  await page.getByRole("button", { name: "Cerrar las demás sesiones" }).click();
  await expect(
    page.getByRole("button", { name: "Cerrar", exact: true }),
  ).toHaveCount(0);
  expect(server.sent("DELETE auth/sessions")).toHaveLength(1);
  await page.getByRole("button", { name: "Administrar" }).click();
  await page.getByRole("button", { name: "Confirmar" }).click();
  await expect(page.getByText("Sin activar.")).toBeVisible();
  expect(server.sent("DELETE auth/second-factor")).toHaveLength(1);
});

test("requests to Galeeuz and the full calendar reach the server", async ({
  page,
}) => {
  const server = await contractServer(page);
  await page.goto("/firm/settings/jurisdictions/ew");
  await page.getByRole("button", { name: "Solicitar cobertura" }).click();
  expect(server.sent("POST vendor-requests")).toHaveLength(0);
  await page.getByRole("button", { name: "Confirmar" }).click();
  await expect(page.locator(".toast")).toContainText("Solicitud enviada");
  expect(server.sent("POST vendor-requests")[0]!.body).toMatchObject({
    kind: "coverage",
  });
  await page
    .getByRole("button", { name: "Ver el calendario 2027 completo" })
    .click();
  await expect(page.getByRole("dialog")).toContainText("Año Nuevo");
});

test("a scan is recognized and a flagged delivery accepted by command", async ({
  page,
}) => {
  const server = await contractServer(page);
  await page.goto("/compare/acta/addendum");
  await page
    .getByRole("button", { name: "Reconocer texto y reintentar" })
    .click();
  await expect(page.getByText("No se puede leer este escaneo")).toBeHidden();
  expect(server.sent("POST documents/acta/recognize")).toHaveLength(1);
  await page.goto("/cases/plaza/requests/s-ocupacion");
  await page.getByRole("button", { name: "Aceptar así" }).click();
  await expect(page.locator(".toast")).toContainText("Entrega aceptada");
  expect(
    server.state.seen.filter((s) => s.path.endsWith("/accept")),
  ).toHaveLength(1);
});

const ask = async (page: Page, question: string) => {
  await page.goto("/assistant");
  await page.getByLabel("Consulta", { exact: true }).fill(question);
  await page.keyboard.press("Enter");
};

test("a turn that asks is answered by the next turn", async ({ page }) => {
  const server = await contractServer(page);
  await ask(page, "Elige una");
  const card = page.getByRole("form", { name: "Pregunta del agente" });
  await card.getByText("El addendum").click();
  await card.getByRole("button", { name: "Continuar" }).click();
  await expect(page.getByText("Respuesta del servidor.")).toBeVisible();
  const turns = server.state.seen.filter((s) => s.path.endsWith("/turns"));
  expect(turns.map((s) => s.body.question)).toEqual([
    "Elige una",
    "El addendum",
  ]);
});

test("stopping a turn tells the server", async ({ page }) => {
  const server = await contractServer(page);
  await ask(page, "Espera hasta que lo detenga");
  await expect.poll(() => server.state.open.length).toBe(1);
  await page.getByRole("button", { name: "Detener", exact: true }).click();
  await expect
    .poll(() => server.state.seen.filter((s) => s.path.endsWith("/stop")))
    .toHaveLength(1);
});

test("a guest uploads a file through the portal", async ({ page }) => {
  const server = await contractServer(page, { signedIn: false });
  await page.goto("/p/7Kd2-QmX9");
  await page.getByLabel("Código de 6 dígitos").fill("482913");
  await page.getByRole("button", { name: "Completar lo pendiente" }).click();
  await page.getByLabel("Acta constitutiva y sus reformas").setInputFiles({
    name: "acta.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.4"),
  });
  await expect(page.locator(".pt-file")).toContainText(["acta.pdf"]);
  expect(
    server.state.seen.filter((s) => s.path.endsWith("/files")),
  ).toHaveLength(1);
});

test("enrolling a second factor opens the server's page", async ({ page }) => {
  const server = await contractServer(page);
  server.state.factor = { enabled: false };
  await page.route("https://id.example.test/**", (route) =>
    route.fulfill({ contentType: "text/html", body: "<h1>Alta</h1>" }),
  );
  await page.goto("/firm/settings/security");
  await page.getByRole("button", { name: "Administrar" }).click();
  await expect(page).toHaveURL("https://id.example.test/enroll");
  expect(server.sent("POST auth/second-factor")).toHaveLength(1);
});
