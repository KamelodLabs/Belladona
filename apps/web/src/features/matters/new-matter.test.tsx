import { renderToStaticMarkup as html } from "react-dom/server";
import { expect, test } from "vitest";
import type { Client, ConflictCheck, Matter } from "../../contracts";
import { canon } from "./fixtures";
import { ConflictResult, NewMatterForm } from "./new-matter";

const all = canon();
const matters = all.filter((d) => d.kind === "case") as Matter[];
const clients = all.filter((d) => d.kind === "client") as Client[];
const nothing = () => {};
const box = (check: ConflictCheck) =>
  html(
    <ConflictResult
      check={check}
      onNames={nothing}
      onReview={nothing}
      onWaive={nothing}
    />,
  );

test("each result of the conflict check says what it means", () => {
  const searched = ["A", "B", "C"];
  expect(box({ result: "clear", searched, matches: [] })).toContain(
    "Sin conflicto · 3 nombres revisados",
  );
  const possible = box({
    result: "possible",
    searched,
    matches: [{ name: "Comercial Nébula", role: "contraparte", matter: "X" }],
  });
  expect(possible).toContain("Posible conflicto");
  expect(possible).toContain("Dispensar con motivo");
  expect(box({ result: "not_run", searched, matches: [] })).toContain(
    "No realizada",
  );
  expect(
    box({
      result: "waived",
      searched,
      matches: [],
      waiver: { reason: "No es adverso", by: "Mariana Solís", at: 0 },
    }),
  ).toContain("Motivo: No es adverso. Dispensó Mariana Solís");
});

test("an empty form cannot create a matter", () => {
  const out = html(
    <NewMatterForm
      matters={matters}
      clients={clients}
      members={["Mariana Solís"]}
      me="Mariana Solís"
      number="2026-0181"
      onCancel={nothing}
      onSubmit={nothing}
    />,
  );
  expect(out).toContain("Nombre del expediente");
  expect(out).toContain("Arrastra documentos para empezar");
  expect(out).toMatch(/<button[^>]*disabled=""[^>]*>Crear expediente/);
});

test("a name without more than its legal form asks to be completed", () => {
  const out = box({
    result: "possible",
    searched: ["S.A."],
    matches: [{ name: "S.A.", role: "nombre incompleto" }],
  });
  expect(out).toContain("escribe el nombre completo");
  expect(out).not.toContain("Dispensar con motivo");
});

test("a check that could not run names the missing party and offers to fill it", () => {
  const out = html(
    <ConflictResult
      check={{ result: "not_run", searched: [], matches: [] }}
      missing={["contraparte"]}
      onNames={nothing}
      onReview={nothing}
      onWaive={nothing}
    />,
  );
  expect(out).toContain("Falta el nombre de la contraparte.");
  expect(out).toContain("Completar partes");
});

test("a match says which file it is and who is responsible", () => {
  const out = html(
    <ConflictResult
      check={{
        result: "possible",
        searched: [],
        matches: [{ name: "Nébula", role: "contraparte", matter: "X" }],
      }}
      about={() => " (1184/2026), responsable Diego Ibarra"}
      onNames={nothing}
      onReview={nothing}
      onWaive={nothing}
    />,
  );
  expect(out).toContain(
    "la contraparte de X (1184/2026), responsable Diego Ibarra.",
  );
});

test("an area the firm added is offered even without a case type", () => {
  const out = html(
    <NewMatterForm
      matters={matters}
      clients={clients}
      members={["Mariana Solís"]}
      me="Mariana Solís"
      number="2026-0181"
      firmAreas={["Mercantil", "Fiscal"]}
      onCancel={nothing}
      onSubmit={nothing}
    />,
  );
  expect(out).toContain('<option value="Fiscal">Fiscal</option>');
  expect(out.match(/>Mercantil</g)).toHaveLength(1);
});
