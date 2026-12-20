# Studio writing redesign

Location: odd/tasks/studio-writing.md. From a74b0df via codex/studio-writing. Feature-branch-chain locally only. No publishing, merging, API changes, dependency upgrades or real client data. Retain KDL and Mexican Spanish. Preserve existing Next-generated apps/web/AGENTS.md and user sessions.

## Evidence and journey checks

Shared .find border and offset input focus reproduced in Edge at 1440 and 390 px. Prior implementation interrupts @ with a modal. Public [DOCX](https://template.tiptap.dev/docx) and [Agent](https://template.tiptap.dev/page-ai-toolkit) demos inspected in Edge: compact grouped controls over a centered page and one contextual assistant. Use [GitHub comparison](https://docs.github.com/en/pull-requests/how-tos/commit-changes/comparing-commits) as a reference for explicit older/newer selection, not Git terminology in the UI.

- [x] E1 Shared controls: one visible focus indicator, no inset misalignment. Audit similar compound inputs, clipping and keyboard focus across frontend. Check desktop, mobile, keyboard, clear buttons and contrast.
- [x] E2 Inline fields: keep cursor in prose while typing @, filter and accept by key or touch, cancel safely. Remove standalone field button and modal interruptions. Keep typed fields, undo and paste safety.
- [x] E3 Agent: one conversational entry point with selection context, review and cancellation. Remove redundant drafting surfaces. Preserve stale checks, matter isolation and honest offline behavior.
- [x] E4 Versions: named history with author and time, compare two revisions including current, meaningful additions/deletions, preview and restore as a new version. Verify cancellation and prior drafts.
- [x] E5 Writing layout: centered document, grouped toolbar, selection formatting, distraction-free mode, keyboard and mobile. Check visuals and regressions.

- [x] E6 Reproduce and prevent agent scope changes in unassigned documents. Verify an inferred case cannot redirect a document conversation or hide replies.

Delegated direct for every unit (multi-file implementation and real browser validation). Strict TDD not explicitly configured; regression first, pnpm --filter @belladona/web test, check-types, focused Edge tests, lint and git diff --check. Final verify, build, full Playwright and smoke. RDD disabled globally. Forecast 1,500–2,400 authored changes; use local slices and review sizing before any future PR. Next: local evaluation.

E1 | studio-focus. Replaced conflicting wrapper and input rings with a single visible outline, kept independent sibling actions. Edge input-focus 4/4 (1440 and 390, forced colors, keyboard and six additional mobile routes), web tests 18/18, build, types, targeted lint, format and diff pass. Medium risk.

E1 1bead03 (167 changes). E2 | studio-mentions. Replaced modal with caret suggestions and nonmodal field forms. Corrected focus, Escape and composition regressions. Edge fields, editor-safety, templates, input-focus, drafting and workspace-writing 18/18, web unit 18/18, types, build, lint, format and diff pass. Medium risk. Keep cohesive locally; split picker logic from surface for any future PR.

E2 328f8df (657). E3 | studio-agent. One composer and thread selector. Separate edit requests, explicit review, abort and pending question recovery tested. Edge drafting, workspace, editor-safety, agent, isolation, fields and input-focus 48/48; web unit 18/18, build, types, targeted lint, format and diff pass. Medium risk. Mock transport only. Separate chat state, integration and layout before any PR; component reindentation included.

E3 8df1d51 (1,191). E4 | studio-history. Named snapshots, word diffs and rich preview. One restore write appends both recovery and restored snapshots without reindexing citations. Edge history, isolation, workspace and editor-safety 31/31; unit 18/18, build, types, lint, format and diff pass. Medium risk. Separate restore and comparison slices for future PR. Style changes flagged, not individually diffed.

E4 221cef6 (648). E5 | studio-canvas. Centered paper, focus mode, compact agent and selection controls. Corrected unstable BubbleMenu options, account truncation and 320 px controls. Edge 40/40 and 7/7 final narrow checks; unit 18/18, build, types, targeted lint, format and diff pass. Medium risk. Split toolbar from canvas and shell before any PR. Full independent verification pending.

E5 11a5b27 (1,004). Clean detached checkout with cached Go 1.26.11: pnpm verify passed (31 tooling, 18 web, 3 Go packages, lint, types, build), smoke 4/4 and Edge 97/97. E6 | studio-scope. Reproduced unintended scope switch when removing last attachment; now an unassigned document cannot infer another matter. Final pnpm --filter @belladona/web test:e2e --reporter=list on fresh production build 98/98, pnpm smoke 4/4, web unit 18/18, types, targeted lint, format and diff clean. Medium risk. No live model or physical phone. No publication, GitHub changes or merges.

## Local handoff

E6 e961c34 (112 changes). Six implementation units, 3,779 cumulative additions and deletions including tests and tracking. The local tip contains the entire chain. The clean-checkout verification left ignored cache files under .turbo/canvas-11a5b27. The original untracked apps/web/AGENTS.md remains unchanged. No remote CI or deployment.

- Shared surfaces: product.css, overview.tsx. Studio: studio.css, studio.tsx, toolbar.tsx, field-picker.tsx, assistant.tsx, drafting.tsx, version-history.tsx, model.ts, store.ts.
- Browser coverage in apps/web/e2e: input-focus, fields, templates, editor-safety, drafting, history, isolation, workspace-writing.
- Final checks: pnpm --filter @belladona/web test, pnpm --filter @belladona/web check-types, pnpm --filter @belladona/web build, pnpm smoke, pnpm --filter @belladona/web test:e2e --reporter=list and git diff --check a74b0df passed. Full pnpm verify was run before E6 only.
