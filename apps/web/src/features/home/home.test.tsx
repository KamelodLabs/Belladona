import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { Home } from "./index";

test("the home feature renders Belladona as its primary heading", () => {
  const html = renderToStaticMarkup(<Home />);

  expect(html).toMatch(/<main\b[^>]*>.*<h1\b[^>]*>Belladona<\/h1>.*<\/main>/);
});
