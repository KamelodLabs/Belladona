import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { Overview } from "./index";

test("renders the AI assistant as the only primary heading", () => {
  const html = renderToStaticMarkup(<Overview />);

  expect(html.match(/<h1\b/g)).toHaveLength(1);
  expect(html).toMatch(/<h1\b[^>]*>Asistente de IA<\/h1>/);
});

test("opens the assistant with a message box and keeps the inspector closed", () => {
  const html = renderToStaticMarkup(<Overview />);

  expect(html).toContain('aria-label="Mensaje para el asistente"');
  expect(html).not.toContain('aria-label="Inspector del expediente"');
  expect(html).toContain("Galeeux");
});
