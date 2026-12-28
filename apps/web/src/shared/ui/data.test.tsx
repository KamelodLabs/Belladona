import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { EmptyState, FieldRows, ProgressBar, SkeletonRows } from "./data";

const html = renderToStaticMarkup;

test("progress has a value and a text equivalent", () => {
  const out = html(<ProgressBar value={62} label="Subiendo" />);
  expect(out).toContain('role="progressbar"');
  expect(out).toContain('aria-valuenow="62"');
  expect(out).toContain('aria-label="Subiendo"');
});

test("field rows are a description list", () => {
  expect(html(<FieldRows rows={[["Cliente", "Altavista"]]} />)).toBe(
    '<dl class="ui-fields"><dt>Cliente</dt><dd>Altavista</dd></dl>',
  );
});

test("skeleton rows are decoration", () => {
  expect(html(<SkeletonRows rows={2} />).match(/aria-hidden/g)).toHaveLength(2);
});

test("an empty state has one title, one sentence and one action", () => {
  const out = html(
    <EmptyState title="Nada pendiente" action={<button>Añadir</button>}>
      Aquí aparece lo que necesita tu acción.
    </EmptyState>,
  );
  expect(out).toContain("Nada pendiente");
  expect(out).toContain("<p>Aquí aparece");
  expect(out).toContain("<button>Añadir</button>");
});
