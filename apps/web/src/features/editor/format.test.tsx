import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { FormatDialog } from "./format";

const out = (writable: boolean) =>
  renderToStaticMarkup(
    <FormatDialog
      size="Carta"
      writable={writable}
      apply={() => {}}
      close={() => {}}
    />,
  );

test("offers the three page sizes with the current one chosen", () => {
  const html = out(true);
  expect(html).toContain("Formato del documento");
  for (const size of ["Carta", "A4", "Oficio"]) expect(html).toContain(size);
  expect(html).toMatch(/checked="" value="Carta"/);
});

test("a document that cannot be written cannot be resized", () => {
  expect(out(false)).toMatch(/<fieldset[^>]*disabled/);
});
