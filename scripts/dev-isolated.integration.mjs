import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync } from "node:fs";
import {
  cp,
  mkdir,
  mkdtemp,
  readFile,
  rm,
  symlink,
  writeFile,
} from "node:fs/promises";
import { createConnection } from "node:net";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { test } from "node:test";

const root = fileURLToPath(new URL("../", import.meta.url));
const guard = ".dev-isolated";

async function fixture(dest) {
  for (const path of [
    "package.json",
    "pnpm-lock.yaml",
    "pnpm-workspace.yaml",
    "scripts/dev-isolated.mjs",
    "apps/api/go.mod",
    "apps/api/cmd",
    "apps/api/internal",
    "apps/web/dev-isolated.mjs",
    "apps/web/package.json",
    "apps/web/next.config.ts",
    "apps/web/tsconfig.json",
    "apps/web/src",
  ]) {
    await mkdir(dirname(join(dest, path)), { recursive: true });
    await cp(join(root, path), join(dest, path), { recursive: true });
  }
  for (const path of ["node_modules", "apps/web/node_modules"]) {
    await symlink(
      join(root, path),
      join(dest, path),
      process.platform === "win32" ? "junction" : "dir",
    );
  }
  return dest;
}

function start(cwd) {
  const child = spawn(
    process.execPath,
    ["scripts/dev-isolated.mjs", "--json"],
    { cwd, stdio: ["pipe", "pipe", "pipe"], windowsHide: true },
  );
  const run = { child, stdout: "", stderr: "" };
  run.closed = once(child, "close").then(([code, signal]) => ({
    code,
    signal,
  }));
  child.stdout.setEncoding("utf8").on("data", (chunk) => (run.stdout += chunk));
  child.stderr.setEncoding("utf8").on("data", (chunk) => (run.stderr += chunk));
  return run;
}

async function finish(run, code = 0) {
  const result = await Promise.race([
    run.closed,
    delay(15_000, null, { ref: false }),
  ]);
  assert.deepEqual(result, { code, signal: null }, run.stderr);
}

async function ready(run) {
  while (!run.stdout.includes("\n")) {
    const result = await Promise.race([run.closed, delay(100, null)]);
    assert.equal(result, null, run.stderr);
  }
  const report = JSON.parse(run.stdout.trim());
  assert.equal(report.schemaVersion, 1);
  for (const url of [report.webUrl, report.apiUrl])
    assert.match(url, /^http:\/\/127\.0\.0\.1:[1-9]\d*$/);
  return report;
}

async function response(url) {
  try {
    const res = await fetch(url, {
      redirect: "error",
      signal: AbortSignal.timeout(25_000),
    });
    assert.equal(res.status, 200);
    return await res.text();
  } catch (cause) {
    throw new Error(`GET ${url} failed`, { cause });
  }
}

async function assertClosed(url) {
  const socket = createConnection({
    host: "127.0.0.1",
    port: Number(new URL(url).port),
    timeout: 2_000,
  });
  socket.once("timeout", () =>
    socket.destroy(new Error(`TCP timeout: ${url}`)),
  );
  try {
    await assert.rejects(
      once(socket, "connect"),
      { code: "ECONNREFUSED" },
      url,
    );
  } finally {
    socket.destroy();
  }
}

