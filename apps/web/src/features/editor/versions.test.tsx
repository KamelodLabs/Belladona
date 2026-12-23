import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { Versions, versionRows } from "./versions";
import type { Item } from "../overview/model";

vi.mock("../overview/store", () => ({
  useApp: () => ({ p: { name: "Mariana Solís", role: "Propietario" } }),
}));

const doc = {
  id: "d",
  kind: "doc",
  name: "Addendum 2026",
  at: new Date("2027-01-12T10:05:00").getTime(),
  origin: "Recibida de Inmobiliaria Reforma 222 · subida por Mariana Solís",
  summary: "Redline sin firmar.",
  versions: [
    {
      name: "v1",
      text: "",
      label: "Borrador inicial",
      at: new Date("2026-12-18T16:15:00").getTime(),
    },
    {
      name: "v2",
      text: "",
      author: "Mariana Solís",
      origin: "Enviada al cliente",
      summary: "A Rodrigo Mendoza.",
      at: new Date("2027-01-08T17:05:00").getTime(),
    },
  ],
} as unknown as Item;

test("lists the current text first, each version with its origin", () => {
  expect(versionRows(doc)).toEqual([
    {
      index: 2,
      title: "Actual",
      meta: "Recibida de Inmobiliaria Reforma 222 · 12 ene 2027",
      summary: "Redline sin firmar.",
    },
    {
      index: 1,
      title: "Enviada al cliente",
      meta: "Mariana Solís · 8 ene 2027, 17:05",
      summary: "A Rodrigo Mendoza.",
    },
    {
      index: 0,
      title: "Borrador inicial",
      meta: "Autor no registrado · 18 dic 2026, 16:15",
      summary: "",
    },
  ]);
});

test("a stored value that is not text never reaches the screen", () => {
  const bad = {
    ...doc,
    versions: [{ name: "v1", text: "", origin: { a: 1 }, at: 1e99 }],
  } as unknown as Item;
  expect(versionRows(bad)[1]).toMatchObject({ title: "Sin nombre" });
});

test("shows the list closed until a version is chosen", () => {
  const out = renderToStaticMarkup(
    <Versions
      doc={doc}
      ed={{ isEditable: true } as never}
      tracking={false}
      stopTracking={() => {}}
      save={vi.fn()}
    />,
  );
  expect(out).toContain("v3");
  expect(out).not.toContain("Restaurar");
});
