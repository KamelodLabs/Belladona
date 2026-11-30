import { spawn } from "node:child_process";
import { mkdir, realpath, rm } from "node:fs/promises";
import { get } from "node:http";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";

const args = process.argv.slice(2);
if (args.length > 1 || (args.length === 1 && args[0] !== "--json")) {
  console.error("Usage: node scripts/dev-isolated.mjs [--json]");
  process.exit(2);
}

const root = await realpath(fileURLToPath(new URL("../", import.meta.url)));
const scratch = join(root, ".dev-isolated");
const windows = process.platform === "win32";
const children = [];
const stopping = new AbortController();
const { signal } = stopping;
const stopped = new Promise((resolve) =>
  signal.addEventListener("abort", resolve, { once: true }),
);

function shutdown(code, message) {
  if (signal.aborted) return;
  if (message) console.error(`[dev:isolated] ${message}`);
  process.exitCode = code;
  stopping.abort();
}

async function untilStop(task) {
  const value = await Promise.race([task, stopped]);
  signal.throwIfAborted();
  return value;
}

function start(name, command, argv, cwd, env, stdio, service = true) {
  signal.throwIfAborted();
  const child = spawn(command, argv, {
    cwd,
    env: { ...process.env, ...env },
    stdio,
    windowsHide: true,
  });
  const entry = { name, child, ended: false };
  entry.done = new Promise((resolve) => {
    function finish(code, why) {
      entry.ended = true;
      if (service || code !== 0) shutdown(1, `${name} ${why}`);
      resolve();
    }
    child.once("exit", (code, sig) => finish(code, `exited (${sig ?? code})`));
    child.on("error", (error) => {
      if (!child.pid) finish(null, error.message);
      else shutdown(1, `${name}: ${error.message}`);
    });
  });
  children.push(entry);
  return entry;
}

async function stop({ name, child, done, ended }) {
  if (ended) return;
  if (child.connected) child.disconnect();
  else child.kill("SIGTERM");
  if (await Promise.race([done, delay(6_000, true, { ref: false })])) {
    child.kill("SIGKILL");
    if (await Promise.race([done, delay(3_000, true, { ref: false })])) {
      child.stderr?.destroy();
      child.unref();
      throw new Error(
        `${name} did not exit; leaving the checkout guard in place`,
      );
    }
  }
}

async function probe(port, path, valid) {
  if (!Number.isInteger(port) || port < 1 || port > 65_535) {
    throw new Error(`Invalid listener port for ${path}`);
  }
  const url = new URL(path, `http://127.0.0.1:${port}`);
  const response = await new Promise((resolve, reject) => {
    get(url, { agent: false, signal }, resolve).once("error", reject);
  });
  let body = "";
  for await (const chunk of response.setEncoding("utf8")) {
    body += chunk;
    if (body.length > 2_000_000) throw new Error(`Response too large: ${url}`);
  }
  if (response.statusCode !== 200 || !valid(body, response.headers)) {
    throw new Error(
      `Readiness check failed: ${url} (HTTP ${response.statusCode})`,
    );
  }
  return url.origin;
}

process.on("SIGINT", () => shutdown(130));
process.on("SIGTERM", () => shutdown(143));
process.stdin.once("end", () => shutdown(0));
process.stdin.once("error", (error) => shutdown(1, `stdin: ${error.message}`));
process.stdout.once("error", (error) =>
  shutdown(1, `stdout: ${error.message}`),
);
process.stdin.resume();

const timeout = setTimeout(() => shutdown(1, "Startup timed out"), 120_000);
let ownsScratch = false;
try {
  try {
    await mkdir(scratch);
    ownsScratch = true;
  } catch (error) {
    if (error.code !== "EEXIST") throw error;
    throw new Error(
      "Checkout guard .dev-isolated already exists; see docs/worktree-dev.md",
    );
  }
  const api = join(root, "apps", "api");
  const web = join(root, "apps", "web");
  const binary = join(scratch, windows ? "api.exe" : "api");
  const build = start(
    "Go build",
    process.env.BELLADONA_GO || "go",
    ["build", "-o", binary, "./cmd/server"],
    api,
    {
      GOTOOLCHAIN: "local",
      GOPROXY: "off",
      GOSUMDB: "off",
      GOTELEMETRYDIR: scratch,
      GOWORK: "off",
      GOTMPDIR: scratch,
      CGO_ENABLED: "0",
    },
    ["ignore", process.stderr, process.stderr],
    false,
  );
  await untilStop(build.done);

  const apiProcess = start(
    "API",
    binary,
    [],
    api,
    { BELLADONA_API_ADDR: "127.0.0.1:0" },
    ["ignore", process.stderr, "pipe"],
  );
  const lines = createInterface({ input: apiProcess.child.stderr });
  const apiPort = await untilStop(
    new Promise((resolve) => {
      lines.on("line", (line) => {
        console.error(line);
        const match = /\bAPI listening on 127\.0\.0\.1:([1-9]\d*)$/.exec(line);
        if (match) resolve(Number(match[1]));
      });
    }),
  );
  const apiUrl = await untilStop(
    probe(apiPort, "/health", (body) => JSON.parse(body).status === "ok"),
  );

  const webProcess = start(
    "Web",
    process.execPath,
    ["dev-isolated.mjs"],
    web,
    {
      NODE_ENV: "development",
      CI: "1", // Have Next fail on missing TypeScript dependencies instead of installing them.
      NEXT_TELEMETRY_DISABLED: "1",
      NEXT_IGNORE_INCORRECT_LOCKFILE: "1",
    },
    ["ignore", process.stderr, process.stderr, "ipc"],
  );
  const webPort = await untilStop(
    new Promise((resolve) => webProcess.child.once("message", resolve)),
  );
  const webUrl = await untilStop(
    probe(webPort, "/", (_body, headers) =>
      /^text\/html\b/i.test(headers["content-type"] ?? ""),
    ),
  );

  clearTimeout(timeout);
  if (args[0] === "--json") {
    console.log(JSON.stringify({ schemaVersion: 1, webUrl, apiUrl }));
  } else {
    console.log(`Web  ${webUrl}/\nAPI  ${apiUrl}/health\nStop with Ctrl+C.`);
  }
  await stopped;
} catch (error) {
  shutdown(1, error.message);
} finally {
  clearTimeout(timeout);
  process.stdin.pause();
  try {
    const results = await Promise.allSettled(children.map(stop));
    for (const result of results)
      if (result.status === "rejected") throw result.reason;
    if (ownsScratch)
      await rm(scratch, { recursive: true, maxRetries: 5, retryDelay: 100 });
  } catch (error) {
    console.error(`[dev:isolated] ${error.message}`);
    process.exitCode = 1;
  }
}
