# Web architecture

The web app is a Next.js App Router project. Imports flow one way: route → feature → shared.

## Route → feature → shared

- `src/app/` owns routes, layouts, metadata, and route-level composition. Keep route files thin: render a feature instead of defining UI there.
- `src/features/<name>/` owns the UI, state, and tests for one product area. Its public `index.ts` is the only entry point; import `@/features/<name>`, never a path inside it.
- `src/shared/` holds code used by two or more features. Do not create it speculatively. Trigger: the second real consumer, not the first.

Use the `@/` alias across layers. Relative imports are for files inside the same feature or layer. ESLint enforces the public feature entry for `src/app`.

## Overview feature

`src/features/overview` renders the `/` route as a static SaaS workspace overview. It uses
feature-local demo data for metrics, revenue, plan usage and customer activity; there is no client
state, fetching, API coupling or persistence. The feature is a server component. Its icons are
inline SVG components derived from the pinned KDL Lucide set, and its layout is styled by the
curated KDL component layer in `design-system/kamelod/components.css`.

The overview test renders through `renderToStaticMarkup` and checks the primary heading, key metric
copy and the activity table. Keep mock interactions honest: use buttons with `aria-describedby`
pointing to the visible mock note instead of dead links.

## Rendering and interactivity

Components are server components by default. Add `"use client"` only to an island that needs state, effects, or browser events, and keep that island small; server components can render it. Prefer passing data down as props over client-side fetching.

## Testing seam

Feature tests sit beside the source as `*.test.tsx` and run with Vitest:

```sh
pnpm --filter @belladona/web test
```

Render server components with `renderToStaticMarkup`; that is the current pattern. When a test needs DOM APIs, add the jsdom environment for Vitest. Components that read Next navigation should have `next/navigation` mocked instead of mounting a real router. Keep tests on the feature's public export.

## Page conventions

Keep the skip link and the `<main id="main-content">` target in place so keyboard users can bypass navigation.
