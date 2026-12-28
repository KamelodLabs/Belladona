import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, test } from "vitest";

const css = readFileSync(
  resolve("../../design-system/belladona/theme.css"),
  "utf8",
)
  .replace(/\/\*[\s\S]*?\*\//g, "")
  // Variants such as more-contrast are not the theme itself.
  .replace(/@media[^{]*\{(?:[^{}]*\{[^{}]*\})*\s*\}/g, "");

// Declarations of the first rule with exactly this selector.
function rule(selector: string) {
  for (const [, found, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g))
    if (found!.trim().replace(/\s+/g, " ") === selector)
      return Object.fromEntries(
        [...body!.matchAll(/--([\w-]+):\s*([^;]+);/g)].map(([, k, v]) => [
          k!,
          v!.replace(/\s+/g, " ").trim(),
        ]),
      );
  throw Error("Missing rule " + selector);
}

// name: light, dark (implementation spec 5.1)
const colours: Record<string, [string, string]> = {
  canvas: ["#f5f5f7", "#111113"],
  surface: ["#ffffff", "#1c1c1e"],
  sunken: ["#fafafb", "#161618"],
  raised: ["#ffffff", "#26262a"],
  ink: ["#1c1c1e", "#ececef"],
  "ink-2": ["#5f5f66", "#a4a4ad"],
  "ink-3": ["#6a6a72", "#91919b"],
  hairline: ["#00000014", "#ffffff1a"],
  border: ["#00000024", "#ffffff2e"],
  "border-control": ["#84848d", "#74747e"],
  accent: ["#4a2c82", "#b9a2f0"],
  "accent-hover": ["#3c2269", "#cbb9f5"],
  "accent-tint": ["#f1ecfa", "#2a2140"],
  "on-accent": ["#ffffff", "#1a1030"],
  highlight: ["#e8dff8", "#2f2547"],
  sidebar: ["#ececefe6", "#18181ae6"],
  hover: ["#0000000a", "#ffffff0f"],
  verified: ["#1f7a3a", "#6fcf8a"],
  "verified-bg": ["#e8f5ec", "#163222"],
  review: ["#9a6200", "#e5b454"],
  "review-bg": ["#fff4dc", "#33280f"],
  issue: ["#c4281c", "#ff8a80"],
  "issue-bg": ["#fdecea", "#3a1a18"],
  unverified: ["#5f5f66", "#a4a4ad"],
  "unverified-bg": ["#f0f0f2", "#2a2a2e"],
  info: ["#1d5fbf", "#8ab4f8"],
  "info-bg": ["#e8f0fc", "#162740"],
  inverse: ["#1c1c1e", "#ececef"],
  "on-inverse": ["#ffffff", "#1c1c1e"],
  paper: ["#ffffff", "#ffffff"],
  "paper-ink": ["#1c1c1e", "#1c1c1e"],
  scrim: ["#00000052", "#00000052"],
};
const light = rule(':root, [data-theme="light"]');
const dark = rule('[data-theme="dark"]');
const shared = rule(":root");
const themes = [
  { ...shared, ...light },
  { ...shared, ...dark },
];

test("el tema declara los 32 colores en claro y oscuro", () => {
  expect(Object.keys(colours)).toHaveLength(32);
  themes.forEach((theme, i) => {
    for (const [name, values] of Object.entries(colours))
      expect(theme["c-" + name], name).toBe(values[i]);
  });
  for (const name of ["paper", "paper-ink", "scrim"]) {
    expect(light, name).not.toHaveProperty("c-" + name);
    expect(dark, name).not.toHaveProperty("c-" + name);
  }
});

const rgba = (hex: string) =>
  [1, 3, 5, 7].map((i) => parseInt(hex.slice(i, i + 2) || "ff", 16));
const over = (top: string, base: number[]) => {
  const [r, g, b, a] = rgba(top);
  return [r, g, b].map((c, i) => (c! * a! + base[i]! * (255 - a!)) / 255);
};
const luminance = (colour: number[]) =>
  colour
    .map((c) => c / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
    .reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i]!, 0);

// foreground, background, light, dark (implementation spec 10.1)
const pairs = `
ink canvas 15.62 15.99
ink surface 17.01 14.43
ink raised 17.01 12.78
ink-2 canvas 5.81 7.62
ink-2 surface 6.33 6.88
ink-2 sunken 6.07 7.30
ink-2 raised 6.33 6.09
ink-2 sidebar 5.41 7.21
ink-3 canvas 4.92 6.04
ink-3 surface 5.36 5.45
ink-3 sunken 5.13 5.78
ink-3 raised 5.36 4.82
ink-3 sidebar 4.58 5.71
ink-3 hover 4.91 4.62
ink-3 accent-tint 4.62 4.83
accent surface 10.63 7.68
accent canvas 9.77 8.52
accent accent-tint 9.17 6.82
accent raised 10.63 6.81
on-accent accent 10.63 8.17
on-accent accent-hover 12.92 10.16
ink highlight 13.24 12.06
ink accent-tint 14.68 12.81
verified verified-bg 4.79 7.24
verified surface 5.38 8.88
review review-bg 4.66 7.57
review surface 5.09 8.90
issue issue-bg 5.00 6.86
issue surface 5.72 7.45
issue raised 5.72 6.60
unverified unverified-bg 5.56 5.78
info info-bg 5.31 7.12
info surface 6.10 8.07
on-inverse inverse 17.01 14.43
border-control surface 3.70 3.68
border-control canvas 3.40 4.07
border-control sunken 3.55 3.90
border-control raised 3.70 3.26
border surface 1.38 1.77
ink-2 review-bg 5.79 5.85
ink-2 accent-tint 5.46 6.10
`
  .trim()
  .split("\n")
  .map((line) => line.split(" "));

test("los pares de contraste cumplen la especificación", () => {
  for (const [fg, bg, ...expected] of pairs)
    themes.forEach((theme, i) => {
      // Alpha backgrounds sit on their usual surface.
      const under = bg === "sidebar" ? "c-canvas" : "c-surface";
      const back = over(theme["c-" + bg]!, rgba(theme[under]!));
      const [hi, lo] = [over(theme["c-" + fg]!, back), back]
        .map(luminance)
        .sort((a, b) => b - a);
      const ratio = (hi! + 0.05) / (lo! + 0.05);
      const label = `${fg} on ${bg} (${i ? "dark" : "light"})`;
      expect(Math.abs(ratio - Number(expected[i])), label).toBeLessThan(0.03);
      // `border` is decorative and is not held to a minimum.
      if (fg !== "border")
        expect(ratio, label).toBeGreaterThanOrEqual(
          fg === "border-control" ? 3 : 4.5,
        );
    });
});

test("los nombres anteriores apuntan a los tokens nuevos, también dentro de una hoja", () => {
  // `[data-theme]` and not `:root`, so a light sheet re-resolves them.
  const aliases = rule("[data-theme]");
  for (const [old, token] of Object.entries({
    soft: "canvas",
    paper: "surface",
    ink: "ink",
    muted: "ink-2",
    subtle: "ink-3",
    rule: "border",
    hairline: "hairline",
    accent: "accent",
    "accent-fill": "accent",
    wine: "accent",
    blush: "accent-tint",
    focus: "accent",
    "on-accent": "on-accent",
    danger: "issue",
    green: "verified",
    info: "info",
    scrim: "scrim",
    stock: "paper",
    "print-ink": "paper-ink",
  }))
    expect(aliases[old], old).toBe(`var(--c-${token})`);
});
