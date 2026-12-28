import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { chipValue, FilterChip, SegmentedControl, Tabs } from "./navigation";

const html = renderToStaticMarkup;

test("a segmented control is a radio group of native radios", () => {
  const out = html(
    <SegmentedControl
      label="Vista"
      value="b"
      onChange={() => {}}
      options={[
        ["a", "Lista"],
        ["b", "Semana"],
      ]}
    />,
  );
  expect(out).toContain('role="radiogroup"');
  expect(out.match(/type="radio"/g)).toHaveLength(2);
  expect(out).toMatch(/checked=""[^>]*value="b"|value="b"[^>]*checked=""/);
});

test("an active filter shows its value, or how many", () => {
  expect(chipValue([])).toBe("");
  expect(chipValue(["Contrato"])).toBe("Contrato");
  expect(chipValue(["Contrato", "Demanda"])).toBe("2");
});

test("the filter trigger says it opens a menu of checkable items", () => {
  const out = html(
    <FilterChip
      label="Tipo"
      options={["Contrato"]}
      selected={["Contrato"]}
      set={() => {}}
    />,
  );
  expect(out).toContain('aria-haspopup="menu"');
  expect(out).toContain('aria-expanded="false"');
  expect(out).toContain('role="menuitemcheckbox"');
  expect(out).toContain('aria-checked="true"');
});

test("tabs keep their strip class and add no sliding indicator", () => {
  const out = html(
    <Tabs label="Secciones">
      <a href="#a">A</a>
    </Tabs>,
  );
  expect(out).toContain("ui-tabs");
  expect(out).not.toContain("data-indicator");
});

test("a chip without a choice can still say what it shows", () => {
  const out = html(
    <FilterChip
      label="Área"
      empty="Todas"
      options={[]}
      selected={[]}
      set={() => {}}
    />,
  );
  expect(out).toContain("<span>Área:</span><b>Todas</b>");
  expect(out).not.toContain("data-active");
});
