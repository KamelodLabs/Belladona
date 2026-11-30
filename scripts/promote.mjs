import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const usage = `Usage:
  node scripts/promote.mjs status [--json]
  node scripts/promote.mjs start <staging|main> [--name <slug>] [--yes] [--watch] [--json]
  node scripts/promote.mjs --help

status reports refs, ancestry, and open promotion PRs without fetching.
start builds a candidate from the frozen destination tip and merges the frozen
source tip. It is a dry run unless --yes is given; --yes fetches, creates,
pushes, and opens the pull request. It never merges, approves, or force-pushes.`;

const slugPattern = /^[a-z0-9][a-z0-9._-]{0,40}$/;
const branchNames = ["dev", "staging", "main"];
const env = {
  ...process.env,
  GIT_OPTIONAL_LOCKS: "0",
  GIT_TERMINAL_PROMPT: "0",
};
const utf8 = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });

class Failure extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

function fail(code, message) {
  throw new Failure(code, message);
}

export const validateName = (name) =>
  typeof name === "string" && slugPattern.test(name);

function stamp(now) {
  const pad = (value) => String(value).padStart(2, "0");
  return [
    now.getUTCFullYear(),
    pad(now.getUTCMonth() + 1),
    pad(now.getUTCDate()),
    pad(now.getUTCHours()),
    pad(now.getUTCMinutes()),
    pad(now.getUTCSeconds()),
  ].join("");
}

export function candidateBranchName(destination, name, now = new Date()) {
  return `promote/${name ?? `${destination}-${stamp(now)}`}`;
}

export function treeMatches(leftTree, rightTree) {
  return (
    typeof leftTree === "string" &&
    leftTree.length > 0 &&
    leftTree === rightTree
  );
}

export function parseArgs(argv) {
  if (argv.length === 1 && (argv[0] === "--help" || argv[0] === "-h"))
    return { help: true };
  const [command, ...rest] = argv;
  if (command === "status") {
    if (rest.some((arg) => arg !== "--json") || rest.length > 1) return null;
    return { command: "status", json: rest.length === 1 };
  }
  if (command !== "start") return null;
  const options = {
    command: "start",
    destination: null,
    name: null,
    yes: false,
    watch: false,
    json: false,
  };
  for (let i = 0; i < rest.length; i++) {
    const arg = rest[i];
    if (arg === "--json" && !options.json) options.json = true;
    else if (arg === "--yes" && !options.yes) options.yes = true;
    else if (arg === "--watch" && !options.watch) options.watch = true;
    else if (arg === "--name" && options.name === null) {
      const name = rest[++i];
      if (!name || name.startsWith("-") || !validateName(name)) return null;
      options.name = name;
    } else if (
      (arg === "staging" || arg === "main") &&
      options.destination === null
    )
      options.destination = arg;
    else return null;
  }
  return options.destination === null ? null : options;
}

function run(command, args, timeout = 120_000) {
  const result = spawnSync(command, args, {
    cwd: process.cwd(),
    env,
    timeout,
    maxBuffer: 32 * 1024 * 1024,
    windowsHide: true,
    encoding: "buffer",
  });
  if (result.error || result.signal)
    fail(
      `${command}-failed`,
      `${command} ${args[0]} could not run: ${result.error?.message ?? result.signal}`,
    );
  return {
    status: result.status,
    out: utf8.decode(result.stdout),
    err: utf8.decode(result.stderr),
  };
}

const git = (args, timeout) => run("git", args, timeout);
const detail = (result) => result.err.trim() || `exit ${result.status}`;

function gitOut(args, timeout) {
  const result = git(args, timeout);
  if (result.status !== 0)
    fail("git-failed", `git ${args[0]} failed: ${detail(result)}`);
  return result.out.trim();
}

function resolveCommit(ref) {
  const result = git([
    "rev-parse",
    "--verify",
    "--quiet",
    "--end-of-options",
    `${ref}^{commit}`,
  ]);
  if (result.status === 0) return result.out.trim() || null;
  if (result.status === 1) return null;
  fail("git-failed", `git rev-parse failed: ${detail(result)}`);
}

function isAncestor(ancestor, descendant) {
  const result = git(["merge-base", "--is-ancestor", ancestor, descendant]);
  if (result.status === 0) return true;
  if (result.status === 1) return false;
  fail("git-failed", `git merge-base failed: ${detail(result)}`);
}

const ancestry = (left, right) =>
  left && right ? isAncestor(left, right) : null;

function refExists(ref) {
  const result = git(["show-ref", "--verify", "--quiet", ref]);
  if (result.status === 0) return true;
  if (result.status === 1) return false;
  fail("git-failed", `git show-ref failed: ${detail(result)}`);
}

