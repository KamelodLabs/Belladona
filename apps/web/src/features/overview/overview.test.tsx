import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { Overview } from "./index";

test("renders Overview as the only primary heading", () => {
  const html = renderToStaticMarkup(<Overview />);

  expect(html.match(/<h1\b/g)).toHaveLength(1);
  expect(html).toMatch(/<h1\b[^>]*>Overview<\/h1>/);
});

test("renders the KDL dashboard metrics and customer activity", () => {
  const html = renderToStaticMarkup(<Overview />);

  expect(html).toContain("Monthly recurring revenue");
  expect(html).toContain("$48,240");
  expect(html).toContain("Open invoices");
  expect(html).toContain("Northstar Labs");
  expect(html).toContain("Past due");
  expect(html).toContain("Scroll horizontally to see MRR and last activity.");
  expect(html).toContain("Static design-system mock.");
  expect(html).toMatch(/<table\b/);
});
