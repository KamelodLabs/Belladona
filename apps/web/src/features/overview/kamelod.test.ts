import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { expect, test } from "vitest";

const kamelod = resolve("../../design-system/kamelod");
const product = resolve("../../design-system/belladona");
const app = resolve("src/app");
const read = (folder: string, name: string) =>
  readFileSync(resolve(folder, name), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const styles = (folder: string) =>
  readdirSync(folder).filter((name) => name.endsWith(".css"));

test("los colores de interfaz se definen solo en el tema del producto", () => {
  // native.css is the generated, pinned token export; theme.css is the palette.
  const exempt = new Set([
    resolve(kamelod, "native.css"),
    resolve(product, "theme.css"),
  ]);
  for (const folder of [kamelod, product, app]) {
    for (const name of styles(folder)) {
      if (exempt.has(resolve(folder, name))) continue;
      expect(
        read(folder, name).match(
          /#[\da-f]{3,8}\b|\b(?:rgba?|hsla?|oklch)\(|:\s*(?:white|black)\s*;/gi,
        ),
        name,
      ).toBeNull();
    }
  }
});

test("todo el CSS del producto vive en el sistema de diseño", () => {
  expect(styles(app)).toEqual(["globals.css"]);
  const imports = [...read(app, "globals.css").matchAll(/@import "([^"]+)"/g)];
  expect(imports.length).toBeGreaterThan(0);
  for (const [, path] of imports)
    expect(existsSync(resolve(app, path!)), path).toBe(true);
});

test("el pin de native.css coincide con los manifiestos del producto", () => {
  const sha = createHash("sha256")
    .update(readFileSync(resolve(kamelod, "native.css")))
    .digest("hex");
  for (const manifest of ["tokens.yaml", "theme.yaml"])
    expect(read(product, manifest), manifest).toContain(
      `source-sha256: ${sha}`,
    );
});

test("Kamelod respeta movimiento, transparencia, contraste y zonas seguras", () => {
  const css = read(kamelod, "foundations.css");
  for (const need of [
    "prefers-reduced-motion: reduce",
    "prefers-reduced-transparency",
    "prefers-contrast: more",
    "forced-colors: active",
    "safe-area-inset-bottom",
    "@supports (backdrop-filter",
    "--target-min",
  ])
    expect(css, need).toContain(need);
});

test("los componentes de Kamelod usan tokens de movimiento y no `transition: all`", () => {
  const css = read(kamelod, "components.css");
  expect(css).not.toMatch(/transition:\s*all\b/);
  expect(css).not.toMatch(/ease-in\b(?!-out)/);
  expect(css).toContain("var(--ease-out)");
  expect(css).toContain("scale(var(--press-scale))");
  expect(read(kamelod, "foundations.css")).toContain("--press-scale: 0.97");
});
