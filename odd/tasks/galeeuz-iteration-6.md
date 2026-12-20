# Galeeuz iteration 6 — evaluation with fictional data

## Local evaluation handoff

T4 ccb69d5 (333 lines, cumulative 1,101 through implementation). Current tip includes all four units. No publication or merge. The tracker stays at f46795b until integration is approved.

| Goal                       | Failure or decision                             | Evidence and recovery                                                                                    |
| -------------------------- | ----------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Create a case once         | Critical: stale contact inputs or double submit | client-link: switch modes and back, submit twice; one intended association.                              |
| Recover from full storage  | Critical: partial case/client persistence       | isolation: injected quota error left zero persisted records; retry saved both.                           |
| Find a case by contact     | High: missing linked matches                    | client-link and context: search by linked details, correct email and repeat.                             |
| Configure later            | High: back navigation lost input                | preferences: go back and forward, finish or skip; confirm persistence and unchanged settings on skip.    |
| Understand demo boundaries | High: simulated Drive looked connected          | preferences: toggle and reload; check reader restrictions, export cancellation and confirmation.         |
| Manage a filtered list     | High: external update hid selected row          | context: apply and undo batch; hidden record excluded. Cancel view replacement; previous query retained. |
| Change stage on mobile     | Medium: losing context                          | context: verify filter and undo after stage change.                                                      |
| Work in a different matter | Critical: prior messages or tabs could follow   | isolation: switch scope, verify separate thread and reject mismatched editor tab.                        |
| Restore document           | High: draft overwrite                           | isolation: cancel restoration and retain draft.                                                          |
| Deliver a file             | Critical: revoked link during upload            | isolation: revoke in flight and confirm link stays revoked.                                              |

Final warm Edge observation at 1440×900: active 945 ms, empty items 249 ms. Same three actions and one required input. Single observations, not proof of speedup. Emulated 375×812 with reduced motion: no horizontal overflow or active motion over 5 ms at sampling across eight probes (client creation, clients, library, integrations, onboarding, firm, assistant, calendar).

- `pnpm --filter @belladona/web test:e2e --reporter=list` (Edge): 66/66, including 17 new tests.
- `pnpm verify`: passed, including 31 tooling tests, 14 web tests, Go checks, lint, types and production build.
- `pnpm smoke`: 4/4. `git diff --check origin/dev`: clean.
- Local only. No physical mobile device, private third-party interfaces, live integrations, real server authorization or hosted CI tested. Demo role controls are not a security boundary.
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