async function verifyIsolation(t) {
  const temp = await mkdtemp(
    join(process.env.BELLADONA_TEST_TMP || tmpdir(), "belladona-dev-"),
  );
  const runs = [];
  const launch = (root) => {
    const run = start(root);
    runs.push(run);
    return run;
  };
  try {
    const [a, b] = await Promise.all([
      fixture(join(temp, "a")),
      fixture(join(temp, "b")),
    ]);
    // Trigger an unexpected exit in the actual web child without reading or signaling a PID.
    const webEntry = join(b, "apps/web/dev-isolated.mjs");
    await writeFile(
      webEntry,
      `${await readFile(webEntry, "utf8")}
import { watchFile } from "node:fs";
watchFile("fixture-stop-web", { interval: 100 }, (stat) => {
  if (stat.size > 0) process.exit(23);
});
`,
    );
    const first = launch(a);
    const second = launch(b);
    const [one, two] = await Promise.all([ready(first), ready(second)]);
    const urls = [one.webUrl, one.apiUrl, two.webUrl, two.apiUrl];
    assert.equal(new Set(urls).size, 4);
    for (const dir of [a, b]) {
      const binary = process.platform === "win32" ? "api.exe" : "api";
      assert.ok(existsSync(join(dir, guard, binary)));
      assert.ok(existsSync(join(dir, "apps/web/.next/dev")));
    }
    for (const { webUrl, apiUrl } of [one, two]) {
      assert.match(await response(webUrl), /<h1[^>]*>Asistente de IA<\/h1>/);
      assert.deepEqual(JSON.parse(await response(`${apiUrl}/health`)), {
        status: "ok",
      });
    }
    t.diagnostic(`concurrent listeners: ${urls.join(", ")}`);

    const duplicate = launch(a);
    await finish(duplicate, 1);
    assert.equal(duplicate.stdout, "");
    assert.match(duplicate.stderr, /Checkout guard/);

    const home = join(a, "apps/web/src/features/overview/overview.tsx");
    const original = await readFile(home, "utf8");
    await writeFile(
      home,
      original.replace('"Asistente de IA"', '"Asistente de IA live edit"'),
    );
    const deadline = Date.now() + 45_000;
    let html;
    do {
      await delay(150);
      html = await response(one.webUrl);
    } while (
      !html.includes("Asistente de IA live edit</h1>") &&
      Date.now() < deadline
    );
    assert.match(html, /Asistente de IA live edit<\/h1>/);
    assert.doesNotMatch(
      await response(two.webUrl),
      /Asistente de IA live edit<\/h1>/,
    );

    first.child.stdin.end();
    await finish(first);
    await Promise.all([one.webUrl, one.apiUrl].map(assertClosed));
    assert.equal(existsSync(join(a, guard)), false);
    assert.match(await response(two.webUrl), /<h1[^>]*>Asistente de IA<\/h1>/);
    assert.deepEqual(JSON.parse(await response(`${two.apiUrl}/health`)), {
      status: "ok",
    });
    await writeFile(join(b, "apps/web/fixture-stop-web"), "stop\n");
    await finish(second, 1);
    assert.match(second.stderr, /Web exited \(23\)/);
    await Promise.all([two.webUrl, two.apiUrl].map(assertClosed));
    assert.equal(existsSync(join(b, guard)), false);
    assert.deepEqual(JSON.parse(first.stdout.trim()), one);
    assert.deepEqual(JSON.parse(second.stdout.trim()), two);

    await writeFile(
      join(b, "apps/web/next.config.ts"),
      'throw new Error("Fixture Next startup failure");\n',
    );
    const failing = launch(b);
    await finish(failing, 1);
    assert.equal(failing.stdout, "");
    assert.match(failing.stderr, /Fixture Next startup failure/);
    const apiAddress = failing.stderr.match(
      /API listening on (127\.0\.0\.1:[1-9]\d*)/,
    )?.[1];
    assert.ok(apiAddress, failing.stderr);
    await assertClosed(`http://${apiAddress}`);
    assert.equal(existsSync(join(b, guard)), false);
    t.diagnostic(
      "same-checkout guard, live edit, isolated EOF, peer exit, and failed startup passed",
    );
  } finally {
    for (const run of runs) run.child.stdin.end();
    const exited = await Promise.race([
      Promise.allSettled(runs.map((run) => run.closed)),
      delay(15_000, null, { ref: false }),
    ]);
    assert.ok(
      exited,
      `A supervisor did not stop; preserved fixtures at ${temp}`,
    );
    await rm(temp, { recursive: true, maxRetries: 5, retryDelay: 100 });
  }
}

test(
  "real isolated dev instances coexist and clean up their own listeners",
  {
    timeout: 300_000,
  },
  verifyIsolation,
);
