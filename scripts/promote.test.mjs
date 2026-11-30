import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import {
  candidateBranchName,
  parseArgs,
  treeMatches,
  validateName,
} from "./promote.mjs";

const cli = fileURLToPath(new URL("./promote.mjs", import.meta.url));

test("parseArgs accepts status with and without JSON", () => {
  assert.deepEqual(parseArgs(["status"]), { command: "status", json: false });
  assert.deepEqual(parseArgs(["status", "--json"]), {
    command: "status",
    json: true,
  });
});

test("parseArgs accepts start options", () => {
  assert.deepEqual(parseArgs(["start", "staging"]), {
    command: "start",
    destination: "staging",
    name: null,
    yes: false,
    watch: false,
    json: false,
  });
  assert.deepEqual(
    parseArgs([
      "start",
      "main",
      "--name",
      "release-1",
      "--yes",
      "--watch",
      "--json",
    ]),
    {
      command: "start",
      destination: "main",
      name: "release-1",
      yes: true,
      watch: true,
      json: true,
    },
  );
});

test("parseArgs rejects missing or unknown arguments", () => {
  for (const argv of [
    [],
    ["start"],
    ["start", "dev"],
    ["start", "staging", "--bogus"],
    ["status", "--yes"],
    ["status", "--name", "x"],
    ["promote", "staging"],
    ["start", "staging", "--name", "Bad Name"],
    ["start", "staging", "--name", "../escape"],
    ["start", "staging", "--name", "UPPER"],
    ["start", "staging", "--name"],
  ]) {
    assert.equal(parseArgs(argv), null, argv.join(" "));
  }
});

test("validateName accepts slugs and rejects unsafe names", () => {
  for (const name of ["a", "release-1", "dev_to_staging", "promote.2024"])
    assert.equal(validateName(name), true, name);
  assert.equal(validateName("a".repeat(41)), true);
  for (const name of [
    "",
    "a".repeat(42),
    "-leading",
    "_leading",
    ".leading",
    "Upper",
    "has space",
    "has/slash",
    null,
    undefined,
    42,
  ]) {
    assert.equal(validateName(name), false, String(name));
  }
});

test("candidateBranchName is deterministic and includes the destination", () => {
  const now = new Date(Date.UTC(2024, 0, 2, 3, 4, 5));
  assert.equal(
    candidateBranchName("staging", null, now),
    "promote/staging-20240102030405",
  );
  assert.equal(
    candidateBranchName("main", undefined, now),
    "promote/main-20240102030405",
  );
  assert.equal(
    candidateBranchName("main", "release-1", now),
    "promote/release-1",
  );
  assert.match(
    candidateBranchName("staging", null),
    /^promote\/staging-\d{14}$/,
  );
});

test("treeMatches compares exact tree IDs", () => {
  assert.equal(treeMatches("abc123", "abc123"), true);
  assert.equal(treeMatches("abc123", "def456"), false);
  assert.equal(treeMatches(null, null), false);
  assert.equal(treeMatches("", ""), false);
});

test("CLI help exits 0 and incomplete start exits 2", () => {
  const help = spawnSync(process.execPath, [cli, "--help"], {
    encoding: "utf8",
    timeout: 20_000,
  });
  assert.ifError(help.error);
  assert.equal(help.status, 0);
  assert.match(help.stdout, /^Usage:/);
  const missing = spawnSync(process.execPath, [cli, "start"], {
    encoding: "utf8",
    timeout: 20_000,
  });
  assert.ifError(missing.error);
  assert.equal(missing.status, 2);
  assert.match(missing.stderr, /^Usage:/);
});
