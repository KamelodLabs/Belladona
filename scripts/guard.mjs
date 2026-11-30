import { spawnSync } from "node:child_process";
import { lstatSync, readFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const usage = `Usage: node scripts/guard.mjs <mode> [--json]

Modes:
  --staged                 Scan staged additions and modifications.
  --diff [--base <ref>]    Scan changes against <ref> and untracked files
                           (default base origin/dev).
  --json                   Print one schemaVersion 1 JSON report.
  --help                   Show this message.`;

const maxBytes = 1024 * 1024;
const generatedPath =
  /(?:^|\/)(?:node_modules|\.next|\.turbo|\.expo|\.cache|\.dev|\.atl|\.codegraph|coverage|dist|bin)(?:\/|$)|\.(?:tsbuildinfo|exe|log)$/i;
const rejectedLockfile =
  /^(?:package-lock\.json|yarn\.lock|bun\.lockb?|npm-shrinkwrap\.json|deno\.lock)$/i;
const secretPatterns = [
  ["private-key", /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ["aws-access-key", /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/],
  [
    "github-token",
    /\b(?:(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{22,})\b/,
  ],
  ["slack-token", /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/],
  ["openai-key", /\bsk-[A-Za-z0-9_-]{20,}\b/],
  ["google-api-key", /\bAIza[0-9A-Za-z_-]{35}\b/],
];
const utf8 = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
const issue = (type, path, detail) => ({ type, path, detail });
const normalize = (path) => path.replaceAll("\\", "/").replace(/^\.\//, "");
const lower = (value) => value.toLowerCase();
const gitArgs =
  "--no-optional-locks -c core.fsmonitor=false -c core.untrackedCache=false".split(
    " ",
  );

export const isGenerated = (relPath) => generatedPath.test(normalize(relPath));

export function checkPath(relPath) {
  const path = normalize(relPath);
  const name = lower(basename(path));
  const issues = [];
  const flag = (type, detail) => issues.push(issue(type, path, detail));
  if (/^\.env(?:\..+)?$/.test(name) && name !== ".env.example")
    flag("env-file", "Do not commit environment files; use .env.example.");
  if (isGenerated(path))
    flag("generated-path", "Do not commit generated or local tool output.");
  const nested = name === "pnpm-lock.yaml" && lower(path) !== "pnpm-lock.yaml";
  if (nested || rejectedLockfile.test(name))
    flag("lockfile", "Use only the root pnpm-lock.yaml.");
  return issues;
}

export function checkContent(relPath, text) {
  const path = normalize(relPath);
  if (lower(basename(path)) === ".env.example") return [];
  const issues = [];
  const flag = (detail) => issues.push(issue("secret", path, detail));
  for (const [kind, pattern] of secretPatterns) {
    const match = pattern.exec(text);
    if (match) {
      const line = text.slice(0, match.index).split(/\r?\n/).length;
      flag(`${kind} secret at line ${line}; rotate the credential.`);
    }
  }
  return issues;
}

function git(args, cwd) {
  const result = spawnSync("git", [...gitArgs, ...args], {
    cwd,
    env: { ...process.env, GIT_NO_LAZY_FETCH: "1", GIT_ALLOW_PROTOCOL: "" },
    timeout: 10_000,
    maxBuffer: 16 * 1024 * 1024,
    windowsHide: true,
  });
  if (result.error || result.status !== 0) {
    const detail =
      result.error?.message ||
      result.stderr?.toString("utf8").trim() ||
      `exit ${result.status ?? result.signal}`;
    throw new Error(`git ${args[0]} failed: ${detail}`);
  }
  return utf8.decode(result.stdout);
}

function records(output) {
  const parts = output.split("\0");
  if (parts.pop() !== "") throw new Error("Invalid NUL-delimited Git output.");
  return parts;
}

function changedEntries(args, cwd) {
  const parts = records(git(args, cwd));
  const entries = [];
  for (let i = 0; i < parts.length;) {
    const status = parts[i++];
    if (!/^[A-Z]/.test(status)) throw new Error("Invalid Git status record.");
    if (status[0] === "R" || status[0] === "C") {
      const from = parts[i++];
      const to = parts[i++];
      if (!from || !to) throw new Error("Invalid Git rename record.");
      entries.push({ status: status[0], path: to });
    } else {
      const path = parts[i++];
      if (!path) throw new Error("Invalid Git path record.");
      entries.push({ status: status[0], path });
    }
  }
  return entries;
}

function collect(options, cwd) {
  const diff = "diff --name-status -z --no-ext-diff --no-textconv".split(" ");
  if (options.mode === "staged")
    return changedEntries([...diff, "--cached", "--"], cwd);
  const changed = changedEntries([...diff, options.base, "--"], cwd);
  const untracked = records(
    git(["ls-files", "--others", "--exclude-standard", "-z", "--"], cwd),
  );
  return [...changed, ...untracked.map((path) => ({ status: "A", path }))];
}

function scan(entries, root) {
  const issues = [];
  const seen = new Set();
  for (const entry of entries) {
    if (entry.status === "D") continue;
    const path = normalize(entry.path);
    const key = process.platform === "win32" ? lower(path) : path;
    if (seen.has(key)) continue;
    seen.add(key);
    issues.push(...checkPath(path));
    const flag = (type, detail) => issues.push(issue(type, path, detail));
    const file = join(root, ...path.split("/"));
    let stat;
    let text;
    try {
      stat = lstatSync(file);
      if (stat.isFile() && stat.size <= maxBytes)
        text = readFileSync(file, "utf8");
    } catch (error) {
      flag(
        "unreadable",
        `Cannot read the working-tree file: ${error.code ?? error.message}.`,
      );
      continue;
    }
    if (!stat.isFile())
      flag("unreadable", "Expected a regular working-tree file.");
    else if (stat.size > maxBytes)
      flag("large-file", `${stat.size} bytes exceeds the 1 MiB limit.`);
    else issues.push(...checkContent(path, text));
  }
  return issues;
}

function parseArgs(args) {
  let mode;
  let base;
  let json = false;
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === "--json" && !json) json = true;
    else if ((arg === "--staged" || arg === "--diff") && !mode)
      mode = arg.slice(2);
    else if (arg === "--base" && base === undefined && mode !== "staged") {
      base = args[++i];
      if (!base || base.startsWith("-")) return null;
    } else if (arg === "--help" && args.length === 1) return { help: true };
    else return null;
  }
  if (!mode || (mode === "staged" && base !== undefined)) return null;
  if (mode === "diff" && base === undefined) base = "origin/dev";
  return { mode, base: mode === "diff" ? base : null, json };
}

function main() {
  const options = parseArgs(process.argv.slice(2));
  if (!options) {
    console.error(usage);
    process.exitCode = 2;
    return;
  }
  if (options.help) return console.log(usage);
  let issues;
  try {
    const root = git(["rev-parse", "--show-toplevel"], process.cwd()).trim();
    issues = scan(collect(options, root), root);
  } catch (error) {
    issues = [issue("check-failed", ".", error.message)];
  }
  const report = {
    schemaVersion: 1,
    ok: issues.length === 0,
    mode: options.mode,
    base: options.base,
    issues,
  };
  if (options.json) console.log(JSON.stringify(report));
  else {
    for (const { path, type, detail } of issues)
      console.log(`${path}: ${type}: ${detail}`);
    console.log(
      report.ok
        ? `Guard passed (${report.mode}).`
        : `Guard found ${issues.length} issue${issues.length === 1 ? "" : "s"}.`,
    );
  }
  process.exitCode = report.ok ? 0 : 1;
}

if (
  process.argv[1] &&
  pathToFileURL(resolve(process.argv[1])).href === import.meta.url
)
  main();
