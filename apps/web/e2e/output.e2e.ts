import { test, expect, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { unzipSync, strFromU8 } from "fflate";
import { dataKey, type DB } from "../src/features/overview/model";
import { defaultPaper } from "../src/features/overview/paper";
import { openPanel, saveWord } from "./studio";

const paper = {
  ...defaultPaper,
  size: "Oficio",
  landscape: true,
  top: 25,
  left: 30,
  bottom: 23,
  right: 17,
  header: 'Acuerdo "A" & <Norte>',
  footer: "Reservado · 418",
  numbering: "right",
} as const;
async function prepare(page: Page) {
  await page.goto("/studio/doc0");
  await page.locator(".sheet .tiptap").waitFor();
  await page.evaluate(
    ({ key, paper }) => {
      const db = JSON.parse(localStorage.getItem(key)!) as DB;
      const doc = db.items.find((d) => d.id === "doc0")!;
      doc.paper = paper;
      const paragraph = (text: string) => ({
        type: "paragraph",
        content: [{ type: "text", text }],
      });
      doc.json = {
        type: "doc",
        content: [
          paragraph("Primera cláusula"),
          { type: "pageBreak" },
          paragraph("Segunda cláusula"),
          ...Array.from({ length: 30 }, (_, i) =>
            paragraph("Inciso " + (i + 1)),
          ),
        ],
      };
      localStorage.setItem(key, JSON.stringify(db));
    },
    { key: dataKey, paper },
  );
  await page.reload();
  await expect(page.locator(".sheet .tiptap")).toContainText("Inciso 30");
}
test("el PDF respeta el oficio horizontal, los saltos, pies y numeración en cada página", async ({
  page,
}) => {
  await prepare(page);
  await openPanel(page, "Versiones");
  const bytes = await page.pdf({
    preferCSSPageSize: true,
    path:
      process.env.STUDIO_SCREENSHOTS === "1"
        ? ".cache/paper-output.pdf"
        : undefined,
  });
  const pdf = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const task = pdf.getDocument({ data: new Uint8Array(bytes) });
  try {
    const doc = await task.promise;
    expect(doc.numPages).toBeGreaterThanOrEqual(3);
    const mm = 25.4 / 72;
    const clauses: string[] = [];
    for (let i = 1; i <= doc.numPages; i++) {
      const sheet = await doc.getPage(i);
      const [, , w, h] = sheet.view;
      expect(Math.abs(w * mm - 330.2)).toBeLessThan(1);
      expect(Math.abs(h * mm - 215.9)).toBeLessThan(1);
      const { items } = await sheet.getTextContent();
      const lines = items.flatMap((x) =>
        "str" in x && x.str.trim() ? [x] : [],
      );
      const text = lines.map((x) => x.str).join(" ");
      clauses.push(...(text.match(/Inciso \d+/g) ?? []));
      expect(text).toContain(paper.header);
      expect(text).toContain(paper.footer);
      expect(text).not.toMatch(
        /Saltar al contenido|Agente|Guardar instantánea|Insertar|Zoom|Biblioteca|Versiones/,
      );
      expect(
        lines.some(
          (x) =>
            x.str === String(i) &&
            x.transform[4] * mm > 300 &&
            x.transform[5] * mm < 23,
        ),
      ).toBe(true);
      const first = lines.find((x) => /cláusula|Inciso/.test(x.str))!;
      expect(Math.abs(first.transform[4] * mm - 30)).toBeLessThan(1);
      expect(
        Math.abs((h - first.transform[5] - first.height) * mm - 25),
      ).toBeLessThan(4);
      if (i === 1) expect(text).not.toContain("Segunda");
      if (i === 2) expect(text).toContain("Segunda cláusula");
      if (i === doc.numPages) expect(text).toContain("Inciso 30");
    }
    expect(clauses).toEqual(
      Array.from({ length: 30 }, (_, i) => "Inciso " + (i + 1)),
    );
  } finally {
    await task.destroy();
  }
});
test("el DOCX enlaza las partes de página y conserva las medidas físicas en twips", async ({
  page,
}) => {
  await prepare(page);
  const bytes = await readFile(await (await saveWord(page)).path());
  const zip = unzipSync(bytes);
  const part = (name: string) => strFromU8(zip[name]);
  expect(Object.keys(zip)).toContain("word/_rels/document.xml.rels");
  const doc = part("word/document.xml");
  const types = part("[Content_Types].xml");
  const rels = part("word/_rels/document.xml.rels");
  const twips = (mm: number) => Math.round((mm * 1440) / 25.4);
  expect(doc).toContain('w:orient="landscape"');
  expect(doc).toContain('w:w="' + twips(330.2) + '"');
  expect(doc).toContain('w:h="' + twips(215.9) + '"');
  for (const side of ["top", "bottom", "left", "right"] as const)
    expect(doc).toContain("w:" + side + '="' + twips(paper[side]) + '"');
  expect(doc).toContain('<w:br w:type="page"/>');
  for (const name of ["header", "footer"]) {
    const file = name + "1.xml";
    const id = doc.match(
      new RegExp("<w:" + name + 'Reference[^>]*r:id="([^"]+)"'),
    )?.[1];
    expect(id).toBeTruthy();
    expect(rels).toMatch(
      new RegExp('Id="' + id + '"[^>]*Target="' + file + '"'),
    );
    expect(types).toContain('PartName="/word/' + file + '"');
    expect(types).toContain("wordprocessingml." + name + "+xml");
  }
  expect(part("word/header1.xml")).toContain('Acuerdo "A" &amp; &lt;Norte&gt;');
  expect(part("word/footer1.xml")).toContain(paper.footer);
  expect(part("word/footer1.xml")).toContain("PAGE");
  expect(part("word/footer1.xml")).toContain('w:val="right"');
  const valid = await page.evaluate(
    (xml) =>
      xml.every(
        (src) =>
          !new DOMParser()
            .parseFromString(src, "application/xml")
            .querySelector("parsererror"),
      ),
    Object.keys(zip).map(part),
  );
  expect(valid).toBe(true);
});
test("la cabecera se imprime como texto y nunca como reglas de estilo", async ({
  page,
}) => {
  await page.goto("/studio/doc0");
  // Nothing on screen edits a header; a stored one must still print as text.
  await page.locator(".sheet .tiptap").waitFor();
  await page.evaluate(() => {
    const db = JSON.parse(localStorage.getItem("galeeuz-workspace-v1")!);
    db.items.find((i: { id: string }) => i.id === "doc0").paper = {
      size: "A4",
      landscape: false,
      top: 20,
      bottom: 20,
      left: 20,
      right: 20,
      header: '";} } .sheet{display:none!important} /* </style>',
      footer: "",
      numbering: "none",
    };
    localStorage.setItem("galeeuz-workspace-v1", JSON.stringify(db));
  });
  await page.reload();
  await page.emulateMedia({ media: "print" });
  await expect(page.locator(".sheet")).toBeVisible();
});
