import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { constants } from "node:fs";
import { lstat, open } from "node:fs/promises";
import { join, parse, resolve, sep } from "node:path";

const usage = `Usage:
  node scripts/release-candidate.mjs declare --artifact FILE --commit OID
  node scripts/release-candidate.mjs verify --artifact FILE --manifest FILE --expected-digest sha256:HEX [--expected-commit OID] [--expected-tree OID]`;
const oid = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/;
const digest = /^sha256:[0-9a-f]{64}$/;
const windows = process.platform === "win32";
class Failure extends Error {}

function options([mode, ...args]) {
  if (mode !== "declare" && mode !== "verify") return;
  const required =
    mode === "declare"
      ? ["--artifact", "--commit"]
      : ["--artifact", "--manifest", "--expected-digest"];
  const allowed =
    mode === "verify"
      ? [...required, "--expected-commit", "--expected-tree"]
      : required;
  const flags = new Map();
  for (let i = 0; i < args.length; i += 2) {
    const [flag, value] = [args[i], args[i + 1]];
    if (!value || value.startsWith("--")) return;
    if (!allowed.includes(flag) || flags.has(flag)) return;
    if (flag.endsWith("commit") || flag.endsWith("tree")) {
      if (!oid.test(value)) return;
    }
    if (flag === "--expected-digest" && !digest.test(value)) return;
    flags.set(flag, value);
  }
  if (required.every((flag) => flags.has(flag))) return { mode, flags };
}

function localTree(commit) {
  const git = (args, input = "") =>
    execFileSync("git", ["--no-lazy-fetch", "--no-replace-objects", ...args], {
      encoding: "utf8",
      stdio: ["pipe", "pipe", "ignore"],
      input,
      timeout: 10_000,
      maxBuffer: 4096,
      env: { ...process.env, GIT_ALLOW_PROTOCOL: "", GIT_OPTIONAL_LOCKS: "0" },
    }).trim();
  const exact = (id, type) =>
    git(
      ["cat-file", "--batch-check=%(objectname) %(objecttype)"],
      `${id}\n`,
    ) === `${id} ${type}`;
  try {
    const format = git(["rev-parse", "--show-object-format"]);
    const width = { sha1: 40, sha256: 64 }[format];
    if (commit.length === width && exact(commit, "commit")) {
      const tree = git(["rev-parse", "--verify", `${commit}^{tree}`]);
      if (tree.length === width && oid.test(tree) && exact(tree, "tree")) {
        return tree;
      }
    }
  } catch {
    // Do not echo Git diagnostics or caller-controlled paths.
  }
  throw new Failure(
    "Build source must be a full, locally available Git commit with a local tree.",
  );
}

async function regularStat(path) {
  const { root } = parse(path);
  const parts = path.slice(root.length).split(sep);
  if (
    windows &&
    (!/^[a-z]:\\$/i.test(root) || parts.some((part) => /:|[. ]$/.test(part)))
  ) {
    throw new Error();
  }
  let current = root;
  for (const [index, part] of parts.entries()) {
    current = join(current, part);
    const stat = await lstat(current, { bigint: true });
    if (index === parts.length - 1 && stat.isFile()) return stat;
    if (!stat.isDirectory()) break;
  }
  throw new Error();
}

function sameSnapshot(left, right) {
  return ["dev", "ino", "size", "mtimeNs", "ctimeNs"].every(
    (key) => left[key] === right[key],
  );
}

