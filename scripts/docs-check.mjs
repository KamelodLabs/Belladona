import { spawnSync } from "node:child_process";
import { lstatSync, readFileSync } from "node:fs";
import { join, posix } from "node:path";

const utf8 = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
const requiredFiles = [
  "AGENTS.md",
  "docs/README.md",
  "package.json",
  "pnpm-lock.yaml",
];
const adapters = [
  "CLAUDE.md",
  "GEMINI.md",
  ".github/copilot-instructions.md",
  ".cursor/rules/agents.mdc",
];
const adapterPaths = new Set(adapters);
const lockfile =
  /^(?:pnpm-lock\.yaml|package-lock\.json|npm-shrinkwrap\.json|yarn\.lock|bun\.lockb?|deno\.lock)$/i;
const pnpmCommands = new Set(["install", "exec", "dlx"]);
const workspaces = new Map([
  ["@belladona/web", "apps/web/package.json"],
  ["@belladona/api", "apps/api/package.json"],
]);

function git(...args) {
  const result = spawnSync(
    "git",
    [
      "--no-optional-locks",
      "-c",
      "core.fsmonitor=false",
      "-c",
      "core.untrackedCache=false",
      ...args,
    ],
    {
      env: { ...process.env, GIT_NO_LAZY_FETCH: "1", GIT_ALLOW_PROTOCOL: "" },
      timeout: 10_000,
      maxBuffer: 16 * 1024 * 1024,
      windowsHide: true,
    },
  );
  if (result.error || result.status !== 0 || result.stderr.length) {
    const detail =
      result.error?.message ||
      result.stderr?.toString().trim() ||
      `exit ${result.status ?? result.signal}`;
    throw new Error(`git ${args[0]} failed: ${detail}`);
  }
  return utf8.decode(result.stdout);
}

function inventory() {
  if (
    Object.keys(process.env).some((name) =>
      /^GIT_(DIR|COMMON_DIR|WORK_TREE|INDEX_FILE)$/i.test(name),
    )
  ) {
    throw new Error(
      "Unset Git directory, worktree and index overrides before running this check.",
    );
  }
  if (
    !/^true\r?\n\r?\n$/.test(
      git("rev-parse", "--is-inside-work-tree", "--show-prefix"),
    )
  ) {
    throw new Error("Run from the root of the Git worktree.");
  }
  const output = git(
    "ls-files",
    "-z",
    "--cached",
    "--others",
    "--exclude-standard",
    "--",
  );
  const paths = output.split("\0");
  if (paths.pop() || paths.includes(""))
    throw new Error("Invalid NUL-delimited Git inventory.");
  // Git reports untracked embedded repositories as opaque entries ending in '/'.
  return [...new Set(paths)].filter((path) => !path.endsWith("/")).sort();
}

// Resolve a slash-separated path without asking the filesystem about any escape.
function localPath(directory, path, kind) {
  const parts = path.startsWith("/") || !directory ? [] : directory.split("/");
  for (const part of path.split("/")) {
    if (!part || part === ".") continue;
    if (part === "..") {
      if (!parts.length) throw new Error("Path leaves the worktree.");
      if (kind?.(parts.join("/")) === "symlink") {
        throw new Error("Path traverses a symlink before '..'.");
      }
      parts.pop();
    } else {
      if (
        /[\\:\0]/.test(part) ||
        /^\.git(?:$|[. ~])/i.test(part) ||
        (process.platform === "win32" && /[. ]$/.test(part))
      ) {
        throw new Error("Path uses an unsafe filesystem name.");
      }
      parts.push(part);
    }
  }
  return parts.join("/");
}

function pathInspector(root) {
  const cache = new Map([["", "directory"]]);
  return function kind(path) {
    if (cache.has(path)) return cache.get(path);
    if (localPath("", path) !== path)
      throw new Error("Non-canonical inventory path.");
    const parent = path.includes("/") ? posix.dirname(path) : "";
    let result = kind(parent);
    if (result === "directory") {
      try {
        const stat = lstatSync(join(root, path));
        result = stat.isSymbolicLink()
          ? "symlink"
          : stat.isDirectory()
            ? "directory"
            : stat.isFile()
              ? "file"
              : "other";
      } catch (error) {
        if (error.code !== "ENOENT" && error.code !== "ENOTDIR") throw error;
        result = "missing";
      }
    } else if (result !== "symlink") {
      result = "missing";
    }
    cache.set(path, result);
    return result;
  };
}

