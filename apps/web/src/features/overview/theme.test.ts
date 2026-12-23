import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, test } from "vitest";
import { resolveTheme, themeKey, themeScript } from "./theme";

test("Sistema sigue al sistema operativo; claro y oscuro no", () => {
  for (const [preference, prefersDark, theme] of [
    ["light", true, "light"],
    ["dark", false, "dark"],
    ["system", true, "dark"],
    ["system", false, "light"],
    [null, true, "light"],
  ] as const)
    expect(resolveTheme(preference, prefersDark), String(preference)).toBe(
      theme,
    );
});

test("el guion inicial aplica el tema guardado antes de pintar", () => {
  const run = (saved: string | null, prefersDark: boolean) => {
    const document = { documentElement: { dataset: { theme: "light" } } };
    new Function("document", "localStorage", "matchMedia", themeScript)(
      document,
      { getItem: (key: string) => (key === themeKey ? saved : null) },
      () => ({ matches: prefersDark }),
    );
    return document.documentElement.dataset.theme;
  };
  expect(run("dark", false)).toBe("dark");
  expect(run("system", true)).toBe("dark");
  expect(run(null, true)).toBe("light");
});

test("las hojas de documento quedan claras en modo oscuro", () => {
  for (const file of [
    "studio",
    "page-views",
    "reader",
    "../compare/screen",
    "version-history",
  ]) {
    const source = readFileSync(resolve(__dirname, file + ".tsx"), "utf8");
    const sheets = [
      ...source.matchAll(
        /<(?:div|article)[^<>]*?className="(?:[^"]* )?(?:sheet|readerPaper|pageTrack|cmp-sheet)(?: [^"]*)?"[^<>]*?>/g,
      ),
    ];
    expect(sheets.length, file).toBeGreaterThan(0);
    for (const [tag] of sheets)
      expect(tag, file).toContain('data-theme="light"');
  }
});
