import { expect, test } from "@playwright/test";
import { dataKey, type DB } from "../src/features/overview/model";

test("un valor excepcional queda como texto solo en la aparición elegida y admite deshacer", async ({
  page,
}) => {
  await page.goto("/studio/doc0");
  const ed = page.locator(".sheet .tiptap");
  for (let i = 0; i < 2; i++) {
    await ed.press("Control+End");
    await page.keyboard.type(" @Cliente");
    await ed.press("Enter");
  }
  const fields = ed.locator("[data-field]");
  await expect(fields).toHaveCount(2);
  await fields.last().click();
  await page.getByLabel("Valor del campo").fill("Filial local");
  await page.getByText("Convertir solo esta aparición en texto fijo").click();
  await expect(fields).toHaveCount(1);
  await expect(ed).toContainText("Filial local");
  await ed.press("Control+z");
  await expect(fields).toHaveCount(2);
  await ed.press("Control+y");
  await page.reload();
  await expect(fields).toHaveCount(1);
  await expect(ed).toContainText("Filial local");
});

test("posición por documento y pegado simple, enriquecido y tabular con marcado de Word", async ({
  page,
}) => {
  await page.goto("/studio/doc0");
  const ed = page.locator(".sheet .tiptap");
  await ed.waitFor();
  await page.evaluate((key) => {
    const db = JSON.parse(localStorage.getItem(key)!) as DB;
    const d = db.items.find((i) => i.id === "doc0")!;
    delete d.json;
    d.text =
      "Cláusula de prueba con renovación y condiciones pactadas.\n".repeat(850);
    localStorage.setItem(key, JSON.stringify(db));
  }, dataKey);
  await page.reload();
  await ed.waitFor();
  const canvas = page.locator(".canvas");
  await canvas.evaluate((el) => (el.scrollTop = 2500));
  await expect
    .poll(() =>
      page.evaluate(() => sessionStorage.getItem("studio-scroll:doc0")),
    )
    .toBe("2500");
  await page.goto("/studio/annex");
  await ed.waitFor();
  await expect.poll(() => canvas.evaluate((el) => el.scrollTop)).toBe(0);
  await page.goto("/studio/doc0");
  await ed.waitFor();
  await expect.poll(() => canvas.evaluate((el) => el.scrollTop)).toBe(2500);
  await ed.press("Control+End");
  for (const [mime, content] of [
    ["text/plain", "Texto limpio"],
    ["text/html", '<p class="MsoNormal"><b>Cláusula especial</b></p>'],
    [
      "text/html",
      '<table class="MsoTableGrid"><tr><td>Vigencia pactada</td><td>Doce meses</td></tr></table>',
    ],
  ]) {
    await ed.evaluate(
      (el, [mime, content]) => {
        const data = new DataTransfer();
        data.setData(mime, content);
        el.dispatchEvent(
          new ClipboardEvent("paste", {
            bubbles: true,
            cancelable: true,
            clipboardData: data,
          }),
        );
      },
      [mime, content],
    );
  }
  await page.reload();
  await expect(ed).toContainText("Texto limpio");
  await expect(ed.locator("strong")).toContainText("Cláusula especial");
  await expect(ed.locator("td").first()).toContainText("Vigencia pactada");
});
