import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { TrashDialog } from "./trash";

test("la confirmación de mover a la papelera usa el botón rojo lleno", () => {
  const nothing = () => {};
  expect(
    renderToStaticMarkup(
      <TrashDialog names={["a.pdf"]} onCancel={nothing} onConfirm={nothing} />,
    ),
  ).toContain("ui-btn-destroy");
});
