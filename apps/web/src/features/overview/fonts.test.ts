import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, test } from "vitest";

const read = (path: string) => readFileSync(resolve(path), "utf8");

test("Inter y Source Serif 4 se sirven desde la propia aplicación", () => {
  const layout = read("src/app/layout.tsx");
  expect(layout).toContain('from "next/font/google"');
  for (const variable of ["--font-inter", "--font-source-serif"])
    expect(layout).toContain(`variable: "${variable}"`);
  expect(read("src/app/globals.css")).not.toMatch(/https?:/);
});

test("las hojas de documento usan la tipografía de documento", () => {
  expect(read("../../design-system/belladona/reader.css")).toMatch(
    /\.readerPaper \{[^}]*var\(--font-doc\)/,
  );
  expect(read("../../design-system/belladona/editor.css")).toMatch(
    /\.sheet \{[^}]*font-family: var\(--font-doc\)/,
  );
  expect(read("src/features/overview/studio.tsx")).toContain(
    'p.font || "var(--font-doc)"',
  );
});
