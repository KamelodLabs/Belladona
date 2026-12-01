# Belladona

Belladona is a two-app monorepo: a Next.js web app and a Go HTTP API. They run independently. The web app renders a static KDL-based SaaS overview dashboard at `/`, and the API exposes a health endpoint. No credentials or database are needed.

Find the [docs index](docs/README.md) and [command index](docs/scripts.md) for local checks, isolated dev, and branch and artifact runbooks.

## Quick start

Use Git, Node.js **24.22.2**, pnpm **10.33.4**, and Go **1.26.11**. Start with the preflight before installing dependencies. Contributors and coding tools can use [AGENTS.md](AGENTS.md) as a map.

```sh
node scripts/doctor.mjs
pnpm install --frozen-lockfile
pnpm dev
```

| Service              | Local URL                                                    | Expected result             |
| -------------------- | ------------------------------------------------------------ | --------------------------- |
| Web `@belladona/web` | [http://127.0.0.1:3000](http://127.0.0.1:3000)               | KDL overview dashboard      |
| API `@belladona/api` | [http://127.0.0.1:8080/health](http://127.0.0.1:8080/health) | `200` and `{"status":"ok"}` |

Use `pnpm dev --filter @belladona/web` or `pnpm dev --filter @belladona/api` to start one app. Stop with Ctrl+C. The web app reloads on edits; for Go edits, restart the API. Set `BELLADONA_API_ADDR` to override the API bind address. Port 8080 binds to loopback by default.

### What the doctor checks

The doctor reads the Node, pnpm, and Go pins from [`.node-version`](.node-version), [`package.json`](package.json), and [`go.mod`](apps/api/go.mod). It checks Git `HEAD` and **local** refs; an unborn `HEAD` names a branch but does not create it. It does not fetch, install, or inspect remotes. Use trusted tools on `PATH`: the bounded probes suppress known toolchain downloads, pin updates, and pnpm's automatic version switching, and restrict writes by Node-based pnpm shims. This is not a sandbox for arbitrary launchers. An uncached Corepack pin can fail the check.

The Go probe sets `GOTOOLCHAIN=local`. An older bundled Go warns: normal `go version` from `apps/api` may select the module's Go version, downloading it if needed. The doctor does not verify automatic selection or `gofmt`; keep the matching `gofmt` on `PATH` for `pnpm verify`.

Use `node scripts/doctor.mjs --json` for a single report with `schemaVersion: 1`, `ready`, and ordered `checks`. A missing observation is `null`; missing local refs are `false` when enumeration succeeds. Exit codes are `0` for no failures (warnings may remain), `1` for failed checks, and `2` for invalid arguments. `pnpm doctor:repo` is a shortcut once pnpm is available.

## Verify changes

```sh
pnpm verify
pnpm smoke
```

`verify` runs `docs:check`, `format:check`, `test:tooling`, `lint` (ESLint and Go vet), `check-types` (Next route type generation, then TypeScript), `test`, and `build`. Stop web dev before verifying; Next type generation and builds both write generated files. `smoke` uses those production builds, binds ephemeral loopback ports, asserts the page and health responses, checks the API's occupied-port exit, and tears down its processes. On POSIX it also asserts a clean API exit on `SIGTERM`. Run `pnpm build` first if you skipped `verify`.

For a docs-only preflight, run `pnpm docs:check` or `node scripts/docs-check.mjs --json` from the root. See the [docs-check contract](docs/scripts.md#what-the-docs-check-covers) for coverage and exit codes.

From the repository root, `pnpm affected --base <ref>` suggests local checks without running them. It compares the local base's merge base with `HEAD`, then includes staged, unstaged, and non-ignored untracked paths. Docs-only changes suggest `pnpm verify`, as do root changes, unknown workspaces, and uncertain Git results. This advice does not authorize work or change CI. Run it while the checkout is idle: the Git reads do not form an atomic snapshot.

For scripts, use `node scripts/affected.mjs --base <ref> --json` for one report with `schemaVersion: 1`, `status`, `reason`, `baseCommit`, `headCommit`, `mergeBase`, `paths`, `scopes`, and `commands`. Exit `0` means `targeted` or `clean`, `1` means `full`, and `2` means invalid usage (no report). Unavailable fields are `null`; `paths: []` means no changes were detected. Unsupported index states, filter attributes, and non-UTF-8 paths withhold the path list and suggest full verification.

- **Web:** [`src/app`](apps/web/src/app) owns routes and layout. Import features through `@/features/<name>`. ESLint checks static alias imports; use relative imports only within the same layer/feature, since the rule does not resolve relative imports. Add `src/shared` only for real reuse.
- **API:** [`cmd/server`](apps/api/cmd/server) owns startup and shutdown; [`internal/httpapi`](apps/api/internal/httpapi) owns routing. After choosing a remote, replace the placeholder module path in `go.mod` and Go imports, then run `go mod tidy` and `pnpm verify`.

## Local hooks and GitHub CI

Husky formats staged files with lint-staged and checks Conventional Commits. These are local checks. [CI](.github/workflows/ci.yml) is configured for PRs into and pushes to `dev`, `staging`, and `main`, without path filters, and supports manual dispatch. **Web checks** runs docs check, the tooling CLI tests, Prettier, ESLint, type checks, web tests, and the build. **Go checks** runs gofmt, vet, the race detector on Ubuntu, and the build. CI tests the doctor CLI without gating on the runner's doctor readiness. Local verification does not require a C compiler.

Use `feature/* → dev → staging → main`. Features may squash into `dev`; promotions use merge commits. See [Branching and promotion](docs/branching.md) for bootstrap, review, and back-sync. These are branch roles; no deployments or host protections are configured here. See the [Rose audit](docs/rose-audit.md) for adoption decisions and deferred work.
