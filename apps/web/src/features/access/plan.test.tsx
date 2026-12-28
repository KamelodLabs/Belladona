import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { PlanView } from "./plan";

test("without payment configured there is nowhere to type a card", () => {
  const html = renderToStaticMarkup(<PlanView />);
  expect(html).not.toContain("<input");
  expect(html).toContain("El pago todavía no está configurado");
  expect(html).toMatch(/<button[^>]*disabled=""[^>]*>Empezar la prueba/);
});

test("a refused card starts no trial and offers another one", () => {
  const html = renderToStaticMarkup(
    <PlanView
      fields={{ number: <i />, expiry: <i />, cvc: <i /> }}
      outcome="declined"
      onStart={() => {}}
    />,
  );
  expect(html).toContain("Tu banco rechazó la tarjeta");
  expect(html).toContain("la prueba no empezó");
  expect(html).toContain("Cambiar de tarjeta");
  expect(html).toContain("Reintentar");
});
