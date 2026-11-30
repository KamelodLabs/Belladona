import { spawnSync } from "node:child_process";

const usage = "Usage: node scripts/affected.mjs --base <ref> [--json]";
const fullCheck = "pnpm verify";
const appChecks = {
  web: ["lint", "check-types", "test", "build"],
  api: ["lint", "test", "build"],
};
const env = {
  ...process.env,
  GIT_OPTIONAL_LOCKS: "0",
  GIT_NO_LAZY_FETCH: "1",
  GIT_ALLOW_PROTOCOL: "",
};
const utf8 = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
const oidLine = /^([0-9a-f]{40}|[0-9a-f]{64})\r?\n$/;

class Uncertain extends Error {}

function parseArgs(args) {
  let base;
  let json = false;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--json" && !json) {
      json = true;
    } else if (args[i] === "--base" && base === undefined) {
      base = args[++i];
      if (!base || base.startsWith("-")) return null;
    } else {
      return null;
    }
  }
  return base === undefined ? null : { base, json };
}

function git(args, { expectedFailure, input } = {}) {
  const result = spawnSync(
    "git",
    ["-c", "core.fsmonitor=false", "-c", "core.untrackedCache=false", ...args],
    {
      env,
      input,
      timeout: 10_000,
      maxBuffer: 16 * 1024 * 1024,
      windowsHide: true,
    },
  );
  if (result.error || result.signal) throw new Uncertain("git-failed");
  if (expectedFailure !== undefined && result.status === expectedFailure)
    return null;
  if (result.status !== 0 || result.stderr.length)
    throw new Uncertain("git-failed");
  return result.stdout;
}

function resolveCommit(ref, reason) {
  const output = git(
    ["rev-parse", "--verify", "--end-of-options", `${ref}^{commit}`],
    { expectedFailure: 128 },
  );
  const oid = output?.toString().match(oidLine)?.[1];
  if (!oid) throw new Uncertain(reason);
  return oid;
}

function nulRecords(output) {
  if (!output.length) return [];
  let text;
  try {
    text = utf8.decode(output);
  } catch {
    throw new Uncertain("non-utf8-path");
  }
  const records = text.split("\0");
  if (records.pop() !== "" || records.includes(""))
    throw new Uncertain("git-output-invalid");
  return records;
}

function changes({ headCommit, mergeBase }) {
  // These entries can hide worktree changes or require inspecting another repo.
  const entries = nulRecords(git(["ls-files", "-v", "--stage", "-z"]));
  if (
    entries.some(
      (entry) => !/^H (?:100644|100755|120000) [0-9a-f]+ 0\t/.test(entry),
    )
  ) {
    throw new Uncertain("unsupported-index-state");
  }
  // Worktree comparisons can invoke an external clean filter for racy index entries.
  if (entries.length) {
    const input = entries
      .map((entry) => `${entry.slice(entry.indexOf("\t") + 1)}\0`)
      .join("");
    const attrs = nulRecords(
      git(["check-attr", "--all", "-z", "--stdin"], { input }),
    );
    if (
      attrs.length % 3 !== 0 ||
      attrs.some((value, i) => i % 3 === 1 && value === "filter")
    ) {
      throw new Uncertain("unsupported-filter-state");
    }
  }

  // Union the layers: a later worktree edit can cancel a staged or committed edit.
  const options = [
    "--name-only",
    "-z",
    "--no-renames",
    "--no-ext-diff",
    "--no-textconv",
  ];
  const queries = [
    [
      "diff-tree",
      "-r",
      ...options,
      "--ignore-submodules=none",
      mergeBase,
      headCommit,
      "--",
    ],
    [
      "diff-index",
      "--cached",
      ...options,
      "--ignore-submodules=none",
      headCommit,
      "--",
    ],
    ["diff-files", ...options, "--ignore-submodules=all", "--"],
    ["ls-files", "--others", "--exclude-standard", "-z", "--"],
  ];
  return [...new Set(queries.flatMap((args) => nulRecords(git(args))))].sort();
}

function scope(path) {
  if (
    path.endsWith("/") ||
    /(?:^|\/)(?:package\.json|\.gitattributes|\.gitignore|\.gitmodules)$/.test(
      path,
    )
  ) {
    return "root-or-unknown";
  }
  if (path.startsWith("apps/web/")) return "web";
  if (path.startsWith("apps/api/")) return "api";
  if (path.startsWith("docs/")) return "docs";
  return "root-or-unknown";
}

function inspect(base) {
  const report = {
    schemaVersion: 1,
    status: "full",
    reason: null,
    baseCommit: null,
    headCommit: null,
    mergeBase: null,
    paths: null,
    scopes: null,
    commands: [fullCheck],
  };
  try {
    // A Git environment override can make root checks read another repo or index.
    if (
      Object.keys(env).some((key) =>
        /^GIT_(DIR|WORK_TREE|COMMON_DIR|INDEX_FILE|NAMESPACE|OBJECT_DIRECTORY|ALTERNATE_OBJECT_DIRECTORIES)$/i.test(
          key,
        ),
      )
    ) {
      throw new Uncertain("git-context-override");
    }
    if (
      !/^true\r?\n\r?\n$/.test(
        git(["rev-parse", "--is-inside-work-tree", "--show-prefix"]).toString(),
      )
    ) {
      throw new Uncertain("not-worktree-root");
    }
    report.headCommit = resolveCommit("HEAD", "head-unresolved");
    report.baseCommit = resolveCommit(base, "base-unresolved");
    const merge = git(
      ["merge-base", "--all", report.baseCommit, report.headCommit],
      { expectedFailure: 1 },
    );
    report.mergeBase = merge?.toString().match(oidLine)?.[1] ?? null;
    if (!report.mergeBase) throw new Uncertain("no-unique-merge-base");
    report.paths = changes(report);
    report.scopes = [...new Set(report.paths.map(scope))].sort();
    if (report.scopes.includes("root-or-unknown"))
      throw new Uncertain("root-or-unknown-path");

    const commands = Object.entries(appChecks).flatMap(([app, tasks]) =>
      report.scopes.includes(app)
        ? tasks.map((task) => `pnpm --filter @belladona/${app} run ${task}`)
        : [],
    );
    if (report.paths.length === 0) {
      Object.assign(report, {
        status: "clean",
        reason: "no-changes",
        commands: [],
      });
    } else if (commands.length === 0) {
      Object.assign(report, { status: "targeted", reason: "docs-only" });
    } else {
      Object.assign(report, {
        status: "targeted",
        reason: "app-changes",
        commands,
      });
    }
  } catch (error) {
    if (!(error instanceof Uncertain)) throw error;
    report.reason = error.message;
  }
  return report;
}

const args = parseArgs(process.argv.slice(2));
if (!args) {
  console.error(usage);
  process.exitCode = 2;
} else {
  const report = inspect(args.base);
  if (args.json) {
    console.log(JSON.stringify(report));
  } else {
    console.log(
      `Affected: ${report.status} (${report.reason}). Advisory only; CI is unchanged.`,
    );
    if (report.status === "clean") console.log("No changes detected.");
    for (const command of report.commands) console.log(`Suggested: ${command}`);
  }
  process.exitCode = report.status === "full" ? 1 : 0;
}
