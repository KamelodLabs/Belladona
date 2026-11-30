import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const cli = fileURLToPath(new URL("./docs-check.mjs", import.meta.url));

function fixture(t) {
  const temp = mkdtempSync(join(tmpdir(), "belladona-docs-"));
  t.after(() => rmSync(temp, { recursive: true, force: true, maxRetries: 3 }));
  const cwd = join(temp, "repo");
  mkdirSync(cwd);
  const env = {
    ...Object.fromEntries(
      Object.entries(process.env).filter(([key]) => !/^GIT_/i.test(key)),
    ),
    GIT_CONFIG_NOSYSTEM: "1",
    GIT_CONFIG_GLOBAL: join(temp, "no-global-config"),
  };
  function git(...args) {
    const result = spawnSync("git", args, {
      cwd,
      env,
      encoding: "utf8",
      timeout: 10_000,
    });
    assert.ifError(result.error);
    assert.equal(result.status, 0, result.stderr);
  }
  function write(file, contents = "fixture\n") {
    const path = join(cwd, file);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, contents);
  }
  git("init", "--quiet", "--initial-branch=main", "--template=");
  write(
    "AGENTS.md",
    "[Docs](docs/README.md)\n\n## Agent surfaces\n\nEdit AGENTS.md.\n",
  );
  for (const file of [
    "CLAUDE.md",
    "GEMINI.md",
    ".github/copilot-instructions.md",
    ".cursor/rules/agents.mdc",
  ])
    write(file, "See AGENTS.md.\n");
  write("pnpm-lock.yaml", "lockfileVersion: '9.0'\n");
  write("docs/README.md", "# Docs\n");
  write(
    "package.json",
    JSON.stringify({ scripts: { doctor: "node scripts/doctor.mjs" } }),
  );
  write("scripts/doctor.mjs");
  return {
    cwd,
    temp,
    git,
    write,
    run(args = ["--json"], runFrom = cwd) {
      const result = spawnSync(process.execPath, [cli, ...args], {
        cwd: runFrom,
        env,
        encoding: "utf8",
        timeout: 20_000,
      });
      assert.ifError(result.error);
      return result;
    },
  };
}

function report(repo, status, cwd) {
  const result = repo.run(["--json"], cwd);
  assert.equal(result.stderr, "");
  assert.equal(result.status, status, result.stdout);
  const output = JSON.parse(result.stdout);
  assert.equal(output.schemaVersion, 1);
  assert.equal(output.ok, status === 0);
  return output.diagnostics;
}

test("checks ordinary docs and documented commands on an unborn checkout", (t) => {
  const repo = fixture(t);
  repo.write(".gitignore", "ignored/\n");
  repo.write("ignored/AGENTS.md", "[broken](nope.md)\n");
  repo.write("ignored/yarn.lock");
  repo.write("docs/über guide.md");
  repo.write("docs/icon(test).svg");
  repo.write("scripts/internal.mjs");
  repo.write("scripts/standalone.mjs");
  repo.write("scripts/dev.integration.mjs");
  repo.write("apps/web/code.test.mjs");
  repo.write("apps/web/package.json", '{"scripts":{"test":"vitest run"}}');
  repo.write(
    "docs/README.md",
    [
      '[`Guide`](%C3%BCber%20guide.md "title") [scripts](/scripts/) [root](../) [anchor](#docs)',
      "![icon](icon(test).svg) [guide][ref]",
      "[ref]: <über guide.md#heading>",
      "[web](https://example.invalid/nope) [CDN](//example.invalid/file) [mail](mailto:a@example.invalid)",
      "<!-- [ignored](missing.md)",
      "[still ignored](missing.md) -->",
      "Use `pnpm doctor`, `pnpm install --frozen-lockfile`, and `pnpm --filter @belladona/web test`.",
      "Example only: `[nope](missing.md)`",
      "```sh",
      "$ node ./scripts/standalone.mjs --json",
      "node --test scripts/dev.integration.mjs",
      "```",
      "~~~md",
      "[example](missing.md) `pnpm pretend`",
      "~~~",
    ].join("\n"),
  );
  assert.deepEqual(report(repo, 0), []);
  assert.equal(repo.run([]).stdout.trim(), "Docs check passed.");
});

