import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import type { Document, StoredCitation } from "../../contracts";
import { canon } from "../matters/fixtures";
import { library } from "./fixtures";
import { located } from "./model";
import { ReaderPage, type ReaderProps } from "./reader-page";

const items = library(canon());
const doc = (id: string) =>
  items.find((d): d is Document => d.id === id && d.kind === "doc")!;
const cites = (chat: string) => {
  const item = items.find((d) => d.id === chat);
  return (item?.kind === "chat" && item.messages?.[0]?.citations) || [];
};
const lease = cites("w-1");
const [, penalty, deposit] = lease as StoredCitation[];
const nothing = () => {};

describe("localizar la cita", () => {
  const contract = doc("contrato");
  test("solo en la versión y la página citadas", () => {
    expect(located(contract, penalty!)).toBe(true);
    expect(located(contract, deposit!)).toBe(false);
    const source = penalty!.source as Extract<
      StoredCitation["source"],
      { type: "document" }
    >;
    for (const changed of [
      { ...source, version: 2 },
      { ...source, page: 9 },
      { ...source, page: undefined },
      { ...source, docId: "carta" },
    ])
      expect(located(contract, { ...penalty!, source: changed })).toBe(false);
  });
  test("sin texto, borrado o en la papelera nunca se halla", () => {
    expect(located({ ...contract, sheets: [] }, penalty!)).toBe(false);
    expect(located({ ...contract, trash: true }, penalty!)).toBe(false);
    expect(located(contract, { ...penalty!, quote: "" })).toBe(false);
  });
});

describe("lector", () => {
  const props: ReaderProps = {
    doc: doc("contrato"),
    citations: lease,
    index: 1,
    reviewer: { by: "self", name: () => "Mariana Solís", onReview: nothing },
    on: {
      back: nothing,
      go: nothing,
      copy: nothing,
      report: nothing,
      searchAll: nothing,
    },
  };
  const html = (p: Partial<ReaderProps> = {}) =>
    renderToStaticMarkup(<ReaderPage {...props} {...p} />);

  test("marca el pasaje en la hoja clara y ofrece verificar", () => {
    const out = html();
    expect(out).toContain("Cita 2 de 5");
    expect(out).toContain('<mark tabindex="-1">el ARRENDATARIO');
    expect(out).toContain('data-theme="light"');
    expect(out).toContain("Marcar verificada");
    expect(out).toContain("Página 7 de 18");
  });

  test("si no está, lo dice y no marca nada ni ofrece verificar", () => {
    const out = html({ index: 2 });
    expect(out).toContain("No localizamos el texto exacto");
    expect(out).not.toContain("<mark");
    expect(out).toMatch(/disabled=""[^<]*>(<svg.*?<\/svg>)?Marcar verificada/);
  });

  test("una traducción se rotula y la cita es el original", () => {
    const out = html({
      doc: doc("spa"),
      citations: cites("w-spa"),
      index: 0,
    });
    expect(out).toContain("Traducción automática");
    expect(out).toContain("Coincide con el texto original");
    expect(out).toContain("Clauses");
  });

  test("un documento borrado conserva la referencia sin el texto", () => {
    const out = html({
      doc: { ...doc("contrato"), sheets: undefined, purged: true, trash: true },
    });
    expect(out).toContain("ya no está disponible");
    expect(out).not.toContain("Marcar verificada");
  });
});

test("un pasaje enlazado desde la Agenda se marca en su página", () => {
  const passage = "Cédula de notificación";
  const view = renderToStaticMarkup(
    <ReaderPage
      doc={{
        ...doc("contrato"),
        sheets: [{ page: 3, blocks: [{ text: "La " + passage + " consta." }] }],
      }}
      citations={[]}
      page={3}
      passage={passage}
      on={{
        back: nothing,
        go: nothing,
        copy: nothing,
        report: nothing,
        searchAll: nothing,
      }}
    />,
  );
  expect(view).toContain(`<mark tabindex="-1">${passage}</mark>`);
});
