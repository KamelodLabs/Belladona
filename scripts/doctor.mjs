import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const windows = process.platform === "win32";
const args = process.argv.slice(2);
if (args.length && !(args.length === 1 && args[0] === "--json")) {
  console.error("Usage: node scripts/doctor.mjs [--json]");
  process.exit(2);
}

const branches = ["dev", "staging", "main"];
const semver = /\d{1,4}\.\d{1,4}\.\d{1,4}/.source;
const bareVersion = new RegExp(`^(${semver})$`);
const goVersion = new RegExp(
  `^go version go(${semver}) [a-z0-9_]+/[a-z0-9_]+$`,
);

function read(path, extract) {
  try {
    return extract(readFileSync(join(root, path), "utf8")) ?? null;
  } catch {
    return null;
  }
}

function probe(command, args, overrides = {}, cwd = root, verbatim = false) {
  const keys = new Set(Object.keys(overrides).map((key) => key.toLowerCase()));
  const env = Object.fromEntries(
    Object.entries(process.env).filter(
      ([key]) => !keys.has(key.toLowerCase()) && !/^GIT_/i.test(key),
    ),
  );
  return spawnSync(command, args, {
    cwd,
    env: { ...env, ...overrides },
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    timeout: 4_000,
    maxBuffer: 8_192,
    killSignal: "SIGKILL",
    windowsHide: true,
    windowsVerbatimArguments: verbatim,
  });
}

function succeeded(result) {
  return !result.error && result.status === 0;
}

function version(result, pattern) {
  return succeeded(result)
    ? (pattern.exec(result.stdout.trim())?.[1] ?? null)
    : null;
}

function compareVersions(left, right) {
  const l = left.split(".").map(Number);
  const r = right.split(".").map(Number);
  return l[0] - r[0] || l[1] - r[1] || l[2] - r[2];
}

function tool(id, expected, actual, hint, result) {
  const fields = { id, expected, actual };
  const report = (status, code, hint) => ({ ...fields, status, code, hint });
  if (!expected)
    return report("fail", "invalid-pin", "Check the repository version pin.");
  if (actual === expected) return report("ok", "match");
  if (id === "go" && actual && compareVersions(actual, expected) < 0) {
    return report(
      "warn",
      "older-local-go",
      "Install the pinned Go, or verify the selected Go in apps/api separately. Normal auto mode may select or download it; doctor does not check that path.",
    );
  }
  const code = actual
    ? "version-mismatch"
    : result?.error?.code === "ENOENT"
      ? "missing"
      : "probe-failed";
  return report("fail", code, hint);
}

function gitCheck() {
  const git = (...args) =>
    probe("git", args, { GIT_OPTIONAL_LOCKS: "0", GIT_NO_LAZY_FETCH: "1" });
  const localBranches = Object.fromEntries(
    branches.map((branch) => [branch, null]),
  );
  const base = { id: "git", head: null, branch: null, localBranches };
  const report = (status, code, hint) => ({ ...base, status, code, hint });
  const checkout = git("rev-parse", "--show-prefix", "--is-inside-work-tree");
  if (
    !succeeded(checkout) ||
    checkout.stdout.replaceAll("\r\n", "\n") !== "\ntrue\n"
  ) {
    return report(
      "fail",
      "checkout-unavailable",
      "Use Git on PATH and an accessible Belladona worktree.",
    );
  }

  const refs = git(
    "for-each-ref",
    "--format=%(refname)",
    ...branches.map((branch) => `refs/heads/${branch}`),
  );
  const symbolic = git("symbolic-ref", "--quiet", "HEAD");
  const commit = git("rev-parse", "--verify", "--quiet", "HEAD^{commit}");
  const refsKnown = succeeded(refs) && !refs.stderr;
  if (refsKnown) {
    const names = refs.stdout.split(/\r?\n/);
    for (const branch of branches)
      localBranches[branch] = names.includes(`refs/heads/${branch}`);
  }
  if (succeeded(symbolic)) {
    const ref = symbolic.stdout.trim();
    base.branch =
      branches.find((branch) => ref === `refs/heads/${branch}`) ?? "other";
    if (succeeded(commit)) base.head = "attached";
    else if (commit.status === 1 && ref.startsWith("refs/heads/")) {
      // Test the target ref, not the symbolic HEAD file, which already exists.
      if (git("show-ref", "--exists", ref).status === 2) base.head = "unborn";
    }
  } else if (symbolic.status === 1 && succeeded(commit)) {
    base.head = "detached";
  }
  if (!base.head || !refsKnown) {
    return report(
      "fail",
      "git-probe-failed",
      "Check Git and the local checkout; unborn detection needs Git with show-ref --exists.",
    );
  }
  if (base.head === "unborn") {
    return report(
      "warn",
      "unborn-head",
      "HEAD names a branch but has no commit. See docs/branching.md for bootstrap after the authorized initial commit.",
    );
  }
  if (
    base.head === "detached" ||
    Object.values(localBranches).includes(false)
  ) {
    return report(
      "warn",
      "local-checkout-only",
      "HEAD is detached or some workflow refs are absent locally. See docs/branching.md; remote refs are not checked.",
    );
  }
  return report("ok", "local-refs-present");
}

