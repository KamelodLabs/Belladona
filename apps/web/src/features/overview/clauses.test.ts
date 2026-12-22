import { describe, expect, it } from "vitest";
import { isClauseTitle, withClauseHeadings } from "./clauses";
import { plain, word } from "./files";
import { row } from "./model";
import { unzipSync, strFromU8 } from "fflate";

const p = (text: string, attrs = {}) => ({
  type: "paragraph",
  attrs,
  content: [{ type: "text", text }],
});
const doc = (...content: object[]) => ({ type: "doc", content });

describe("títulos de cláusula", () => {
  it("reconoce cláusulas numeradas y descarta párrafos normales", () => {
    expect(isClauseTitle("PRIMERA. Objeto")).toBe(true);
    expect(isClauseTitle("Cláusula 3: Pago")).toBe(true);
    expect(isClauseTitle("Artículo 12.- Vigencia")).toBe(true);
    expect(isClauseTitle("El proveedor entregará materiales.")).toBe(false);
    expect(isClauseTitle("PRIMERA. " + "x".repeat(130))).toBe(false);
  });
  it("convierte párrafos de cláusula en encabezados de nivel 2", () => {
    const out = withClauseHeadings(
      doc(p("PRIMERA. Objeto", { textAlign: "left" }), p("Texto.")),
    );
    expect(out.content![0]).toMatchObject({
      type: "heading",
      attrs: { level: 2, textAlign: "left" },
    });
    expect(out.content![1].type).toBe("paragraph");
  });
  it("conserva marcas y no toca encabezados ya correctos", () => {
    const marked = {
      type: "paragraph",
      content: [
        { type: "text", text: "SEGUNDA. Vigencia", marks: [{ type: "bold" }] },
      ],
    };
    const out = withClauseHeadings(doc(marked));
    expect(out.content![0].content![0].marks).toEqual([{ type: "bold" }]);
    const again = withClauseHeadings(out);
    expect(again).toBe(out);
  });
  it("baja un título de nivel 1 con forma de cláusula a nivel 2", () => {
    const h1 = {
      type: "heading",
      attrs: { level: 1 },
      content: [{ type: "text", text: "TERCERA. Renovación" }],
    };
    expect(withClauseHeadings(doc(h1)).content![0].attrs!.level).toBe(2);
  });
  it("no modifica el documento original", () => {
    const original = doc(p("CUARTA. Penalización"));
    const copy = JSON.stringify(original);
    withClauseHeadings(original);
    expect(JSON.stringify(original)).toBe(copy);
  });
  it("el texto plano siembra cláusulas como encabezados", () => {
    const out = plain("Contrato\nPRIMERA. Objeto\nTexto");
    expect(out.content!.map((n) => [n.type, n.attrs?.level])).toEqual([
      ["heading", 1],
      ["heading", 2],
      ["paragraph", undefined],
    ]);
  });
  it("Word conserva las cláusulas como Título 2 ", async () => {
    const d = row("doc", "Contrato.docx", {
      text: "Contrato\nPRIMERA. Objeto\nTexto",
    });
    const bytes = new Uint8Array(await word(d).arrayBuffer());
    const files = unzipSync(bytes);
    const body = strFromU8(files["word/document.xml"]);
    expect(body.match(/w:pStyle w:val="Heading2"/g)).toHaveLength(1);
    expect(strFromU8(files["word/styles.xml"])).toContain(
      'w:styleId="Heading2"',
    );
  });
});
