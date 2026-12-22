import { defineConfig } from "@playwright/test";
export default defineConfig({
  testMatch: "**/*.e2e.ts",
  testDir: "./e2e",
  workers: 1,
  timeout: 25000,
  outputDir: "./test-results",
  use: {
    baseURL: "http://127.0.0.1:3840",
    launchOptions: { executablePath: process.env.CHROMIUM_PATH },
    viewport: { width: 1440, height: 900 },
  },
  webServer: [
    {
      command: "pnpm exec next start -H 127.0.0.1 -p 3840",
      url: "http://127.0.0.1:3840",
      reuseExistingServer: true,
    },
    // The development-only component page, for the layer rules.
    {
      command: "pnpm exec next dev -H 127.0.0.1 -p 3841",
      url: "http://127.0.0.1:3841/lab",
      reuseExistingServer: true,
      timeout: 120000,
    },
  ],
});