// One-line inline links/images and reference definitions. Skip inline code as
// a unit, but allow it inside a link label. This is not a full Markdown parser.
const inline =
  /(?<!\\)\[[^\]\n]*\]\(\s*(?:<([^<>]*)>|((?:[^\s()<>]|\([^\s()]*\))*))(?:\s+(?:"[^"]*"|'[^']*'|\([^)]*\)))?\s*\)|(?<!`)(`+)(?!`)(.+?)(?<!`)\3(?!`)/g;
const definition = /^ {0,3}\[[^\]]+\]:\s*(?:<([^<>]+)>|([^\s<>]+))/;

function scanMarkdown(text, { link, command }) {
  let fence;
  let comment = false;
  for (const [i, raw] of text.split(/\r?\n/).entries()) {
    const line = i + 1;
    const boundary = raw.match(/^ {0,3}(`{3,}|~{3,})(.*)$/);
    if (fence) {
      if (
        boundary &&
        boundary[1][0] === fence.marker[0] &&
        boundary[1].length >= fence.marker.length &&
        !boundary[2].trim()
      )
        fence = undefined;
      else if (fence.shell) command(raw.trim(), line);
      continue;
    }
    if (!comment && boundary) {
      fence = {
        marker: boundary[1],
        shell: /^(?:sh|shell|bash|zsh|console|powershell|pwsh|ps1)$/.test(
          boundary[2].trim(),
        ),
      };
      continue;
    }
    let visible = "";
    let rest = raw;
    while (rest) {
      const marker = comment ? "-->" : "<!--";
      const at = rest.indexOf(marker);
      if (!comment) visible += at < 0 ? rest : rest.slice(0, at);
      if (at < 0) break;
      comment = !comment;
      rest = rest.slice(at + marker.length);
    }
    if (/^(?: {4}|\t)/.test(visible)) continue;
    const reference = visible.match(definition);
    if (reference) link(reference[1] ?? reference[2], line);
    for (const match of visible.matchAll(inline)) {
      if (match[3]) command(match[4].trim(), line);
      else link(match[1] ?? match[2], line);
    }
  }
}

function nodeTargets(command) {
  const match = command.match(/^node\s+(?:(--test)\s+)?(.+)$/);
  if (!match) return [];
  const targets = [];
  for (const token of match[2].matchAll(
    /"([^"\n]+)"|'([^'\n]+)'|([^\s"']+)/g,
  )) {
    const target = (token[1] ?? token[2] ?? token[3]).replace(/^\.\//, "");
    if (!/^scripts\/[\w./ -]+\.[cm]?js$/.test(target)) break;
    targets.push(target);
    if (!match[1]) break;
  }
  return targets;
}

function check(root, diagnostics) {
  const add = (code, file, message, line = null) =>
    diagnostics.push({ code, file, line, message });
  const kind = pathInspector(root);
  const files = new Set();
  const directories = new Set();
  for (const path of inventory()) {
    const type = kind(path);
    if (type === "missing" || type === "directory") continue;
    const name = posix.basename(path);
    if (
      /^agents\.md$/i.test(name) &&
      path !== "AGENTS.md" &&
      !adapterPaths.has(path)
    ) {
      add(
        "extra-agents",
        path,
        "Keep contributor instructions in the canonical root AGENTS.md.",
      );
    } else if (lockfile.test(name) && path !== "pnpm-lock.yaml") {
      add(
        "extra-lockfile",
        path,
        "Use only the root pnpm-lock.yaml for JavaScript dependencies.",
      );
    }
    if (type === "file") {
      files.add(path);
      for (let dir = posix.dirname(path); dir !== "."; dir = posix.dirname(dir))
        directories.add(dir);
    } else if (/\.md$/i.test(path)) {
      add(
        "unsafe-markdown",
        path,
        "Markdown must be a regular file with no symlink components.",
      );
    }
  }
  for (const file of requiredFiles) {
    if (!files.has(file))
      add(
        "required-file",
        file,
        "Expected a regular file in the worktree inventory.",
      );
  }

  const read = (file) => utf8.decode(readFileSync(join(root, file)));
  const hasAgents = files.has("AGENTS.md");
  const adapterSurface =
    hasAgents && /^## Agent surfaces\s*$/m.test(read("AGENTS.md"));
  if (hasAgents && !adapterSurface)
    add(
      "missing-agent-surfaces",
      "AGENTS.md",
      "Add the exact '## Agent surfaces' heading; without it, adapter checks are disabled.",
    );
  if (adapterSurface) {
    for (const file of adapters) {
      if (!files.has(file)) {
        add("missing-adapter", file, "Expected a thin pointer to AGENTS.md.");
        continue;
      }
      const text = read(file);
      const lines = text.replace(/\r?\n$/, "").split(/\r?\n/);
      if (!text.includes("AGENTS.md"))
        add("adapter-pointer", file, "The adapter must name AGENTS.md.");
      if (lines.length > 15)
        add("adapter-too-long", file, "Keep the adapter to at most 15 lines.");
      if (
        lines.filter((line) => /^#{1,6}\s/.test(line)).length > 1 ||
        lines.some((line) => /^#{2,6}\s/.test(line))
      )
        add(
          "adapter-duplicates",
          file,
          "Keep one heading; edit AGENTS.md instead of duplicating instructions.",
        );
    }
  }
  const manifests = new Map();
  function scripts(file) {
    if (manifests.has(file)) return manifests.get(file);
    let entries = {};
    if (files.has(file)) {
      try {
        entries = JSON.parse(read(file))?.scripts;
        if (
          !entries ||
          typeof entries !== "object" ||
          Array.isArray(entries) ||
          Object.values(entries).some(
            (value) => typeof value !== "string" || !value.trim(),
          )
        )
          throw new Error();
      } catch {
        add(
          "invalid-manifest",
          file,
          "Expected UTF-8 package JSON with a scripts object of nonempty commands.",
        );
        entries = {};
      }
    }
    manifests.set(file, entries);
    return entries;
  }

  function checkNode(command, file, line, label) {
    for (const target of nodeTargets(command)) {
      if (!files.has(target))
        add(
          "missing-script",
          file,
          `${label} points to missing or unsafe ${target}.`,
          line,
        );
    }
  }
  for (const [name, command] of Object.entries(scripts("package.json"))) {
    checkNode(
      command.trim(),
      "package.json",
      null,
      `Script ${JSON.stringify(name)}`,
    );
  }

  for (const file of files) {
    if (!/\.md$/i.test(file)) continue;
    scanMarkdown(read(file), {
      link(destination, line) {
        if (destination.startsWith("//")) return;
        if (
          /^[a-z][a-z\d+.-]*:/i.test(destination) &&
          !/^(?:file:|[a-z]:)/i.test(destination)
        )
          return;
        const pathname = destination.split(/[?#]/, 1)[0];
        if (!pathname) return;
        let target;
        try {
          const dir = posix.dirname(file);
          target = localPath(
            dir === "." ? "" : dir,
            decodeURIComponent(pathname),
            kind,
          );
        } catch (error) {
          add(
            "unsafe-link",
            file,
            `${JSON.stringify(destination)}: ${error.message}`,
            line,
          );
          return;
        }
        if (kind(target) === "symlink")
          add(
            "unsafe-link",
            file,
            `${JSON.stringify(destination)} traverses a symlink.`,
            line,
          );
        else if (
          !files.has(target) &&
          !directories.has(target) &&
          target !== ""
        ) {
          add(
            "broken-link",
            file,
            `${JSON.stringify(destination)} does not name a file or directory in the worktree inventory.`,
            line,
          );
        }
      },
      command(code, line) {
        const command = code.replace(/^\$\s+/, "");
        checkNode(command, file, line, "Documented command");
        const match = command.match(
          /^pnpm\s+(?:--filter\s+(@belladona\/(?:api|web))\s+)?(?:(run)\s+)?([\w][\w:-]*)(?=\s|$)/,
        );
        if (!match) return;
        const [, workspace, explicitRun, name] = match;
        const manifest = workspaces.get(workspace) ?? "package.json";
        if (!explicitRun && pnpmCommands.has(name)) return;
        if (!Object.hasOwn(scripts(manifest), name)) {
          add(
            "unregistered-command",
            file,
            `Register pnpm script ${JSON.stringify(name)} in ${manifest} or update the command.`,
            line,
          );
        }
      },
    });
  }
}

const args = process.argv.slice(2);
if (args.length && (args.length !== 1 || args[0] !== "--json")) {
  console.error("Usage: node scripts/docs-check.mjs [--json]");
  process.exitCode = 2;
} else {
  const diagnostics = [];
  try {
    check(process.cwd(), diagnostics);
  } catch (error) {
    diagnostics.push({
      code: "check-failed",
      file: null,
      line: null,
      message: error.message,
    });
  }
  const ok = diagnostics.length === 0;
  if (args.length)
    console.log(JSON.stringify({ schemaVersion: 1, ok, diagnostics }));
  else if (ok) console.log("Docs check passed.");
  else {
    for (const { code, file, line, message } of diagnostics) {
      console.error(
        `${file ? JSON.stringify(file) + (line ? `:${line}` : "") + ": " : ""}${code}: ${message}`,
      );
    }
  }
  process.exitCode = ok ? 0 : 1;
}
