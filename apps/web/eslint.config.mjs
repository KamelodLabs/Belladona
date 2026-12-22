import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([".next/**", ".next-check/**", "next-env.d.ts"]),
  {
    files: ["src/app/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              regex: "^@/features(?:$|/[^/]+/)",
              message:
                "Import a feature through its public index: @/features/<name>.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["src/{features,shared}/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              regex: "^@/(app|features)(?:/|$)",
              message:
                "Keep feature and shared internals independent of routes and other features. Compose features in app/.",
            },
          ],
        },
      ],
    },
  },
]);

export default eslintConfig;
