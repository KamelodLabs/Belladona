# Galeeuz iteration 6 — evaluation with fictional data

Location: odd/tasks/galeeuz-iteration-6.md. Base: origin/dev f46795b (includes 453b489 and f0e257b).
Goal: let a Mexican law firm evaluate the frontend without services or a model. Preserve KDL, Spanish (Mexico), reduced motion and keyboard support. No API work, migrations, publishing, deployment or real integrations.

## Journey matrix and work units

All units: delegated direct (multi-file behavior plus regression tests; browser verification). Preserve drafts, isolate matters and check error recovery before optimizing speed.

- [x] T1 — Create and find the correct matter. Select existing client + type another → silent reassignment (critical); linked email → no results (high). Make association unambiguous, support correction and linked contact lookup. Test both modes, cancellation, repeated submits, name/folio/email/phone and isolation.
- [x] T2 — Start and configure safely. Back then forward loses firm name (high); reader sees creation action; Drive toggle implies a connection. Preserve onboarding inputs, verify skip and permissions, identify simulated settings locally. Check profile, team, privacy, support, security, usage, notifications, appearance and reload.
- [x] T3 — Manage matters in context. Verify saved views, stages, deadlines, activity, client editing and bulk selection across filters. Exercise hidden rows, cancel/undo, keyboard, mobile and recovery. Fix confirmed gaps; protect working paths.
- [x] T4 — Evaluate remaining routes and secondary controls. Check editor, files, agent, scheduling, access and portal with mock data, focus, drafts, reduced motion and responsive layouts. Document evidence and rerun empty/active scenarios and regression checks.

## Evidence and plan

Edge via Playwright, 1440×900: 41 paths, no page errors or horizontal overflow; not all dynamic variants tested. T1/T2 issues observed in browser. Warm /cases → New → fill subject → Create → detail: 3 actions, one required input, one automated observation each: active 1147 ms, empty items 782 ms. Not user performance data. No reference zip found in repository.

Public references only (not private UX): [Mike](https://github.com/open-legal-products/mike) matter context → T1 isolation; [Linear](https://linear.app/docs/display-options) views → T3 filtered IDs; [Apple](https://developer.apple.com/design/human-interface-guidelines/undo-and-redo) specific undo → T3 last operation only. T4: [Drive](https://support.google.com/drive/answer/2563044) keyboard preview and [Grok](https://grok.com/help/files-and-data/how-do-i-upload-files-to-grok) attachments → preserve focus and drafts; [Tasks](https://help.openai.com/en/articles/10291617-scheduled-tasks-in-chatgpt), [Claude](https://support.claude.com/en/articles/13854387-schedule-recurring-tasks-in-claude-cowork) and [Hermes](https://github.com/NousResearch/hermes-agent/blob/main/cron/jobs.py) → check pause/resume, next execution and duplicate runs where applicable.

Doctor passed with Go warning; pnpm install --frozen-lockfile passed. No explicit strict TDD setting found; use regression-first checks. Runner: pnpm --filter @belladona/web test. Also run browser checks, pnpm verify and pnpm smoke as applicable. RDD off (global). Forecast: 450–600 authored changes for initial fixes and tests alone; delivery feature-branch-chain, local only. Next: local evaluation only.

T1 | codex/galeeuz-6-records → codex/galeeuz-iteration-6. Explicit client mode, synchronous duplicate protection, linked contact lookup. Edge client-link 3/3 after initial failing email test, workspace matter 1/1, unit 14/14, typecheck and diff clean. Risk unassessable with untracked paths; independently verified. Remaining: two saves on storage failure.

T1 2348fd5 (251 lines). T2 | codex/galeeuz-6-settings → records. Retain both setup steps, skip without overwriting, distinguish demo integrations and reader actions. Settings inspected in code; Edge preferences 3 initial failures → 5/5; unit 14/14, types and diff clean. Medium risk, RDD disabled. Team, support, second factor and usage variants not exhaustively exercised.

T2 11aeb5e (262 lines, cumulative 513). T3 | codex/galeeuz-6-context → settings. Cross-tab filtering exposed hidden selection. Limit operations to visible rows, undo only changed favorites and stages, confirm saved view replacement and remove duplicate activity links. Edge context initially failed → 4/4 including emulated mobile and keyboard; unit 14/14, types, targeted lint and diff clean. Medium risk, RDD disabled.

T3 d13dc2e (255 lines, cumulative 768). T4 | codex/galeeuz-6-evaluation → context. High priority: guard folders and tabs, isolate agent threads, confirm restores, recheck link validity and resolve T1 storage risk with one write. Edge isolation: 3 initial failures → 5/5. Unit 14/14, types and diff clean. Medium risk, RDD disabled.
