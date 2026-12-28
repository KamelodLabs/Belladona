import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { Checkbox, Radio, Switch } from "./choice";

const html = renderToStaticMarkup;

test("choices are native inputs labelled by their own text", () => {
  const out = html(<Checkbox label="Acepto" />);
  expect(out).toMatch(/<label[^>]*>.*<input[^>]*type="checkbox".*Acepto/);
  expect(html(<Radio label="A" name="x" />)).toContain('type="radio"');
});

test("a switch is a checkbox announced as a switch", () => {
  const out = html(<Switch label="Avisos" />);
  expect(out).toContain('type="checkbox"');
  expect(out).toContain('role="switch"');
});

test("a choice without visible text is still named", () => {
  expect(html(<Checkbox label="Elegir fila" hideLabel />)).toContain(
    'aria-label="Elegir fila"',
  );
});
