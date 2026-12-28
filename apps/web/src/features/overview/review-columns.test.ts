import { expect, test } from "vitest";
import { columnTitle, guidePositions } from "./review-columns";

test("the title and the positions come from a guide rule", () => {
  expect(columnTitle("Vigencia · Texto · Plazo")).toBe("Vigencia");
  expect(columnTitle("Penalización | Máximo 5 %")).toBe("Penalización");
  expect(guidePositions("Vigencia")).toBeUndefined();
  expect(guidePositions("Renovación | Expresa | Aviso | Escalar")).toEqual({
    title: "Renovación",
    positions: [
      { label: "Preferida", text: "Expresa" },
      { label: "Alternativa", text: "Aviso" },
      { label: "Escalamiento", text: "Escalar" },
    ],
  });
});
