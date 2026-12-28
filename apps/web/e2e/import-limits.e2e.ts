import { openDoc, upload } from "./library";
import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { dataKey, type DB } from "../src/features/overview/model";

const fixture = (name: string, text: string) => ({
  name,
  mimeType: "text/plain",
  buffer: Buffer.from(text),
});
const records = (page: Page) =>
  page.evaluate(
    (key) => (JSON.parse(localStorage.getItem(key)!) as DB).items,
    dataKey,
  );

test("la biblioteca distingue colisiones incluso tras recargar y conserva ambos originales", async ({
  page,
}) => {
  await page.goto("/library");
  await upload(page, fixture("Prueba.txt", "original uno"));
  await expect(page.locator(".dc-list")).toContainText("Prueba.txt");
  await page.reload();
  await upload(page, fixture("prueba.txt", "original dos"));
  await page.getByRole("button", { name: "Conservar ambos" }).click();
  await expect(page.locator(".dc-list")).toContainText("prueba (2).txt");
  const found = (await records(page)).filter((i) =>
    i.name.toLowerCase().startsWith("prueba"),
  );
  expect(found.map((i) => i.text)).toEqual(["original dos", "original uno"]);
  expect(found[0].file).not.toEqual(found[1].file);
});

test("un archivo inválido no se oculta entre éxitos y el límite admite 300 000 caracteres", async ({
  page,
}) => {
  await page.goto("/library");
  await upload(page, [
    fixture("falso.png", "texto"),
    fixture("binario.exe", "x"),
    fixture("largo.txt", "z".repeat(300001)),
    fixture("válido.txt", "a".repeat(300000)),
  ]);
  await expect(page.locator(".dc-list")).toContainText("válido.txt");
  const notice = page.locator(".dc-tray");
  for (const name of ["falso.png", "binario.exe", "largo.txt"]) {
    await expect(notice).toContainText(name);
    await expect(page.locator(".dc-list")).not.toContainText(name);
  }
  expect(
    (await records(page)).find((i) => i.name === "válido.txt")?.text?.length,
  ).toBe(300000);
});

test("una imagen escaneada en PDF conserva el original y avisa que no tiene OCR", async ({
  page,
}) => {
  const printer = await page.context().newPage();
  await printer.setContent('<canvas width="340" height="180"></canvas>');
  await printer.evaluate(() => {
    const c = document.querySelector("canvas")!.getContext("2d")!;
    c.font = "24px Arial";
    c.fillText("Aviso de renovación", 30, 70);
  });
  const buffer = await printer.pdf();
  await printer.close();
  await page.goto("/library");
  await upload(page, {
    name: "Escaneado.pdf",
    mimeType: "application/pdf",
    buffer,
  });
  await expect(page.locator(".dc-tray")).toContainText("Escaneo sin texto", {
    timeout: 12000,
  });
  await openDoc(page, "Escaneado.pdf");
  await expect(page.locator(".dc-original")).toContainText("OCR");
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: "Descargar original" }).click();
  expect(await readFile(await (await pending).path())).toEqual(buffer);
});

test("20 MB exactos pasan a validación de contenido y un byte adicional se rechaza antes", async ({
  page,
}) => {
  await page.goto("/library");
  await page.locator("main input[type=file]").evaluate((input) => {
    const dt = new DataTransfer();
    for (const size of [20000000, 20000001])
      dt.items.add(
        new File([new Uint8Array(size).fill(65)], size + ".txt", {
          type: "text/plain",
        }),
      );
    (input as HTMLInputElement).files = dt.files;
    input.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Subir", exact: true })
    .click();
  await expect(page.locator(".dc-tray")).toContainText("300 000");
  await expect(page.locator(".dc-tray")).toContainText("20 MB");
  await expect(page.locator(".dc-list")).not.toContainText("2000000");
});

test("PDF mixto y largo distinguen extracción parcial de documento completo", async ({
  page,
}) => {
  test.setTimeout(45000);
  const printer = await page.context().newPage();
  await printer.setContent(
    '<p style="break-after:page">Texto de apertura</p><canvas></canvas>',
  );
  await printer.evaluate(() =>
    document
      .querySelector("canvas")!
      .getContext("2d")!
      .fillText("Imagen de cláusula", 5, 40),
  );
  const mixed = await printer.pdf();
  await printer.setContent(
    Array.from(
      { length: 121 },
      (_, i) => '<p style="break-before:page">Cláusula ' + (i + 1) + "</p>",
    ).join(""),
  );
  const long = await printer.pdf();
  await printer.close();
  await page.goto("/library");
  await upload(page, [
    { name: "Mixto.pdf", mimeType: "application/pdf", buffer: mixed },
    { name: "Extenso.pdf", mimeType: "application/pdf", buffer: long },
  ]);
  await expect(page.locator(".dc-tray")).toContainText(
    "PDF con texto parcial",
    {
      timeout: 15000,
    },
  );
  await expect(page.locator(".dc-tray")).toContainText("Primeras 120 páginas", {
    timeout: 20000,
  });
  const found = (await records(page)).find((i) => i.name === "Extenso.pdf");
  expect(found?.text).toContain("Cláusula 120");
  expect(found?.text).not.toContain("Cláusula 121");
  await openDoc(page, "Extenso.pdf");
  await expect(page.locator(".dc-original")).toContainText(
    "primeras 120 páginas",
  );
});