function gh(args, timeout = 60_000) {
  const result = run("gh", args, timeout);
  if (result.status !== 0)
    fail("gh-failed", `gh ${args[0]} failed: ${detail(result)}`);
  return result.out;
}

function say(json, text) {
  if (text) (json ? console.error : console.log)(text);
}

function statusCommand() {
  const refs = {};
  for (const branch of branchNames)
    refs[branch] = {
      local: resolveCommit(`refs/heads/${branch}`),
      remote: resolveCommit(`refs/remotes/origin/${branch}`),
    };
  const pair = (left, right) => {
    const remote = ancestry(refs[left].remote, refs[right].remote);
    return remote === null
      ? ancestry(refs[left].local, refs[right].local)
      : remote;
  };
  const report = {
    schemaVersion: 1,
    ok: true,
    command: "status",
    fetched: false,
    refs,
    ancestry: {
      devAncestorOfStaging: pair("dev", "staging"),
      stagingAncestorOfMain: pair("staging", "main"),
    },
    pullRequests: { staging: [], main: [] },
  };
  const errors = [];
  for (const base of ["staging", "main"]) {
    try {
      report.pullRequests[base] = JSON.parse(
        gh([
          "pr",
          "list",
          "--base",
          base,
          "--state",
          "open",
          "--json",
          "number,title,headRefName,baseRefName,isDraft",
        ]),
      );
    } catch (error) {
      errors.push({ code: error.code ?? "gh-failed", message: error.message });
    }
  }
  if (errors.length) Object.assign(report, { ok: false, errors });
  return report;
}

function attachedBranch() {
  const result = git(["symbolic-ref", "--quiet", "--short", "HEAD"]);
  if (result.status === 0) return result.out.trim();
  if (result.status === 1) return null;
  fail("git-failed", `git symbolic-ref failed: ${detail(result)}`);
}

function prBody(report, source, destination) {
  const match =
    report.treeMatch === null
      ? "not compared (destination is not an ancestor of source)"
      : String(report.treeMatch);
  return [
    `Promotion of \`${report.source.ref}\` (${report.source.sha}) to \`${report.destination.ref}\` (${report.destination.sha}).`,
    "",
    `- Candidate: \`${report.branch}\` at \`${report.candidateSha}\``,
    `- Source tree: \`${report.sourceTree}\``,
    `- Candidate tree: \`${report.candidateTree}\``,
    `- Tree match: ${match}`,
    `- Diverged: ${report.diverged}`,
    "",
    "Commands run:",
    "",
    ...report.commands.map((command) => `- \`${command}\``),
    "",
    "Review the combined diff against the destination.",
    "Required checks: **Web checks** and **Go checks**.",
    "Merge with a **merge commit**; never squash or rebase.",
    `If \`${destination}\` advances, rebuild the candidate and re-review; do not merge a stale candidate.`,
    `Source \`${source}\`, destination \`${destination}\`.`,
  ].join("\n");
}

