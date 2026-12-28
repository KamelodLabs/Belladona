import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { SearchField, SelectField, TextField } from "./field";

const html = renderToStaticMarkup;
const id = (out: string, attribute: string) =>
  out.match(new RegExp(attribute + '="([^"]+)"'))?.[1];

test("the label is tied to its control and an error describes it", () => {
  const out = html(<TextField label="Correo" error="Falta el dominio." />);
  expect(id(out, "for")).toBe(id(out, "id"));
  expect(out).toContain('aria-invalid="true"');
  expect(out).toContain(`id="${id(out, "aria-describedby")}"`);
  expect(out).toContain("Falta el dominio.");
});

test("a field without help or error is not described or invalid", () => {
  const out = html(<TextField label="Nombre" />);
  expect(out).not.toContain("aria-describedby");
  expect(out).not.toContain("aria-invalid");
});

test("select keeps the native control and offers its options", () => {
  const out = html(
    <SelectField label="Materia" options={["Mercantil", ["f", "Familiar"]]} />,
  );
  expect(out).toContain("<select");
  expect(out).toContain('<option value="f">Familiar</option>');
});

test("search is a labelled search box with a clear button only when filled", () => {
  const empty = html(<SearchField label="Buscar" value="" set={() => {}} />);
  expect(empty).toContain('type="search"');
  expect(empty).toContain('aria-label="Buscar"');
  expect(empty).not.toContain("Borrar búsqueda");
  expect(
    html(<SearchField label="Buscar" value="a" set={() => {}} />),
  ).toContain("Borrar búsqueda");
});
