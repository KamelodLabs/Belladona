import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";

const windows = process.platform === "win32";
const web = new URL("../apps/web/", import.meta.url);
const api = new URL("../apps/api/", import.meta.url);
const serverBinary = fileURLToPath(
  new URL(`.build/server${windows ? ".exe" : ""}`, api),
);
const children = [];

function start(name, command, args, cwd, env) {
  const child = spawn(command, args, {
    cwd,
    env: { ...process.env, ...env },
    stdio: ["ignore", "pipe", "pipe"],
    windowsHide: true,
  });
  const service = { name, child, output: "", closed: false };
  const append = (chunk) => {
    service.output = (service.output + chunk).slice(-8_192);
  };
  child.stdout.on("data", append);
  child.stderr.on("data", append);
  child.on("error", (error) => append(error.message));
  service.exit = new Promise((resolve) => {
    child.once("close", (code) => {
      service.closed = true;
      resolve(code);
    });
  });
  children.push(service);
  return service;
}

function exitWithin(service, ms) {
  return Promise.race([service.exit, delay(ms, "timeout", { ref: false })]);
}

async function stop(service) {
  if (service.closed) return;
  service.child.kill("SIGTERM");
  if ((await exitWithin(service, 7_000)) === "timeout") {
    service.child.kill("SIGKILL");
    assert.notEqual(
      await exitWithin(service, 3_000),
      "timeout",
      `${service.name} did not exit`,
    );
  }
}

async function waitForServer(service, addressPattern, path) {
  const deadline = Date.now() + 30_000;
  while (!service.closed && Date.now() < deadline) {
    const address = service.output.match(addressPattern)?.[1];
    if (address) {
      const url = `http://${address}${path}`;
      const result = await fetch(url, { signal: AbortSignal.timeout(2_000) })
        .then(async (response) => ({
          url,
          address,
          response,
          body: await response.text(),
        }))
        .catch(() => null);
      if (result) return result;
    }
    await delay(100);
  }
  throw new Error(
    `${service.name} did not become reachable:\n${service.output}`,
  );
}

async function smoke() {
  assert.ok(
    existsSync(serverBinary) &&
      existsSync(
        new URL((process.env.NEXT_DIST_DIR || ".next") + "/BUILD_ID", web),
      ),
    "Run pnpm build first",
  );
  const nextCli = createRequire(new URL("package.json", web)).resolve(
    "next/dist/bin/next",
  );
  const webProcess = start(
    "web",
    process.execPath,
    [nextCli, "start", "--hostname", "127.0.0.1", "--port", "0"],
    web,
    { NEXT_TELEMETRY_DISABLED: "1" },
  );
  const apiProcess = start("api", serverBinary, [], api, {
    BELLADONA_API_ADDR: "127.0.0.1:0",
  });
  const [home, health] = await Promise.all([
    waitForServer(webProcess, /http:\/\/(127\.0\.0\.1:[1-9]\d*)/, "/"),
    waitForServer(
      apiProcess,
      /API listening on (127\.0\.0\.1:[1-9]\d*)/,
      "/health",
    ),
  ]);

  assert.equal(home.response.status, 200);
  assert.match(home.body, /<h1\b[^>]*>Galeeuz<\/h1>/);
  assert.match(home.body, /Preparando el espacio/);
  console.log(`PASS web GET ${home.url}: 200 with the Galeeuz workspace`);

  assert.equal(health.response.status, 200);
  assert.equal(health.response.headers.get("content-type"), "application/json");
  assert.deepEqual(JSON.parse(health.body), { status: "ok" });
  console.log(`PASS API GET ${health.url}: 200 with healthy JSON`);

  const post = await fetch(health.url, {
    method: "POST",
    signal: AbortSignal.timeout(2_000),
  });
  assert.equal(post.status, 405);
  assert.deepEqual(post.headers.get("allow")?.split(/,\s*/).sort(), [
    "GET",
    "HEAD",
  ]);
  await post.text();
  console.log("PASS API POST /health: 405 with GET and HEAD allowed");

  const occupied = start("occupied-port API", serverBinary, [], api, {
    BELLADONA_API_ADDR: health.address,
  });
  assert.equal(await exitWithin(occupied, 5_000), 1);
  assert.ok(
    occupied.output.includes(`listen on ${health.address}:`),
    occupied.output,
  );
  console.log("PASS API bind failure: exit 1 with a listen error");

  if (!windows) {
    apiProcess.child.kill("SIGTERM");
    assert.equal(await exitWithin(apiProcess, 7_000), 0);
    console.log("PASS API SIGTERM: clean exit");
  }
}

try {
  await smoke();
} finally {
  await Promise.all(children.map(stop));
}