const pnpmEnv = {
  COREPACK_ENABLE_NETWORK: "0",
  COREPACK_DEFAULT_TO_LATEST: "0",
  COREPACK_ENABLE_AUTO_PIN: "0",
  COREPACK_ENV_FILE: "0",
  npm_config_manage_package_manager_versions: "false",
  npm_config_offline: "true",
  npm_config_update_notifier: "false",
  pnpm_config_pm_on_fail: "ignore",
  CI: "true",
  // Also block Node shims from writing to disk on a Corepack cache miss.
  NODE_OPTIONS: "--permission --allow-fs-read=*",
  NODE_COMPILE_CACHE: "",
  NODE_V8_COVERAGE: "",
  NoDefaultCurrentDirectoryInExePath: "1",
};

const nodePin = read(
  ".node-version",
  (text) => bareVersion.exec(text.trim())?.[1],
);
const packagePin = new RegExp(`^pnpm@(${semver})$`);
const pnpmPin = read(
  "package.json",
  (text) => packagePin.exec(JSON.parse(text).packageManager)?.[1],
);
const goPin = read(
  "apps/api/go.mod",
  (text) => new RegExp(`^go[ \t]+(${semver})[ \t]*\r?$`, "m").exec(text)?.[1],
);
const go = probe(
  "go",
  ["version"],
  { GOTOOLCHAIN: "local", GOENV: "off", GOPROXY: "off", GOSUMDB: "off" },
  join(root, "apps/api"),
);
let pnpm = probe("pnpm", ["--version"], pnpmEnv);
if (windows && pnpm.error?.code === "ENOENT" && process.env.SystemRoot) {
  // cmd does not receive any user-supplied arguments or configuration values.
  pnpm = probe(
    join(process.env.SystemRoot, "System32", "cmd.exe"),
    ["/d", "/s", "/c", '"pnpm.cmd --version"'],
    pnpmEnv,
    root,
    true,
  );
}

const checks = [
  tool(
    "node",
    nodePin,
    bareVersion.exec(process.versions.node)?.[1] ?? null,
    "Use the Node version from .node-version.",
  ),
  tool(
    "pnpm",
    pnpmPin,
    version(pnpm, bareVersion),
    "Make the pinned pnpm available on PATH or in the local Corepack cache.",
    pnpm,
  ),
  tool(
    "go",
    goPin,
    version(go, goVersion),
    "Use a Go installation on PATH matching apps/api/go.mod.",
    go,
  ),
  gitCheck(),
];
const ready = checks.every(({ status }) => status !== "fail");
if (args.length) {
  console.log(JSON.stringify({ schemaVersion: 1, ready, checks }, null, 2));
} else {
  for (const check of checks) {
    const { id, status, code, hint } = check;
    console.log(`${status.toUpperCase()} ${id}: ${code}`);
    if (id === "git") {
      const branch = check.branch ? ` (${check.branch})` : "";
      console.log(`  HEAD: ${check.head ?? "unknown"}${branch}`);
      for (const [name, value] of Object.entries(check.localBranches)) {
        console.log(`  ${name}: ${value ?? "unknown"}`);
      }
    } else {
      console.log(
        `  Found ${check.actual ?? "unknown"}; expected ${check.expected ?? "unknown"}`,
      );
    }
    if (hint) console.log(`  ${hint}`);
  }
  console.log(
    ready
      ? "Preflight passed; see any warnings above."
      : "Preflight failed; see remediation above.",
  );
}
process.exitCode = ready ? 0 : 1;
