import { spawnSync } from "node:child_process";

const result = spawnSync("gofmt", ["-l", "apps/api"], { encoding: "utf8" });
if (result.error || result.status !== 0) {
  console.error(result.error?.message ?? result.stderr);
  process.exitCode = 1;
} else if (result.stdout.trim()) {
  console.error(`Run gofmt -w on these files:\n${result.stdout.trim()}`);
  process.exitCode = 1;
}