async function readRegular(
  input,
  kind,
  consume,
  limit = Number.MAX_SAFE_INTEGER,
) {
  try {
    const segments = input.split(windows ? /[\\/]/ : "/");
    if (segments.includes("..") || ["", "."].includes(segments.at(-1))) {
      throw new Error();
    }
    const path = resolve(input);
    const before = await regularStat(path);
    if (before.size > BigInt(limit)) throw new Error();
    // On POSIX, also prevent following a last-component link or blocking on a swapped FIFO.
    const flags =
      constants.O_RDONLY |
      (windows ? 0 : constants.O_NOFOLLOW | constants.O_NONBLOCK);
    await using file = await open(path, flags);
    const opened = await file.stat({ bigint: true });
    if (!opened.isFile() || !sameSnapshot(before, opened)) throw new Error();
    const bound = Number(opened.size);
    let size = 0;
    for await (const chunk of file.createReadStream({ autoClose: false })) {
      size += chunk.length;
      if (size > bound) throw new Error();
      consume(chunk);
    }
    if (
      size !== bound ||
      !sameSnapshot(before, await file.stat({ bigint: true })) ||
      !sameSnapshot(before, await regularStat(path))
    ) {
      throw new Error();
    }
    return size;
  } catch {
    throw new Failure(
      `Cannot read ${kind} as a stable, supported regular file.`,
    );
  }
}

async function readManifest(path) {
  const chunks = [];
  await readRegular(path, "manifest", (chunk) => chunks.push(chunk), 4096);
  try {
    const text = new TextDecoder("utf-8", {
      fatal: true,
      ignoreBOM: true,
    }).decode(Buffer.concat(chunks));
    const value = JSON.parse(text);
    // For this flat schema, counting separators outside strings also rejects duplicate keys.
    const separators = text
      .match(/"(?:[^"\\]|\\[\s\S])*"|:/g)
      ?.filter((token) => token === ":");
    if (
      value?.schemaVersion === 1 &&
      Object.keys(value).length === 5 &&
      separators?.length === 5 &&
      typeof value.sourceCommit === "string" &&
      oid.test(value.sourceCommit) &&
      typeof value.sourceTree === "string" &&
      oid.test(value.sourceTree) &&
      value.sourceCommit.length === value.sourceTree.length &&
      typeof value.digest === "string" &&
      digest.test(value.digest) &&
      Number.isSafeInteger(value.sizeBytes) &&
      value.sizeBytes >= 0
    ) {
      return value;
    }
  } catch {
    // Never print untrusted manifest content.
  }
  throw new Failure("Invalid or unsupported release candidate manifest.");
}

async function artifactMetadata(path) {
  const hash = createHash("sha256");
  const sizeBytes = await readRegular(path, "artifact", (chunk) =>
    hash.update(chunk),
  );
  return { digest: `sha256:${hash.digest("hex")}`, sizeBytes };
}

async function run({ mode, flags }) {
  const artifact = flags.get("--artifact");
  if (mode === "declare") {
    const sourceCommit = flags.get("--commit");
    const sourceTree = localTree(sourceCommit);
    const metadata = await artifactMetadata(artifact);
    return JSON.stringify(
      { schemaVersion: 1, sourceCommit, sourceTree, ...metadata },
      null,
      2,
    );
  }
  const manifest = await readManifest(flags.get("--manifest"));
  const expected = flags.get("--expected-digest");
  if (manifest.digest !== expected) {
    throw new Failure("Manifest digest does not match the expected digest.");
  }
  for (const [flag, field] of [
    ["--expected-commit", "sourceCommit"],
    ["--expected-tree", "sourceTree"],
  ]) {
    if (flags.has(flag) && flags.get(flag) !== manifest[field]) {
      throw new Failure(
        `Manifest ${field} does not match the expected identity.`,
      );
    }
  }
  const actual = await artifactMetadata(artifact);
  if (actual.digest !== expected || actual.sizeBytes !== manifest.sizeBytes) {
    throw new Failure("Artifact digest or byte length does not match.");
  }
  return "Artifact verified.";
}

const parsed = options(process.argv.slice(2));
if (!parsed) {
  console.error(usage);
  process.exitCode = 2;
} else {
  try {
    console.log(await run(parsed));
  } catch (error) {
    console.error(
      error instanceof Failure
        ? error.message
        : "Release candidate check failed.",
    );
    process.exitCode = 1;
  }
}
