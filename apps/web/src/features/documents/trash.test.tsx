import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { TrashDialog, TrashTable } from "./trash";

test("la confirmación de mover a la papelera usa el botón rojo lleno", () => {
  const nothing = () => {};
  expect(
    renderToStaticMarkup(
      <TrashDialog names={["a.pdf"]} onCancel={nothing} onConfirm={nothing} />,
    ),
  ).toContain("ui-btn-destroy");
});

test("en la tabla, eliminar es texto rojo: el botón lleno queda para confirmar", () => {
  const nothing = () => {};
  const out = renderToStaticMarkup(
    <TrashTable
      rows={[
        {
          doc: { id: "d", kind: "doc", name: "a.pdf", at: 1 },
          matter: "",
          deleted: { by: "", at: 1 },
          purgeOn: 1,
          canPurge: true,
        } as never,
      ]}
      readOnly={false}
      onRestore={nothing}
      onPurge={nothing}
    />,
  );
  expect(out).toContain("ui-btn-ghost ui-compact dc-delete");
  expect(out).not.toContain("ui-btn-destroy");
});
