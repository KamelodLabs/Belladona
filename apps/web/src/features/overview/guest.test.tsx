import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { allowedKey } from "./keys";
import { row, type DB } from "./model";
import { Palette } from "./palette";
import { ReaderScreen } from "./reader-page";

const db: DB = {
  prefs: { guest: "m1" } as unknown as DB["prefs"],
  items: [
    row("case", "Expediente reservado", { id: "m2" }),
    row("doc", "Compartido.pdf", { id: "d1", matter: "m1" }),
    row("doc", "Ajeno.pdf", { id: "d2", matter: "m2" }),
  ],
};
let shown = { id: "d1", cite: "" };
vi.mock("./store", () => ({
  useApp: () => ({
    db,
    p: db.prefs,
    id: shown.id,
    query: new URLSearchParams(shown.cite ? "cite=" + shown.cite : ""),
    list: (kind: string) => db.items.filter((d) => d.kind === kind),
  }),
  go: vi.fn(),
  open: vi.fn(),
  askText: vi.fn(),
  copy: vi.fn(),
  save: vi.fn(),
  toast: vi.fn(),
}));

test("the guest palette lists shared documents and offers no action", () => {
  const out = renderToStaticMarkup(<Palette close={() => {}} />);
  expect(out).toContain("Compartido.pdf");
  expect(out).not.toMatch(/Ajeno|reservado|agente|conversación|Subir|plazo/);
});

test("a guest has the search key and no other global key", () => {
  const guest = { guest: "m1", role: "Propietario" };
  expect(allowedKey("palette", guest)).toBe(true);
  for (const action of ["conversation", "upload", "deadline"] as const)
    expect(allowedKey(action, guest)).toBe(false);
  expect(allowedKey("upload", { role: "Lector" })).toBe(false);
  expect(allowedKey("conversation", { role: "Lector" })).toBe(true);
});

test("a guest reads no firm conversation and no deleted document", () => {
  db.items.push(
    row("doc", "Borrado.pdf", { id: "d3", matter: "m1", trash: true }),
    row("chat", "Interna", {
      id: "c1",
      messages: [
        {
          q: "",
          a: "",
          citations: [
            {
              id: "x",
              source: { type: "document", docId: "d1", page: 1 },
              quote: "frase de la conversación interna",
            },
          ],
        },
      ],
    } as never),
  );
  shown = { id: "d1", cite: "x" };
  expect(renderToStaticMarkup(<ReaderScreen />)).not.toContain(
    "conversación interna",
  );
  shown = { id: "d3", cite: "" };
  expect(renderToStaticMarkup(<ReaderScreen />)).toContain("No encontramos");
});
