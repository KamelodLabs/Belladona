import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { expect, test } from "vitest";

const product = resolve("../../design-system/belladona");
const app = resolve("src/app");

test("los colores de interfaz se definen en el tema de Kamelod", () => {
  for (const folder of [product, app]) {
    for (const name of readdirSync(folder)) {
      if (
        !name.endsWith(".css") ||
        (folder === product && name === "theme.css")
      )
        continue;
      const css = readFileSync(resolve(folder, name), "utf8").replace(
        /\/\*[\s\S]*?\*\//g,
        "",
      );
      expect(
        css.match(
          /#[\da-f]{3,8}\b|\b(?:rgba?|hsla?|oklch)\(|:\s*(?:white|black)\s*;/gi,
        ),
        name,
      ).toBeNull();
    }
  }
});
