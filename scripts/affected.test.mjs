import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const cli = fileURLToPath(new URL("./affected.mjs", import.meta.url));

function fixture(t) {
  const cwd = mkdtempSync(join(tmpdir(), "belladona-affected-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true, maxRetries: 3 }));
  const env = {
    ...Object.fromEntries(
      Object.entries(process.env).filter(([key]) => !/^GIT_/i.test(key)),
    ),
    GIT_CONFIG_NOSYSTEM: "1",
    GIT_CONFIG_GLOBAL: join(cwd, ".git", "unused-global-config"),
  };
  function git(...args) {
    const result = spawnSync(
      "git",
      [
        "-c",
        "core.hooksPath=.git/no-hooks",
        "-c",
        "user.name=Fixture",
        "-c",
        "user.email=fixture@example.invalid",
        ...args,
      ],
      { cwd, env, encoding: "utf8", timeout: 10_000 },
    );
    assert.ifError(result.error);
    assert.equal(result.status, 0, `git ${args.join(" ")}: ${result.stderr}`);
    return result.stdout.trim();
  }
  git("init", "--quiet", "--initial-branch=main", "--template=");
  return {
    cwd,
    git,
    write(path, content = "fixture\n") {
      const file = join(cwd, path);
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, content);
    },
    run(args, options = {}) {
      const result = spawnSync(process.execPath, [cli, ...args], {
        cwd,
        env,
        encoding: "utf8",
        timeout: 30_000,
        ...options,
      });
      assert.ifError(result.error);
      return result;
    },
  };
}

function report(repo, ref, status, options) {
  const result = repo.run(["--base", ref, "--json"], options);
  assert.equal(result.stderr, "");
  assert.equal(result.status, status, result.stdout);
  return JSON.parse(result.stdout);
}

test("usage errors exit 2; an unborn HEAD exits 1 with no path claim", (t) => {
  const repo = fixture(t);
  for (const args of [
    [],
    ["--base"],
    ["--base", "--json"],
    ["--base", "HEAD", "--json", "--json"],
  ]) {
    const result = repo.run(args);
    assert.equal(result.status, 2);
    assert.equal(result.stdout, "");
    assert.match(result.stderr, /^Usage:/);
  }
  assert.deepEqual(report(repo, "HEAD", 1), {
    schemaVersion: 1,
    status: "full",
    reason: "head-unresolved",
    baseCommit: null,
    headCommit: null,
    mergeBase: null,
    paths: null,
    scopes: null,
    commands: ["pnpm verify"],
  });
  const text = repo.run(["--base", "HEAD"]);
  assert.match(text.stdout, /Suggested: pnpm verify/);
  assert.doesNotMatch(text.stdout, /No changes/i);
});

test("uses the exact typed local base and verifies a clean comparison", (t) => {
  const repo = fixture(t);
  repo.write("apps/web/page.tsx");
  repo.git("add", ".");
  repo.git("commit", "-qm", "baseline");
  repo.git("tag", "-a", "local-base", "-m", "annotated base");
  repo.git("update-ref", "refs/remotes/origin/dev", "HEAD");
  const head = repo.git("rev-parse", "HEAD");
  assert.deepEqual(report(repo, "local-base", 0), {
    schemaVersion: 1,
    status: "clean",
    reason: "no-changes",
    baseCommit: head,
    headCommit: head,
    mergeBase: head,
    paths: [],
    scopes: [],
    commands: [],
  });
  assert.equal(report(repo, "origin/dev", 0).baseCommit, head);
  const blob = repo.git("rev-parse", "HEAD:apps/web/page.tsx");
  for (const ref of ["dev", blob, "HEAD;echo injected"]) {
    const result = report(repo, ref, 1);
    assert.equal(result.reason, "base-unresolved");
    assert.equal(result.paths, null);
    assert.deepEqual(result.commands, ["pnpm verify"]);
  }
  repo.git("update-index", "--assume-unchanged", "apps/web/page.tsx");
  assert.equal(report(repo, "HEAD", 1).reason, "unsupported-index-state");
});

test("finds the merge base and unions committed, staged, unstaged, and untracked paths", (t) => {
  const repo = fixture(t);
  repo.write("apps/web/old name.tsx");
  repo.write("apps/api/deleted.go");
  repo.write("apps/api/reverted.go", "baseline contents\n");
  repo.write(".gitignore", "ignored.tmp\n");
  repo.git("add", ".");
  repo.git("commit", "-qm", "common ancestor");
  const ancestor = repo.git("rev-parse", "HEAD");
  repo.git("switch", "-qc", "base");
  repo.write("base-only.txt");
  repo.git("add", ".");
  repo.git("commit", "-qm", "base diverges");
  repo.git("switch", "-q", "main");
  repo.write("apps/web/committed.tsx");
  repo.git("add", ".");
  repo.git("commit", "-qm", "main diverges");
  repo.git("mv", "apps/web/old name.tsx", "apps/api/new name.go");
  repo.write("apps/api/reverted.go", "staged contents\n");
  repo.git("add", "apps/api/reverted.go");
  repo.write("apps/api/reverted.go", "baseline contents\n");
  rmSync(join(repo.cwd, "apps/api/deleted.go"));
  const untracked =
    process.platform === "win32"
      ? "apps/web/é & spaces.tsx"
      : "apps/web/é\t &\nspaces.tsx";
  repo.write(untracked);
  repo.write("apps/web/ignored.tmp");
  const index = join(repo.cwd, ".git", "index");
  const before = readFileSync(index);
  const output = report(repo, "base", 0);
  assert.deepEqual(readFileSync(index), before);
  assert.equal(output.mergeBase, ancestor);
  assert.equal(output.status, "targeted");
  assert.deepEqual(output.paths, [
    "apps/api/deleted.go",
    "apps/api/new name.go",
    "apps/api/reverted.go",
    "apps/web/committed.tsx",
    "apps/web/old name.tsx",
    untracked,
  ]);
  assert.deepEqual(output.scopes, ["api", "web"]);
  assert.deepEqual(output.commands, [
    "pnpm --filter @belladona/web run lint",
    "pnpm --filter @belladona/web run check-types",
    "pnpm --filter @belladona/web run test",
    "pnpm --filter @belladona/web run build",
    "pnpm --filter @belladona/api run lint",
    "pnpm --filter @belladona/api run test",
    "pnpm --filter @belladona/api run build",
  ]);
});

test("docs-only changes suggest verify; root and unknown workspace paths force full", (t) => {
  const repo = fixture(t);
  repo.git("commit", "-qm", "baseline", "--allow-empty");
  repo.write("docs/guide.md");
  const docs = report(repo, "HEAD", 0);
  assert.equal(docs.reason, "docs-only");
  assert.deepEqual(docs.scopes, ["docs"]);
  assert.deepEqual(docs.commands, ["pnpm verify"]);
  for (const path of [
    "pnpm-lock.yaml",
    "apps/web-extra/app.ts",
    "apps/api/package.json",
  ]) {
    repo.write(path);
    const full = report(repo, "HEAD", 1);
    assert.equal(full.reason, "root-or-unknown-path");
    assert.ok(full.paths.includes(path));
    assert.deepEqual(full.commands, ["pnpm verify"]);
    rmSync(join(repo.cwd, path));
  }
  assert.equal(
    report(repo, "HEAD", 1, { cwd: join(repo.cwd, "docs") }).reason,
    "not-worktree-root",
  );
});

test("disconnected history and an unreadable index never report clean", (t) => {
  const repo = fixture(t);
  repo.git("commit", "-qm", "first root", "--allow-empty");
  repo.git("switch", "-q", "--orphan", "other");
  repo.git("commit", "-qm", "second root", "--allow-empty");
  assert.equal(report(repo, "main", 1).reason, "no-unique-merge-base");
  repo.write(".git/index", "not an index file");
  const result = report(repo, "HEAD", 1);
  assert.equal(result.reason, "git-failed");
  assert.equal(result.paths, null);
  assert.deepEqual(result.commands, ["pnpm verify"]);
});

test("a configured clean filter makes the worktree comparison uncertain", (t) => {
  const repo = fixture(t);
  repo.write("apps/web/.gitattributes", "*.tsx filter=fixture\n");
  repo.write("apps/web/page.tsx");
  repo.git("add", ".");
  repo.git("commit", "-qm", "baseline");
  repo.git("config", "--local", "filter.fixture.clean", "exit 1");
  assert.equal(report(repo, "HEAD", 1).reason, "unsupported-filter-state");
});

test(
  "invalid UTF-8 mixed with valid paths withholds the path list",
  { skip: process.platform !== "linux" },
  (t) => {
    const repo = fixture(t);
    repo.git("commit", "-qm", "baseline", "--allow-empty");
    repo.write("apps/web/good.tsx");
    const bad = Buffer.concat([
      Buffer.from(`${repo.cwd}/apps/web/bad-`),
      Buffer.from([0xff]),
    ]);
    writeFileSync(bad, "fixture");
    try {
      const result = report(repo, "HEAD", 1);
      assert.equal(result.reason, "non-utf8-path");
      assert.equal(result.paths, null);
      assert.deepEqual(result.commands, ["pnpm verify"]);
    } finally {
      rmSync(bad);
    }
  },
);
