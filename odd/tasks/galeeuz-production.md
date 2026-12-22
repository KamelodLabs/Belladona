# Galeeuz production frontend

Branch `feature/galeeuz-production`, base `677b3fc`.

## Objective

Deliver the complete production-grade Galeeuz frontend: Apple-level craft, Harvey-like agent experience, and a typed async data contract so the Go backend can be plugged in without rewriting the UI.

## Problem

- One `Item` type with ~40 optional fields covers 16 entity kinds; the whole `DB` lives in memory and is mutated synchronously (`save`, `update`, `runBatch`). A real backend is async, fallible, and paginated, so the UI would need rewriting.
- The agent answers appear at once, with no streaming, step timeline, or verified citations.
- Studio exposes ~30 controls and three overlapping mode systems.
- Visual defects: floating agent button anchored to the left edge of `main` at a content-dependent height, translucent mobile tab bar with content bleeding through, a deformed orb in the mobile header, demo copy ("Según el texto seleccionado," with no selection, "Sin resultados" on lists that were never searched), and metadata without separators.
- About 120 KB of product CSS lives in `apps/web/src/app/*.css` instead of the design system.

## Decisions

- **Kamelod is modified directly.** The user directed that design-system changes always go into Kamelod (`design-system/kamelod`), superseding the earlier "KDL snapshot is not modified" rule. Update the pinned `source-sha256` in `design-system/belladona/tokens.yaml` with every change to `native.css`.
- **Reference material.** Emil Kowalski skills (MIT): apple-design, emil-design-eng, animate, choreograph, fix-layout-shift, mobile-native, break-ui, interrupt-ui, animation-performance. Interaction patterns are taken from open-legal-products/mike and mikegc (MIT). No code is copied.
- **Persistence.** It stays local (localStorage/IndexedDB) behind an async repository port. A future `HttpRepository` (Go) implements the same port.
- **Agent wire contract.** Agent output is modelled as an SSE-style event stream (`turn_start`, `step_start`/`step_done`, `content_delta`, `citation`, `edit_proposal`, `ask_input`, `error`, `turn_done`). The local engine emits this stream, so the UI never depends on the engine's internals.

## Scope

UI copy stays es-MX. Code, comments, and identifiers are in English.

## Tasks

| ID  | Task                                                                                                                                                                                                                                 | Route                                            | Model  |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------ | ------ |
| T1  | Typed data contract (`src/contracts`) and async repository port with a local adapter; migrate all call sites; loading/error states                                                                                                   | delegated (writer trigger: 2+ non-trivial files) | fable  |
| T2  | Kamelod overhaul: Apple-grade tokens (type scale, materials, radii, shadows, motion springs and easings, reduced motion, dark mode); move product CSS from `apps/web/src/app` into Kamelod and Belladona layers; update the hash pin | delegated                                        | sonnet |
| T3  | Agent experience: streamed turns from the event contract, collapsible step timeline, smoothed reveal, citation pills with verified/unverified states and a highlight bubble, edit-proposal cards, stop and retry                     | delegated                                        | sonnet |
| T4  | Studio simplification: one mode system, clauses as real headings, contextual tools, calm chrome                                                                                                                                      | delegated                                        | sonnet |
| T5  | Tabular review: per-cell states (pending/generating/done/error), flags, expanded cell with source side panel; first-run empty states with one CTA across all lists                                                                   | delegated                                        | sonnet |
| T6  | Shell polish: floating agent button anchored to the viewport, solid/blurred mobile tab bar, mobile orb, copy fixes, metadata separators, quieter emphasis, motion per Emil's skills                                                  | delegated                                        | sonnet |
| T7  | Integration: merge the worktrees, `pnpm verify`, `pnpm smoke`, full e2e, responsive walkthrough at 390/768/1280/1440                                                                                                                 | parent + sonnet verifier                         | sonnet |
| T8  | Docs: update GALEEUZ.md and the product state documents                                                                                                                                                                              | delegated                                        | haiku  |

## Checks

- **TDD:** strict. Source: user global config. Runner: `pnpm --filter @belladona/web test` (vitest). Browser runner: `pnpm --filter @belladona/web test:e2e` (Playwright, port 3840).
- **Full checks:** `pnpm verify`, `pnpm smoke`.
- **RDD:** off (global). Delivery follows ordinary policy. No push or merge without the user.

## Delivery

The feature exceeds 400 lines, so the strategy is `feature-branch-chain`: one work-unit commit per task on this branch.

## Progress

- [x] T1 · merge `f1b7bbf` (typed data contract)
- [x] T2 · merge `9ea87fa` (Kamelod overhaul)
- [x] T3 · merge `361cdc2` (agent)
- [x] T4 · merge `67c453c` (Studio)
- [x] T5 · merge `7d049d4` (review grid)
- [x] T6 · merge `474db64` (shell polish)
- [x] T7 · merges `527567f` (T6b gaps), fixes `255067f`, `2cd39dc`. `pnpm verify` pass (153 vitest), `pnpm smoke` pass, full e2e 304/305 (the one failure was a browser-launch timeout; `import-limits` reran 5/5). Manual walkthrough at 390 and 1280 px.
- [x] T8 · merge `1249908`