function startCommand(options) {
  const { destination, yes, json } = options;
  const source = destination === "main" ? "staging" : "dev";
  const report = {
    schemaVersion: 1,
    ok: false,
    command: "start",
    mode: yes ? "execute" : "dry-run",
    fetched: false,
    source: { ref: `origin/${source}`, sha: null },
    destination: { ref: `origin/${destination}`, sha: null },
    destinationAncestorOfSource: null,
    diverged: null,
    branch: null,
    sourceTree: null,
    candidateSha: null,
    candidateTree: null,
    treeMatch: null,
    pr: null,
    prUrl: null,
    watched: null,
    commands: [],
    notes: [],
  };
  let onCandidate = false;
  let dropOnFailure = false;
  const restore = () => {
    const { originalBranch, originalSha } = report;
    try {
      gitOut(
        originalBranch
          ? ["switch", originalBranch]
          : ["switch", "--detach", originalSha],
      );
      report.commands.push(`git switch ${originalBranch ?? originalSha}`);
    } catch (error) {
      report.notes.push(
        `Could not restore ${originalBranch ?? originalSha}: ${error.message}`,
      );
    }
  };
  try {
    const status = git(["status", "--porcelain"]);
    if (status.status !== 0)
      fail("git-failed", `git status failed: ${detail(status)}`);
    if (status.out.trim())
      fail(
        "dirty-worktree",
        "Working tree is not clean. Commit or stash changes before promoting.",
      );
    const auth = run("gh", ["auth", "status"]);
    if (auth.status !== 0)
      fail("gh-auth-failed", "gh auth status failed; run gh auth login first.");
    if (yes) {
      const fetched = git(["fetch", "origin"], 300_000);
      if (fetched.status !== 0)
        fail("git-failed", `git fetch failed: ${detail(fetched)}`);
      report.fetched = true;
      report.commands.push("git fetch origin");
    } else {
      report.notes.push("refs may be stale; run git fetch");
      say(json, "refs may be stale; run git fetch");
    }
    const sourceSha = resolveCommit(`refs/remotes/origin/${source}`);
    const destSha = resolveCommit(`refs/remotes/origin/${destination}`);
    if (!sourceSha)
      fail("missing-ref", `Missing origin/${source}; run git fetch.`);
    if (!destSha)
      fail("missing-ref", `Missing origin/${destination}; run git fetch.`);
    report.source.sha = sourceSha;
    report.destination.sha = destSha;
    const destAncestor = isAncestor(destSha, sourceSha);
    report.destinationAncestorOfSource = destAncestor;
    report.diverged = !destAncestor;
    if (destination === "main" && !destAncestor)
      fail(
        "main-not-ancestor",
        "origin/main is not an ancestor of origin/staging. Sync main back into staging by reviewed merge PR first (docs/branching.md), then retry; this is what guarantees the release tree.",
      );
    const branch = candidateBranchName(destination, options.name, new Date());
    report.branch = branch;
    const localExists = refExists(`refs/heads/${branch}`);
    const remote = git([
      "ls-remote",
      "--heads",
      "origin",
      `refs/heads/${branch}`,
    ]);
    if (remote.status !== 0)
      fail("git-failed", `git ls-remote failed: ${detail(remote)}`);
    if (localExists || remote.out.trim())
      fail(
        "branch-exists",
        `${branch} already exists ${localExists ? "locally" : "on origin"}; choose another --name.`,
      );
    report.sourceTree = gitOut(["rev-parse", `${sourceSha}^{tree}`]);
    if (!yes) {
      if (options.watch)
        report.notes.push("--watch runs only with --yes; skipped in dry-run.");
      report.ok = true;
      return report;
    }
    report.originalBranch = attachedBranch();
    report.originalSha = gitOut(["rev-parse", "HEAD"]);
    const switched = git(["switch", "-c", branch, destSha]);
    report.commands.push(`git switch -c ${branch} ${destSha}`);
    if (switched.status !== 0)
      fail("git-failed", `Could not create ${branch}: ${detail(switched)}`);
    onCandidate = true;
    const merge = git(["merge", "--no-ff", "--no-edit", sourceSha]);
    report.commands.push(`git merge --no-ff ${sourceSha}`);
    if (merge.status !== 0) {
      const conflicts = git(["diff", "--name-only", "--diff-filter=U"])
        .out.trim()
        .split(/\r?\n/)
        .filter(Boolean);
      git(["merge", "--abort"]);
      dropOnFailure = true;
      const paths = conflicts.length
        ? ` Conflicting paths: ${conflicts.join(", ")}.`
        : "";
      fail(
        "merge-failed",
        `Merging origin/${source} into ${branch} failed.${paths} The merge was aborted; nothing was pushed.`,
      );
    }
    report.candidateSha = gitOut(["rev-parse", "HEAD"]);
    report.candidateTree = gitOut(["rev-parse", "HEAD^{tree}"]);
    if (destAncestor) {
      report.treeMatch = treeMatches(report.candidateTree, report.sourceTree);
      if (!report.treeMatch) {
        dropOnFailure = true;
        fail(
          "tree-mismatch",
          `Candidate tree ${report.candidateTree} does not match source tree ${report.sourceTree}. Aborted before pushing.`,
        );
      }
    }
    const pushed = git(["push", "-u", "origin", branch], 300_000);
    report.commands.push(`git push -u origin ${branch}`);
    if (pushed.status !== 0) {
      report.notes.push(
        `Local branch ${branch} kept for inspection; the push did not complete.`,
      );
      fail("push-failed", `git push failed: ${detail(pushed)}`);
    }
    restore();
    onCandidate = false;
    const title = `promote: ${source} to ${destination} (${report.candidateSha.slice(0, 7)})`;
    const created = run("gh", [
      "pr",
      "create",
      "--base",
      destination,
      "--head",
      branch,
      "--title",
      title,
      "--body",
      prBody(report, source, destination),
    ]);
    report.commands.push(`gh pr create --base ${destination} --head ${branch}`);
    if (created.status !== 0) {
      report.notes.push(
        `Remote branch ${branch} exists; create the PR manually after fixing the error.`,
      );
      fail("pr-failed", `gh pr create failed: ${detail(created)}`);
    }
    report.prUrl =
      created.out.trim().split(/\r?\n/).filter(Boolean).at(-1) ?? null;
    const number = Number(report.prUrl?.match(/\/pull\/(\d+)/)?.[1]);
    report.pr = {
      number: Number.isInteger(number) ? number : null,
      url: report.prUrl,
    };
    if (options.watch) {
      if (!report.pr.number)
        fail(
          "pr-unknown",
          "Cannot watch checks because the PR number is unknown.",
        );
      const checks = run(
        "gh",
        ["pr", "checks", String(report.pr.number), "--watch", "--fail-fast"],
        900_000,
      );
      say(
        json,
        [checks.out.trim(), checks.err.trim()].filter(Boolean).join("\n"),
      );
      report.watched = { ok: checks.status === 0 };
      if (checks.status !== 0)
        fail(
          "checks-failed",
          `gh pr checks reported a failure: ${detail(checks)}`,
        );
    }
    report.ok = true;
  } catch (error) {
    if (onCandidate) restore();
    if (dropOnFailure)
      try {
        gitOut(["branch", "-D", report.branch]);
        report.notes.push(`Deleted local branch ${report.branch}.`);
      } catch (cleanup) {
        report.notes.push(
          `Could not delete local branch ${report.branch}: ${cleanup.message}`,
        );
      }
    Object.assign(report, {
      ok: false,
      error: { code: error.code ?? "failure", message: error.message },
    });
  }
  return report;
}

