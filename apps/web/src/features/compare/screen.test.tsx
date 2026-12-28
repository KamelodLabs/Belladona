import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CompareView, redline, versionsOf } from "./screen";
import type { Document } from "../../contracts";

const doc = (fields: Partial<Document> = {}): Document => ({
  id: "d",
  kind: "doc",
  name: "Addendum 2026",
  at: Date.parse("2027-01-12T10:30:00"),
  text: "TERCERA. Renta.\nPagará $196,100.00 al mes.",
  origin: "Recibida de Inmobiliaria Reforma 222 · subida por Mariana Solís",
  versions: [
    {
      name: "v1",
      text: "TERCERA. Renta.\nPagará $185,000.00 al mes.",
      origin: "Enviada al cliente",
      at: Date.parse("2027-01-08T17:05:00"),
    },
  ],
  ...fields,
});
const view = (d: Document, index = 0, canExport = true) =>
  renderToStaticMarkup(
    <CompareView left={d} right={d} index={index} canExport={canExport} />,
  );

describe("comparison screen", () => {
  it("names both versions with their origin and date", () => {
    expect(versionsOf(doc()).map((v) => [v.number, v.short, v.long])).toEqual([
      ["v1", "Enviada al cliente", "Enviada al cliente"],
      ["v2", "Contraparte", "Recibida de la contraparte"],
    ]);
    const html = view(doc());
    expect(html).toContain("Enviada al cliente · 8 ene");
    expect(html).toContain("Contraparte · 12 ene");
    expect(html).toContain("<del");
    expect(html).toContain("<ins");
    expect(html).toContain("1 cambio · 1 sustantivo");
    expect(html).toContain("0 de 1 revisados");
    expect(html).toContain("Antes: $185,000.00");
  });
  it("asks for a version when there is nothing to compare with", () => {
    expect(view(doc({ versions: [] }), -1)).toContain("Elige con qué comparar");
  });
  it("says when a scan has no readable text", () => {
    expect(view(doc({ text: "" }))).toContain("No se puede leer este escaneo");
  });
  it("says when both texts are the same", () => {
    const d = doc();
    expect(view(doc({ text: d.versions![0].text }))).toContain(
      "Sin diferencias",
    );
  });
  it("does not offer the redline to a person who may not edit", () => {
    expect(view(doc(), 0, false)).toMatch(
      /disabled=""[^>]*>.*Exportar redline/,
    );
  });
  it("writes the redline as tracked changes of the document model", () => {
    const d = doc();
    const marks = JSON.stringify(
      redline(versionsOf(d)[0], versionsOf(d)[1], "Ana Torres", 5),
    );
    expect(marks).toContain(
      '{"type":"deletion","attrs":{"author":"Ana Torres","at":5}}',
    );
    expect(marks).toContain('"type":"insertion"');
  });
});
