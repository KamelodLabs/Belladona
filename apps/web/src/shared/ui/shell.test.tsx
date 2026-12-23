import { Briefcase } from "lucide-react";
import { renderToStaticMarkup as html } from "react-dom/server";
import { expect, test } from "vitest";
import { Breadcrumb, MobileHeader, NavItem, Stepper, TabBar } from "./shell";

const stages = ["Apertura", "Revisión", "Firma"];

test("the stepper marks done, current and future stages", () => {
  const out = html(<Stepper stages={stages} current="Revisión" />);
  expect(out).toContain('<ol aria-label="Etapa"');
  expect(out.match(/data-stage="\w+"/g)).toEqual([
    'data-stage="done"',
    'data-stage="current"',
    'data-stage="future"',
  ]);
  expect(out.match(/aria-current="step"/g)).toHaveLength(1);
  // A reader sees plain text.
  expect(out).not.toContain("<button");
});

test("someone who may change the stage gets buttons for the others", () => {
  const out = html(
    <Stepper stages={stages} current="Revisión" onSelect={() => {}} />,
  );
  expect(out.match(/<button/g)).toHaveLength(2);
});

test("the last crumb is the current page and not a link", () => {
  const out = html(
    <Breadcrumb items={[["Expedientes", "/cases"], ["Arrendamiento"]]} />,
  );
  expect(out).toContain('<nav aria-label="Ruta"');
  expect(out).toContain('href="/cases"');
  expect(out).toMatch(/<b aria-current="page">Arrendamiento<\/b>/);
});

test("navigation marks the current destination", () => {
  const items = [
    { href: "/a", label: "Agente", icon: Briefcase },
    { href: "/b", label: "Agenda", icon: Briefcase },
  ];
  const bar = html(<TabBar items={items} current="/b" />);
  expect(bar.match(/aria-current="page"/g)).toHaveLength(1);
  const item = html(
    <NavItem href="/a" icon={Briefcase} count={3} current>
      Expedientes
    </NavItem>,
  );
  expect(item).toContain('aria-current="page"');
  expect(item).toContain(">3</");
});

test("a header without an inbox draws no bell", () => {
  expect(html(<MobileHeader title="Documentos" />)).not.toContain("Bandeja");
});