function fact(value) {
  return value === null ? "unknown" : value ? "yes" : "no";
}

const short = (sha) => (sha ? sha.slice(0, 12) : "missing");

function printReport(report) {
  if (report.command === "status") {
    console.log("Promotion status (read-only; no fetch)");
    for (const branch of branchNames) {
      const { local, remote } = report.refs[branch];
      console.log(`${branch}: local ${short(local)} | origin ${short(remote)}`);
    }
    console.log(
      `dev ancestor of staging: ${fact(report.ancestry.devAncestorOfStaging)}`,
    );
    console.log(
      `staging ancestor of main: ${fact(report.ancestry.stagingAncestorOfMain)}`,
    );
    for (const base of ["staging", "main"]) {
      const list = report.pullRequests[base];
      console.log(`Open PRs into ${base}: ${list.length}`);
      for (const pr of list)
        console.log(
          `  #${pr.number} ${pr.title} (${pr.headRefName} to ${pr.baseRefName})`,
        );
    }
    for (const error of report.errors ?? [])
      console.log(`Error: ${error.message}`);
    return;
  }
  console.log(`Mode: ${report.mode} (fetched: ${report.fetched})`);
  console.log(
    `Source: ${report.source.ref} ${short(report.source.sha)} | destination: ${report.destination.ref} ${short(report.destination.sha)}`,
  );
  console.log(
    `Destination ancestor of source: ${fact(report.destinationAncestorOfSource)} | diverged: ${fact(report.diverged)}`,
  );
  if (report.branch) console.log(`Candidate branch: ${report.branch}`);
  if (report.sourceTree) console.log(`Source tree: ${report.sourceTree}`);
  if (report.candidateTree)
    console.log(`Candidate tree: ${report.candidateTree}`);
  if (report.treeMatch !== null) console.log(`Tree match: ${report.treeMatch}`);
  if (report.prUrl) console.log(`Pull request: ${report.prUrl}`);
  for (const note of report.notes) console.log(`Note: ${note}`);
  if (report.error) console.log(`Refused: ${report.error.message}`);
  else if (report.mode === "dry-run")
    console.log(
      "Dry run only. Re-run with --yes to fetch, build, push, and open the PR.",
    );
  else if (report.prUrl)
    console.log("Pull request opened for review. This command does not merge.");
}

function main() {
  const options = parseArgs(process.argv.slice(2));
  if (!options) {
    console.error(usage);
    process.exitCode = 2;
    return;
  }
  if (options.help) {
    console.log(usage);
    return;
  }
  let report;
  try {
    report =
      options.command === "status"
        ? statusCommand(options)
        : startCommand(options);
  } catch (error) {
    report = {
      schemaVersion: 1,
      ok: false,
      command: options.command,
      error: { code: error.code ?? "failure", message: error.message },
    };
  }
  if (options.json) process.stdout.write(`${JSON.stringify(report)}\n`);
  else printReport(report);
  process.exitCode = report.ok ? 0 : 1;
}

if (
  process.argv[1] &&
  pathToFileURL(resolve(process.argv[1])).href === import.meta.url
)
  main();
