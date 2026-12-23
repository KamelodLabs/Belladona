import { renderToStaticMarkup as html } from "react-dom/server";
import { expect, test } from "vitest";
import type { Client, Matter, Task } from "../../contracts";
import { canon } from "./fixtures";
import { ArchiveList, ClientList, MatterList } from "./list";
import { active } from "./model";

const all = canon();
const live = active(all);
const of = <T,>(kind: string, from = live) =>
  from.filter((d) => d.kind === kind) as T[];
const nothing = () => {};
const list = (matters: Matter[], archived = 3, q = "") =>
  html(
    <MatterList
      matters={matters}
      tasks={of<Task>("task")}
      clients={of<Client>("client")}
      today="2027-01-12"
      filters={{ q, area: [], place: [], stage: [], owner: [] }}
      onFilters={nothing}
      archived={archived}
      readOnly={false}
      onView={nothing}
      onOpen={nothing}
      onCreate={nothing}
      onStage={nothing}
      onArchived={nothing}
    />,
  );

test("the list sorts by next deadline and keeps each currency", () => {
  const out = list(of<Matter>("case"));
  const names = [...out.matchAll(/data-row="true" href="[^"]+">([^<]+)/g)];
  expect(names.map((n) => n[1]).slice(0, 4)).toEqual([
    "Altavista vs. Comercial Nébula",
    "Amparo indirecto 412/2026",
    "Arrendamiento Plaza Reforma",
    "Laboral Ortega Ruiz",
  ]);
  expect(out).toContain("COP 86,400,000");
  expect(out).toContain("Vencido ayer");
  expect(out).toContain("Sin regla para este foro");
  expect(out).toContain("14 expedientes activos");
  expect(out).toContain("Ver archivados (3)");
  expect(out).not.toContain("Cobro Aceros del Bajío");
});

test("a new firm and a search without results are not the same", () => {
  expect(list([], 0)).toContain("Aún no hay expedientes");
  expect(list(of<Matter>("case"), 3, "zzz")).toContain(
    "Sin expedientes con estos filtros",
  );
});

test("a client opens to its active matters", () => {
  const out = html(
    <ClientList
      matters={of<Matter>("case")}
      tasks={of<Task>("task")}
      clients={of<Client>("client")}
      today="2027-01-12"
      query=""
      onQuery={nothing}
      expanded="altavista"
      readOnly={false}
      onView={nothing}
      onCreate={nothing}
      onEdit={nothing}
    />,
  );
  expect(out).toContain("7 clientes · 14 expedientes activos");
  expect(out).toContain("11 ene 2027 · vencido");
  expect(out).toContain("15 ene 2027 · en 3 días");
});

test("the archive says who archived each matter and when", () => {
  const out = html(
    <ArchiveList
      matters={of<Matter>("case", all).filter((m) => m.archived)}
      clients={of<Client>("client")}
      readOnly={false}
      onRestore={nothing}
    />,
  );
  expect(out).toContain("Cobro Aceros del Bajío · 512/2025");
  expect(out).toContain("3 sep 2026");
});

test("searching finds a matter by the data of its client", () => {
  const out = list(of<Matter>("case"), 3, "rmendoza@grupoaltavista.mx");
  expect(out).toContain("Arrendamiento Plaza Reforma");
  expect(out).not.toContain("Laboral Ortega Ruiz");
});
