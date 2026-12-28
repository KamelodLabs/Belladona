import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import type { Document } from "../../contracts";
import { canon } from "../matters/fixtures";
import { library } from "./fixtures";
import { PhoneList, PhoneReading } from "./phone";
import { Preview } from "./preview";
import { parseUploads, UploadTray } from "./upload";

const items = library(canon());
const doc = (id: string) =>
  items.find((d): d is Document => d.id === id && d.kind === "doc")!;
const nothing = () => {};

describe("vista previa", () => {
  const out = () =>
    renderToStaticMarkup(
      <Preview
        doc={doc("contrato")}
        readOnly={false}
        onClose={nothing}
        onOpen={nothing}
        onCompare={nothing}
        onAsk={nothing}
        onConfirm={nothing}
      />,
    );
  test("muestra la página y los datos por confirmar", () => {
    expect(out()).toContain("Página 7 de 18");
    expect(out()).toContain("3 por confirmar");
    // One version: there is nothing to compare with.
    expect(out()).toMatch(/disabled=""[^>]*>Comparar versiones/);
  });
  test("un invitado no tiene la entrada de comparar", () => {
    const guest = renderToStaticMarkup(
      <Preview
        doc={doc("contrato")}
        readOnly
        onClose={nothing}
        onOpen={nothing}
        onConfirm={nothing}
      />,
    );
    expect(guest).not.toContain("Comparar versiones");
  });
  test("la hoja es clara también en oscuro", () => {
    expect(out()).toContain('data-theme="light"');
  });
});

describe("subidas", () => {
  test("lo guardado se valida: sobra una clave y no se muestra nada", () => {
    const ok = [
      { id: "1", name: "a.pdf", state: "uploading", progress: 64 },
    ] as const;
    expect(parseUploads(JSON.stringify(ok))).toEqual(ok);
    for (const bad of [
      "{",
      '{"a":1}',
      '[{"id":"1","name":"a","state":"ready","html":"x"}]',
      '[{"id":"1","name":"a","state":"nope"}]',
      '[{"id":"1","name":"a","state":"ready","progress":"9"}]',
    ])
      expect(parseUploads(bad)).toEqual([]);
  });

  test("un duplicado pide decidir y nunca sobrescribe solo", () => {
    const out = renderToStaticMarkup(
      <UploadTray
        title="Subiendo"
        items={[
          {
            id: "1",
            name: "Póliza de fianza.pdf",
            state: "duplicate",
            detail: "Ya existe «Póliza de fianza.pdf» (v1)",
          },
        ]}
        on={{ version: nothing, keep: nothing, retry: nothing, drop: nothing }}
      />,
    );
    expect(out).toContain("Guardar como versión");
    expect(out).toContain("Conservar ambos");
    expect(out).not.toContain("límite semanal");
  });
});

describe("bandeja de subidas", () => {
  const tray = (states: ("ready" | "uploading")[]) =>
    renderToStaticMarkup(
      <UploadTray
        title="Subiendo"
        items={states.map((state, i) => ({
          id: String(i),
          name: "a.pdf",
          state,
        }))}
        on={{ version: nothing, keep: nothing, retry: nothing, drop: nothing }}
      />,
    );
  test("se cierra solo cuando no queda nada pendiente", () => {
    expect(tray(["ready", "ready"])).toContain("Cerrar subidas");
    expect(tray(["ready", "uploading"])).not.toContain("Cerrar subidas");
  });
});

describe("teléfono", () => {
  test("la lista agrupa por el expediente abierto", () => {
    const out = renderToStaticMarkup(
      <PhoneList
        docs={[doc("acta"), doc("demanda")]}
        matters={items.filter((d) => d.kind === "case")}
        first="plaza"
        query=""
        onQuery={nothing}
        onOpen={nothing}
      />,
    );
    expect(out).toContain("Arrendamiento Plaza Reforma");
    expect(out).toContain("Otros expedientes");
    expect(out).toContain("Escaneo sin texto");
  });
  test("leer es solo lectura y los cambios son ins y del", () => {
    const out = renderToStaticMarkup(
      <PhoneReading doc={doc("addendum")} internal />,
    );
    expect(out).toContain("Para editar, abre Galeeuz en una computadora");
    expect(out).toContain("<del>$185,000.00</del>");
    expect(out).toContain("<ins>$196,100.00</ins>");
    expect(out).toContain("11 cambios pendientes");
  });
});