test("reports broken targets, unsafe links, and unregistered or missing commands with locations", (t) => {
  const repo = fixture(t);
  repo.write(
    "package.json",
    '{"scripts":{"doctor":"node scripts/doctor.mjs","test:tooling":"node --test scripts/doctor.mjs scripts/missing.test.mjs"}}',
  );
  repo.write(
    "docs/README.md",
    [
      "[broken](missing.md)",
      "[untracked but ignored](../private.md)",
      "[escape](../../outside.md)",
      "[encoded escape](%2e%2e/%2e%2e/outside.md)",
      "[local URL](file:///tmp/private.md)",
      "[note]: absent.md",
      "`pnpm run doc:check`",
      "`node scripts/missing.mjs --json`",
      "`pnpm --filter @belladona/api test`",
    ].join("\n"),
  );
  repo.write("private.md");
  repo.write(".gitignore", "private.md\n");
  assert.deepEqual(
    report(repo, 1).map(({ code, file, line }) => [code, file, line]),
    [
      ["missing-script", "package.json", null],
      ["broken-link", "docs/README.md", 1],
      ["broken-link", "docs/README.md", 2],
      ["unsafe-link", "docs/README.md", 3],
      ["unsafe-link", "docs/README.md", 4],
      ["unsafe-link", "docs/README.md", 5],
      ["broken-link", "docs/README.md", 6],
      ["unregistered-command", "docs/README.md", 7],
      ["missing-script", "docs/README.md", 8],
      ["unregistered-command", "docs/README.md", 9],
    ],
  );
  assert.match(repo.run([]).stderr, /"docs\/README.md":1: broken-link/);
});

test("fails when AGENTS.md exists without the Agent surfaces heading", (t) => {
  const repo = fixture(t);
  repo.write("AGENTS.md", "[Docs](docs/README.md)\n");
  assert.deepEqual(
    report(repo, 1).map(({ code, file }) => [code, file]),
    [["missing-agent-surfaces", "AGENTS.md"]],
  );
});

test("checks live tracked and untracked policy files without writing the fixture index", (t) => {
  const repo = fixture(t);
  repo.write("obsolete.md", "[broken](missing.md)\n");
  repo.write("old/package-lock.json");
  repo.git("add", ".");
  const index = join(repo.cwd, ".git", "index");
  const before = readFileSync(index);
  rmSync(join(repo.cwd, "obsolete.md"));
  rmSync(join(repo.cwd, "old"), { recursive: true });
  assert.deepEqual(report(repo, 0), []);
  repo.write("vendor/agents.md");
  for (const file of [
    "apps/web/pnpm-lock.yaml",
    "bun.lock",
    "npm-shrinkwrap.json",
    "yarn.lock",
  ])
    repo.write(file);
  rmSync(join(repo.cwd, "pnpm-lock.yaml"));
  rmSync(join(repo.cwd, "docs", "README.md"));
  assert.deepEqual(
    report(repo, 1).map(({ code, file }) => [code, file]),
    [
      ["extra-lockfile", "apps/web/pnpm-lock.yaml"],
      ["extra-lockfile", "bun.lock"],
      ["extra-lockfile", "npm-shrinkwrap.json"],
      ["extra-agents", "vendor/agents.md"],
      ["extra-lockfile", "yarn.lock"],
      ["required-file", "docs/README.md"],
      ["required-file", "pnpm-lock.yaml"],
      ["broken-link", "AGENTS.md"],
    ],
  );
  assert.deepEqual(readFileSync(index), before);
});

test("never reads Markdown or satisfies a link through a symlinked ancestor", (t) => {
  const repo = fixture(t);
  repo.write("docs/alias/outside.md");
  repo.write(
    "docs/README.md",
    "[escape](alias/outside.md)\n[symlink before parent](alias/../README.md)\n",
  );
  repo.git("add", ".");
  rmSync(join(repo.cwd, "docs", "alias"), { recursive: true });
  const outside = join(repo.temp, "outside");
  mkdirSync(outside);
  writeFileSync(
    join(outside, "outside.md"),
    "[should never be read](missing.md)\n",
  );
  symlinkSync(outside, join(repo.cwd, "docs", "alias"), "junction");
  assert.deepEqual(
    report(repo, 1).map(({ code, file }) => [code, file]),
    [
      ["unsafe-markdown", "docs/alias/outside.md"],
      ["unsafe-link", "docs/README.md"],
      ["unsafe-link", "docs/README.md"],
    ],
  );
});

test("fails closed on Git errors and rejects unsupported CLI arguments", (t) => {
  const repo = fixture(t);
  const usage = repo.run(["--json", "--unknown"]);
  assert.equal(usage.status, 2);
  assert.equal(usage.stdout, "");
  assert.match(usage.stderr, /^Usage:/);
  assert.match(report(repo, 1, join(repo.cwd, "docs"))[0].message, /worktree/);
  writeFileSync(join(repo.cwd, ".git", "index"), "broken index\n");
  const [failure] = report(repo, 1);
  assert.equal(failure.code, "check-failed");
  assert.match(failure.message, /git ls-files failed/);
});
