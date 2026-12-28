import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { leaseReview } from "./fixtures";
import { ReviewList, reviewRow } from "./list";

const { review } = leaseReview();
const nothing = () => {};

test("a table review counts its own cells", () => {
  expect(reviewRow(review)).toEqual({
    documents: 14,
    columns: 8,
    source: "Playbook Arrendamiento comercial",
    counts: [77, 25, 7, 3],
  });
});

test("the list names the four states in order", () => {
  const out = renderToStaticMarkup(
    <ReviewList
      reviews={[review]}
      today="2027-01-12"
      readOnly={false}
      onOpen={nothing}
      onNew={nothing}
      onStart={nothing}
    />,
  );
  expect(out).toContain("Sin verificar · Verificada · Por revisar · Problema");
  expect(out).toContain('aria-label="77 sin verificar"');
});

test("with no reviews it offers the playbooks, and a reader none", () => {
  const empty = (readOnly: boolean) =>
    renderToStaticMarkup(
      <ReviewList
        reviews={[]}
        today="2027-01-12"
        readOnly={readOnly}
        onOpen={nothing}
        onNew={nothing}
        onStart={nothing}
      />,
    );
  expect(empty(false)).toContain("Aún no hay revisiones en este expediente");
  expect(empty(false)).toContain("Confidencialidad");
  expect(empty(true)).not.toContain("Usar");
});
