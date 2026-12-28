import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import type { Document, Matter } from "../../contracts";
import { canon, NOW } from "../matters/fixtures";
import { library } from "./fixtures";
import { Library, type LibraryProps } from "./library";
import { trashRows } from "./model";
import { PurgeDialog, TrashTable } from "./trash";

const items = library(canon());
const docs = items.filter((d): d is Document => d.kind === "doc" && !d.trash);
const matters = items.filter((d): d is Matter => d.kind === "case");
const now = new Date(NOW).getTime();
const nothing = () => {};

const base: LibraryProps = {
  docs,
  matters,
  folders: matters.filter((m) => m.id === "plaza"),
  now,
  status: "ready",
  readOnly: false,
  query: "",
  filters: { types: [], matters: [], people: [], modified: "" },
  selected: [],
  expanded: ["addendum"],
  on: {
    query: nothing,
    filters: nothing,
    select: nothing,
    expand: nothing,
    preview: nothing,
    open: nothing,
    read: nothing,
    upload: nothing,
    retry: nothing,
    move: nothing,
    tag: nothing,
    review: nothing,
    ask: nothing,
    remove: nothing,
  },
};
const html = (props: Partial<LibraryProps> = {}) =>
  renderToStaticMarkup(<Library {...base} {...props} />);

describe("Documentos", () => {
  test("lista con árbol, versiones y cuenta", () => {
    const out = html();
    expect(out).toContain("16 documentos");
    expect(out).toContain("Papelera");
    expect(out).toContain("Enviada al cliente");
    expect(out).toContain("Plaza Reforma");
  });

  test("los pasajes se pintan como texto, nunca como HTML", () => {
    const evil: Document = {
      id: "evil",
      kind: "doc",
      name: "<img src=x>.txt",
      at: now,
      text: "hola <script>alert(1)</script>",
    };
    const out = html({ docs: [evil], query: "hola" });
    expect(out).not.toContain("<script>");
    expect(out).not.toContain("<img src=x>");
    expect(out).toContain("&lt;script&gt;");
  });

  test("vacío, cargando y error son tres cosas distintas", () => {
    expect(html({ docs: [] })).toContain("Elegir archivos del equipo");
    expect(html({ status: "loading" })).toContain('aria-busy="true"');
    const failed = html({ status: "error" });
    expect(failed).toContain("No pudimos cargar tus documentos");
    expect(failed).toContain("Reintentar");
  });

  test("un invitado no sube, no selecciona ni ve la papelera", () => {
    const out = html({
      readOnly: true,
      guest: { matter: "Altavista c. Nordhaven Ltd.", owner: "Diego Ibarra" },
    });
    expect(out).toContain("No puedes subir, editar ni descargar.");
    expect(out).not.toContain("Subir");
    expect(out).not.toContain('type="checkbox"');
    expect(out).not.toContain("Papelera");
  });
});

describe("Papelera", () => {
  test("solo un administrador ve Eliminar", () => {
    const table = (admin: boolean) =>
      renderToStaticMarkup(
        <TrashTable
          rows={trashRows(items, now, admin)}
          readOnly={false}
          onRestore={nothing}
          onPurge={nothing}
        />,
      );
    expect(table(true)).toContain("Eliminar</button>");
    expect(table(false)).not.toContain("Eliminar</button>");
    expect(table(false)).toContain("Restaurar");
  });

  test("borrar para siempre pide escribir ELIMINAR", () => {
    const [row] = trashRows(items, now, true);
    const out = renderToStaticMarkup(
      <PurgeDialog row={row!} onCancel={nothing} onConfirm={nothing} />,
    );
    expect(out).toContain("Escribe ELIMINAR para confirmar");
    expect(out).toMatch(/disabled=""[^>]*>Eliminar para siempre/);
  });
});
