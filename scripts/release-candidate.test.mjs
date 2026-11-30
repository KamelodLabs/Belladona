import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  copyFileSync,
  mkdtempSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const cli = fileURLToPath(new URL("./release-candidate.mjs", import.meta.url));
// Known SHA-256 of the three bytes in the fixture carrier, independent of declaration output.
const trusted =
  "sha256:ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";

function fixture(t, format = "sha1") {
  const cwd = mkdtempSync(join(realpathSync(tmpdir()), "belladona-candidate-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true, maxRetries: 3 }));
  const env = {
    ...Object.fromEntries(
      Object.entries(process.env).filter(([key]) => !/^GIT_/i.test(key)),
    ),
    GIT_CONFIG_NOSYSTEM: "1",
    GIT_CONFIG_GLOBAL: join(cwd, "unused-global-config"),
    GIT_AUTHOR_NAME: "Fixture",
    GIT_AUTHOR_EMAIL: "fixture@example.invalid",
    GIT_COMMITTER_NAME: "Fixture",
    GIT_COMMITTER_EMAIL: "fixture@example.invalid",
  };
  const opts = { cwd, env, input: "", encoding: "utf8", timeout: 10_000 };
  function git(...args) {
    const result = spawnSync("git", args, opts);
    assert.ifError(result.error);
    assert.equal(result.status, 0, result.stderr);
    return result.stdout.trim();
  }
  git("init", "-q", "--template=", `--object-format=${format}`);
  const tree = git("mktree");
  const base = git("commit-tree", tree, "-m", "base");
  const source = git("commit-tree", tree, "-p", base, "-m", "staging");
  const merge = git("commit-tree", tree, "-p", base, "-p", source);
  const write = (name, text) => writeFileSync(join(cwd, name), text);
  const manifest = ["--manifest", "candidate.json"];
  const run = (...args) => spawnSync(process.execPath, [cli, ...args], opts);
  const declare = (id = source) =>
    run("declare", "--artifact", "carrier.bin", "--commit", id);
  const verify = (file, ...flags) =>
    run("verify", ...manifest, "--artifact", file, ...flags);
  write("carrier.bin", "abc");
  return { cwd, source, tree, merge, declare, verify, write };
}

const pin = ["--expected-digest", trusted];

function rejected(result, status, diagnostic) {
  assert.ifError(result.error);
  assert.equal(result.status, status, result.stderr || result.stdout);
  assert.equal(result.stdout, "");
  assert.match(result.stderr, diagnostic);
}

test("verifies a byte-identical copy without a Git checkout", (t) => {
  const repo = fixture(t);
  const result = repo.declare();
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout), {
    schemaVersion: 1,
    sourceCommit: repo.source,
    sourceTree: repo.tree,
    digest: trusted,
    sizeBytes: 3,
  });
  repo.write("candidate.json", result.stdout);
  copyFileSync(join(repo.cwd, "carrier.bin"), join(repo.cwd, "same bytes.bin"));
  rmSync(join(repo.cwd, ".git"), { recursive: true });
  const verifyCopy = (...flags) =>
    repo.verify("same bytes.bin", ...pin, ...flags);
  const verified = verifyCopy(
    "--expected-commit",
    repo.source,
    "--expected-tree",
    repo.tree,
  );
  assert.equal(verified.status, 0, verified.stderr);
  assert.equal(verified.stdout.trim(), "Artifact verified.");
  rejected(verifyCopy("--expected-commit", repo.merge), 1, /sourceCommit/);
  rejected(verifyCopy("--expected-tree", "f".repeat(40)), 1, /sourceTree/);
});

test("requires full local Git commit IDs, including SHA-256 IDs", (t) => {
  const repo = fixture(t, "sha256");
  const result = repo.declare();
  assert.equal(result.status, 0, result.stderr);
  assert.equal(JSON.parse(result.stdout).sourceTree, repo.tree);
  for (const alias of ["HEAD", "staging", repo.source.slice(0, 12)]) {
    rejected(repo.declare(alias), 2, /^Usage:/);
  }
  for (const object of [repo.source.slice(0, 40), "f".repeat(64), repo.tree]) {
    rejected(repo.declare(object), 1, /locally available Git commit/);
  }
});

test("rejects altered bytes, metadata, and schemas", (t) => {
  const repo = fixture(t);
  const result = repo.declare();
  assert.equal(result.status, 0, result.stderr);
  const writeManifest = (change) =>
    repo.write(
      "candidate.json",
      JSON.stringify({ ...JSON.parse(result.stdout), ...change }),
    );
  const verify = (name = "carrier.bin") => repo.verify(name, ...pin);
  writeManifest({});
  repo.write("modified.bin", "abd");
  rejected(verify("modified.bin"), 1, /Artifact digest or byte length/);
  const forged = `sha256:${createHash("sha256").update("abd").digest("hex")}`;
  writeManifest({ digest: forged });
  rejected(verify("modified.bin"), 1, /Manifest digest/);
  for (const [change, message] of [
    [{ sizeBytes: 4 }, /Artifact digest or byte length/],
    [{ schemaVersion: 2 }, /unsupported.*manifest/],
    [{ extra: "DO_NOT_PRINT" }, /unsupported.*manifest/],
  ]) {
    writeManifest(change);
    const invalid = verify();
    rejected(invalid, 1, message);
    assert.doesNotMatch(invalid.stderr, /DO_NOT_PRINT/);
  }
  const duplicate = result.stdout.replace(
    '"sizeBytes": 3',
    '"sizeBytes": 4, "sizeBytes": 3',
  );
  repo.write("candidate.json", duplicate);
  rejected(verify(), 1, /unsupported.*manifest/);
});

test("fails closed on missing or unsafe files and invalid arguments", (t) => {
  const repo = fixture(t);
  rejected(repo.verify("carrier.bin", ...pin), 1, /Cannot read manifest/);
  const result = repo.declare();
  assert.equal(result.status, 0, result.stderr);
  repo.write("candidate.json", result.stdout);
  const type = process.platform === "win32" ? "junction" : "dir";
  symlinkSync(repo.cwd, join(repo.cwd, "linked"), type);
  for (const path of ["missing.bin", ".", "linked/carrier.bin"]) {
    rejected(repo.verify(path, ...pin), 1, /Cannot read artifact/);
  }
  for (const flags of [
    [],
    [pin[0], "bad"],
    [...pin, ...pin],
    [...pin, "--out", "x"],
  ]) {
    rejected(repo.verify("carrier.bin", ...flags), 2, /^Usage:/);
  }
});
