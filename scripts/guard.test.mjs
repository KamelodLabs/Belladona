import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { checkContent, checkPath, isGenerated } from "./guard.mjs";

const cli = fileURLToPath(new URL("./guard.mjs", import.meta.url));

function types(issues) {
  return issues.map(({ type }) => type);
}

test("detects generated and local tool paths", () => {
  for (const path of [
    "node_modules/pkg/index.js",
    "apps/web/.next/server/page.js",
    ".turbo/cache/a",
    ".expo/devices.json",
    ".cache/tool",
    ".dev/state.json",
    ".atl/index",
    ".codegraph/graph.db",
    "coverage/lcov.info",
    "apps/web/dist/app.js",
    "apps/api/bin/server",
    "apps/web/tsconfig.tsbuildinfo",
    "tools/setup.exe",
    "logs/run.log",
  ]) {
    assert.equal(isGenerated(path), true, path);
  }
  for (const path of [
    "apps/web/src/app/page.tsx",
    "docs/scripts.md",
    "scripts/coverage.ts",
    "packages/binary/src/index.ts",
  ]) {
    assert.equal(isGenerated(path), false, path);
  }
});

test("allows the root pnpm lockfile and rejects other lockfiles", () => {
  assert.deepEqual(checkPath("pnpm-lock.yaml"), []);
  for (const path of [
    "package-lock.json",
    "yarn.lock",
    "bun.lock",
    "bun.lockb",
    "npm-shrinkwrap.json",
    "apps/web/pnpm-lock.yaml",
  ]) {
    assert.deepEqual(types(checkPath(path)), ["lockfile"], path);
  }
});

test("rejects environment files but allows .env.example", () => {
  assert.deepEqual(types(checkPath(".env")), ["env-file"]);
  assert.deepEqual(types(checkPath(".env.local")), ["env-file"]);
  assert.deepEqual(types(checkPath("apps/web/.env.production")), ["env-file"]);
  assert.deepEqual(checkPath(".env.example"), []);
});

test("detects secret patterns and accepts clean content", () => {
  const githubToken = ["ghp", "A".repeat(36)].join("_");
  const privateKey = ["-----BEGIN", "PRIVATE KEY-----"].join(" ");
  assert.deepEqual(types(checkContent("src/config.js", githubToken)), [
    "secret",
  ]);
  assert.deepEqual(types(checkContent("keys/id.txt", privateKey)), ["secret"]);
  assert.deepEqual(checkContent("src/index.ts", "export const x = 1;\n"), []);
  assert.deepEqual(checkContent(".env.example", githubToken), []);
});

test("CLI help exits 0 and invalid arguments exit 2", () => {
  const help = spawnSync(process.execPath, [cli, "--help"], {
    encoding: "utf8",
    timeout: 20_000,
  });
  assert.ifError(help.error);
  assert.equal(help.status, 0);
  assert.match(help.stdout, /^Usage:/);
  const invalid = spawnSync(process.execPath, [cli, "--bogus"], {
    encoding: "utf8",
    timeout: 20_000,
  });
  assert.ifError(invalid.error);
  assert.equal(invalid.status, 2);
  assert.match(invalid.stderr, /^Usage:/);
});
