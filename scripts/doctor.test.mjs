import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const cli = fileURLToPath(new URL("./doctor.mjs", import.meta.url));
function run(args, env = process.env) {
  const result = spawnSync(process.execPath, [cli, ...args], {
    env,
    encoding: "utf8",
    timeout: 30_000,
  });
  assert.ifError(result.error);
  return result;
}

test("invalid flags return usage, not a report", () => {
  for (const args of [["--unknown"], ["--json", "--json"]]) {
    const result = run(args);
    assert.equal(result.status, 2);
    assert.equal(result.stdout, "");
    assert.match(result.stderr, /^Usage:/);
  }
});

test("real checkout yields a versioned report and consistent exit status", () => {
  const result = run(["--json"]);
  assert.equal(result.stderr, "");
  const { schemaVersion, ready, checks } = JSON.parse(result.stdout);
  assert.equal(schemaVersion, 1);
  assert.deepEqual(
    checks.map(({ id }) => id),
    ["node", "pnpm", "go", "git"],
  );
  assert.equal(ready, !checks.some(({ status }) => status === "fail"));
  assert.equal(result.status, ready ? 0 : 1);
  const git = checks.find(({ id }) => id === "git");
  if (git.head === "unborn") {
    assert.equal(git.status, "warn");
    if (git.branch !== "other")
      assert.equal(git.localBranches[git.branch], false);
  }
});

test("a child without PATH tools fails without leaking environment or tool output", () => {
  const env = Object.fromEntries(
    Object.entries(process.env).filter(([key]) => key.toLowerCase() !== "path"),
  );
  const result = run(["--json"], {
    ...env,
    PATH: "",
    DOCTOR_PRIVATE: "do-not-echo-this-sentinel",
  });
  assert.equal(result.status, 1);
  assert.equal(result.stderr, "");
  assert.doesNotMatch(result.stdout, /do-not-echo-this-sentinel/);
  const { ready, checks } = JSON.parse(result.stdout);
  assert.equal(ready, false);
  assert.equal(checks.find(({ id }) => id === "go").code, "missing");
  assert.deepEqual(checks.find(({ id }) => id === "git").localBranches, {
    dev: null,
    staging: null,
    main: null,
  });
});
