# Run dev services in parallel checkouts

Run `pnpm dev:isolated` in each checkout with dependencies already installed and Go **1.26.11** available. Open the printed web and API URLs. The OS assigns both ports on `127.0.0.1`, so the URLs change each run. Next runs in development mode with Webpack and reloads edits; restart the launcher after Go edits.

Stop with Ctrl+C. If the Windows `pnpm.cmd` shim prompts to terminate the batch job, answer the prompt or use `node scripts/dev-isolated.mjs` to skip the shim.

## Drive it from a script

```sh
node scripts/dev-isolated.mjs --json
```

Spawn Node directly with **piped stdin** and keep that pipe open. Read one newline-terminated JSON object from stdout after `/` serves HTML and `/health` reports healthy. Logs go to stderr. The URL fields are origins:

```json
{
  "schemaVersion": 1,
  "webUrl": "http://127.0.0.1:54120",
  "apiUrl": "http://127.0.0.1:54119"
}
```

Close stdin and wait for the launcher to exit. EOF exits `0`; Ctrl+C exits `130`, and handled `SIGTERM` exits `143`. Failures exit `1` (no readiness line if startup failed); invalid arguments exit `2`. Startup has a two-minute budget, including the Go build and the first web render. If local `go` is older, set `BELLADONA_GO` to the full path of the installed Go 1.26.11 executable. The launcher disables Go toolchain and module downloads.

## Know what is shared

- Each checkout owns its Next output under `apps/web/.next/dev` and its temporary Go binary under `.dev-isolated/`. Normal Go compiler caches can still be shared. The launcher refuses a second isolated run in the same checkout. Stop dev before running another Next dev command, build, or type generation there because Next also writes generated type files.
- Shutdown targets only children started by this invocation. The web child gets an IPC shutdown; on Windows the Go process is terminated directly, not gracefully. If a child does not exit within the cleanup deadlines, the launcher reports failure and keeps the guard.
- Hard-killing the launcher or losing power bypasses cleanup. A listener or `.dev-isolated/` may remain. Confirm those processes have stopped before removing that directory by hand; never use a PID from a file as proof of ownership.

## Verify locally

Run `node --test scripts/dev-isolated.integration.mjs` with the pinned tools. The opt-in test reuses installed dependencies through links and runs real Next and Go servers in two disposable source copies (no Git operations). It checks live edits, concurrent loopback listeners, duplicate rejection, EOF, and cleanup after peer and startup failures.
