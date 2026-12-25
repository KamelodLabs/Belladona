import { describe, expect, it } from "vitest";
import { compare, missingText, pages, paragraphs } from "./model";

const v3 = [
  "TERCERA. Renta.",
  "Pagará una renta de $185,000.00 más impuestos.",
  "CUARTA. Depósito.",
  "Entregará un mes de renta.",
  "SEXTA. Pena.",
  "Pagará sin necesidad de declaración judicial una pena de tres meses. Las notificaciones se harán en el domicilio señalado.",
  "SÉPTIMA. Jurisdicción.",
  "Renuncian a otro fuero.",
].join("\n");
const v4 = v3
  .replace("$185,000.00", "$196,100.00")
  .replace("un mes", "dos meses")
  .replace("sin necesidad de declaración judicial ", "")
  .replace("tres meses", "dos meses")
  .replace(" Las notificaciones se harán en el domicilio señalado.", "")
  .replace(
    "otro fuero.",
    "otro fuero. Las notificaciones se harán en el domicilio señalado.",
  );

describe("compare", () => {
  const result = compare({ text: v3 }, { text: v4 })!;
  it("names each change with its type, clause and both texts", () => {
    expect(
      result.changes.map((c) => [c.type, c.clause, c.before, c.after]),
    ).toEqual([
      ["replaced", "Cl. 3", "$185,000.00", "$196,100.00"],
      ["replaced", "Cl. 4", "un mes", "dos meses"],
      ["deleted", "Cl. 6", "sin necesidad de declaración judicial", ""],
      ["replaced", "Cl. 6", "tres", "dos"],
      [
        "moved",
        "Cl. 6 → 7",
        "Las notificaciones se harán en el domicilio señalado.",
        "Las notificaciones se harán en el domicilio señalado.",
      ],
    ]);
  });
  it("keeps each text whole on its own side", () => {
    const text = (side: "old" | "new") =>
      paragraphs(result, side)
        .map((p) => p.parts.map((s) => s.text).join(""))
        .join("\n");
    expect(text("old")).toBe(v3);
    expect(text("new")).toBe(v4);
  });
  it("marks headings", () => {
    expect(paragraphs(result, "new").map((p) => p.heading)).toEqual(
      v4.split("\n").map((_, i) => i % 2 === 0),
    );
  });
  it("reports a change of format apart and only with the same text", () => {
    const node = (marks?: { type: string }[]) => ({
      type: "doc",
      content: [
        { type: "paragraph", content: [{ type: "text", text: "Hola", marks }] },
      ],
    });
    const [change] = compare(
      { text: "Hola", json: node() },
      { text: "Hola", json: node([{ type: "bold" }]) },
    )!.changes;
    expect(change).toMatchObject({ type: "format", after: "Negritas" });
  });
  it("has no changes between equal texts", () => {
    expect(compare({ text: v3 }, { text: v3 })!.changes).toEqual([]);
  });
  it("fails closed on a text past the local limit", () => {
    const words = (w: string) => Array(20000).fill(w).join(" ");
    expect(compare({ text: words("a") }, { text: words("b") })).toBeUndefined();
  });
  it("starts a page at a heading once the page is full", () => {
    const list = paragraphs(compare({ text: v3 }, { text: v3 })!, "new");
    expect(pages(list, 40).map((p) => p[0].parts[0].text)).toEqual([
      "TERCERA. Renta.",
      "CUARTA. Depósito.",
      "SEXTA. Pena.",
      "SÉPTIMA. Jurisdicción.",
    ]);
  });
  it("starts a page where the document breaks it", () => {
    const doc = { text: "Uno\n\f\nDos" };
    expect(
      pages(paragraphs(compare(doc, doc)!, "new")).map((p) => p.length),
    ).toEqual([1, 1]);
  });
});

describe("why a side cannot be compared", () => {
  const scan = { name: "Acta.pdf", text: "" };
  const doc = { name: "Contrato.docx", text: "Renta." };
  it("names a scan only when the document itself has no text", () => {
    expect(missingText(scan, { number: "v1", text: " " })?.scan).toBe(scan);
    expect(missingText(doc, { number: "v2", text: "Renta." })).toBeUndefined();
  });
  it("says a saved version kept no text instead of calling it a scan", () => {
    const why = missingText(doc, { number: "v1", text: "" })!;
    expect(why.scan).toBeUndefined();
    expect(why.body).toContain("v1 de «Contrato.docx»");
  });
});
