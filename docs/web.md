# Web architecture

The web app is a Next.js App Router project. Imports flow one way: route → feature → shared.

## Route → feature → shared

- `src/app/` owns routes, layouts, metadata, and route-level composition. Keep route files thin: render a feature instead of defining UI there.
- `src/features/<name>/` owns the UI, state, and tests for one product area. Its public `index.ts` is the only entry point; import `@/features/<name>`, never a path inside it.
- `src/shared/` holds code used by two or more features. Do not create it speculatively. Trigger: the second real consumer, not the first.

Use the `@/` alias across layers. Relative imports are for files inside the same feature or layer. ESLint enforces the public feature entry for `src/app`.

## Galeeuz workspace feature

`src/app/page.tsx` renders `Overview` from `src/features/overview` on `/`; the catch-all `src/app/[...route]/page.tsx` re-exports that page. The feature is a client tree (`overview.tsx` starts with `"use client"`) because the workspace needs state and browser storage throughout. This is the exception to the island rule below.

- `repository.ts` is the async repository port. The local adapter keeps the workspace as one JSON payload in localStorage and originals in IndexedDB.
- `src/contracts/` holds the typed wire contract (entities, agent turn events, API envelopes), its fixtures and validators. It imports nothing from features. It is also the specification for a future Go backend.
- The agent UI consumes the contract's turn events only. `turn-stream.ts` emits them from the local engine, so the interface does not depend on the engine's internals.
- `src/app/api/agent/[operation]/route.ts` is a thin proxy to the agent gateway named by the deployment (`GALEEUZ_AGENT_ORIGIN`). The client calls it same-origin and never sees the gateway origin.

Product CSS lives in `design-system/belladona` (shell, studio, review, records, agent and other product layers). Shared foundations and components live in `design-system/kamelod`. `src/app/globals.css` only fixes the import order of those layers.

The overview test renders through `renderToStaticMarkup`, checks that the product name appears and that a legacy placeholder string does not. Keep it on the feature's public export.

## Rendering and interactivity

Outside the workspace feature, components are server components by default. Add `"use client"` only to an island that needs state, effects, or browser events, and keep that island small; server components can render it. Prefer passing data down as props over client-side fetching.

## Testing seam

Feature tests sit beside the source as `*.test.tsx` and run with Vitest:

```sh
pnpm --filter @belladona/web test
```

Render server components with `renderToStaticMarkup`; that is the current pattern. When a test needs DOM APIs, add the jsdom environment for Vitest. Components that read Next navigation should have `next/navigation` mocked instead of mounting a real router. Keep tests on the feature's public export.

## Page conventions

Keep the skip link and the `<main id="main-content">` target in place so keyboard users can bypass navigation.

## Build output

`NEXT_DIST_DIR=.next-check` sends `build`, `start`, `dev`, `smoke` and the browser suite to another directory, so a check never overwrites what a running server reads. Call the web package directly (`pnpm --filter @belladona/web build`): Turborepo does not pass the variable through.

The sample sign-in codes (`123456`, and `482913` on a request link) work only with `NEXT_PUBLIC_GALEEUZ_DEMO=1` and no `NEXT_PUBLIC_GALEEUZ_API`. `next dev` sets the flag; a build has it only when you set it, and without it nobody can sign in locally. Set it on the build that the browser suite or `pnpm demo` serves.
