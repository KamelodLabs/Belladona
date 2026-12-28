import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { Citation } from "../../contracts";
import { CitationChip } from "./citation";
import { SourcePopover } from "./popover";

const passed = { result: "passed" } as const;
const citation: Citation = {
  id: "c1",
  number: 1,
  source: { type: "document", docId: "d", version: 1, page: 7 },
  quote: "tres meses de renta",
  language: "es",
  location: "located",
  checks: {
    origin: passed,
    verbatim: passed,
    support: passed,
    currency: { result: "passed", asOf: "2027-01-12" },
    at: 0,
  },
  human: { state: "unverified" },
};
const popover = (value: Citation) =>
  renderToStaticMarkup(
    <SourcePopover
      citation={value}
      name="Contrato.pdf"
      text="pagará tres meses de renta"
      version={1}
      total={2}
      reviewer={{ by: "m1", name: () => "Mariana", onReview: () => {} }}
      onOpen={() => {}}
    />,
  );

describe("source popover", () => {
  it("shows the machine checks apart from the person's state", () => {
    const html = popover(citation);
    expect(html).toContain("Comprobaciones automáticas");
    expect(html).toContain("Tu revisión");
    expect(html).toContain("Sin verificar");
    expect(html).toContain("Marcar verificada");
  });

  it("offers no verification for a source that did not pass", () => {
    const failed = { result: "failed" } as const;
    const html = popover({
      ...citation,
      checks: { ...citation.checks, verbatim: failed },
    });
    expect(html).toContain("No coincide");
    expect(html).not.toContain("Marcar verificada");
  });

  it("marks a chip whose citation needs a look", () => {
    const html = renderToStaticMarkup(
      <CitationChip
        citation={{ ...citation, location: "not_located" }}
        source={{ name: "Contrato.pdf", label: 1 }}
        total={1}
        open={() => {}}
      />,
    );
    expect(html).toContain('data-problem="true"');
    expect(html).toContain("Requiere revisión");
  });
});
