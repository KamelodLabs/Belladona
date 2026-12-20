# Legal document workflow

Location: odd/tasks/studio-legal.md. Local feature-branch-chain from f6cd94f via codex/studio-legal. No push, publication, merge or API work. Preserve unrelated files, app data and server on port 3000. KDL, Emil design principles, Mexican Spanish, keyboard, mobile and reduced motion. No new component libraries.

## Baseline

Ten user screenshots show crowded commands, a native insertion list, duplicate panel selectors, technical export choices, clipped explorer names, and previews squeezed into small scrolling columns. Edge probes: [DOCX](https://template.tiptap.dev/docx) enabled comments on selection and inserted a footnote; [Agent](https://template.tiptap.dev/page-ai-toolkit) offered table dimensions and an inline suggestion, kept it on Escape and reverted it on Reject. Neither demo opened a slash menu. Galeeuz immediately inserted 3×3 and opened instructions on slash. Retain the requested shortcut; use [Tiptap slash navigation](https://tiptap.dev/docs/ui-components/components/slash-dropdown-menu) as guidance. [Word](https://support.microsoft.com/en-us/word/using-modern-comments-in-word) informs anchored discussions and [GitHub](https://docs.github.com/en/repositories/viewing-activity-and-data-for-your-repository/using-the-activity-view-to-see-changes-to-a-repository) informs history-first comparison.

## Journey matrix

- [x] E1 Format and insert. Replace the native laundry list with grouped, discoverable tools and keyboard/touch table dimensions. Keep less frequent functions, no duplicate permanent controls.
- [x] E2 Open and deliver. Simplify header, explorer and exports. Prioritize Word and print to PDF; gate technical copies, preserve originals and pending-field checks. Replace ambiguous source selector with explicit side reference from explorer.
- [x] E3 Comment in context. Word-like anchors, drafts, posting, replies, resolve/reopen and selection navigation, protect identical and changed excerpts. Remove redundant review switches.
- [x] E4 Read documents. Shared readable rich previews in all applicable surfaces. Preserve permission, scope, historical snapshots and original binaries. Verify mobile and long documents.
- [x] E5 Explore versions. History first; open full-sized revisions and comparison with change navigation, no nested text boxes. Preserve safe restore and version identity.
- [x] E6 Ask the agent. Improve slash and selection, one input, explicit review and cancellation; preserve literal input and context. Final responsive and regression checks.

- [x] E7 Fix delayed menu focus stealing table selection, specify print margins and retest full production suite, keyboard grid and generated A4 output. Delegated direct (CSS, toolbar and browser checks).

Each unit delegated direct (multi-file behavior and browser proof). Strict TDD not configured, regression first. Run pnpm --filter @belladona/web test, check-types, targeted lint, git diff --check and Edge scenarios per unit. Final clean pnpm verify, smoke and full Edge suite. RDD globally off. Forecast 2,500–4,500 authored changes; re-slice units over 400 before any future PR. Next: local evaluation.

E1 | legal-toolbar. Grouped content, legal references and advanced tools. Choose table dimensions before insertion and show editing commands in cells. Edge 26/26 plus 3/3 repeats, web 18/18, build, types, lint, format and diff pass. Medium risk; separate table tools and formatting before a future PR.

E1 8c548d2 (990). E2 | legal-delivery. Single desktop header, explicit reference and outline targets, Word and browser PDF first. Protected Library row against disclosure clicks. Edge 39/39, unit 18/18, build, types, lint, format and diff pass. Browser print invocation only. Medium risk; split delivery, header and explorer before PR.

E2 cb731a0 (1,013). E3 | legal-comments. Threaded comments anchored to exact ranges, explicit posting, replies and reopening. Mark changed ranges instead of guessing. Unposted drafts survive closing the rail, not reloading. Edge 25/25 then comments and focus 9/9, web 18/18, build, types, lint, format and diff pass. Medium risk. Split anchors, UI and shared input styling before PR.

E3 404343c (1,006). E4 | legal-reader. Passive rich reader, zoom, historical snapshots, PDF original preserved. Edge 41/41 including seven preview scenarios; web 18/18, build, types, lint, format and diff pass. Public copies stay plain text and external media are omitted. Medium risk; split reader, consumers and snapshot tests before PR.

E4 105328e (957). E5 | legal-history. Timeline opens a wide reader or comparison against current with optional revision switch, previous/next replacement navigation and recoverable restoration. Edge 27/27 after correcting inconsistent fixture, web 18/18, build, types, lint, format and diff pass. Medium risk; split timeline and comparison navigation before PR.

E5 5a69db6 (748). E6 | legal-commands. One anchored composer for slash or selection, literal slash, explicit review and reject, Escape preserves pending changes. Edge 55/55, unit 18/18, build, types, lint, format and diff pass. Model calls mocked. Medium risk; split positioning from suggestion workflow for PR. Independent full checks pending.

E6 bfcc4cf (468). Clean pnpm verify passed, pnpm smoke 4/4. Edge initially 122/123: delayed toggle stole grid focus. E7 | legal-output. Scoped 20 mm print margins, retained nested keyboard focus. Both reproduced then 6/6 repeated Edge checks and 124/124 full production tests passed. PDF left/top 20.11/20.19 mm, no private comments or pending proposals. Web 18/18, build, types, lint, format, smoke and diff pass. Medium risk.

## Local handoff

E7 404cc8f (64). Seven implementation commits, 5,246 cumulative additions and deletions including tests, moves and tracking. No push, merge or release. Public references guided interactions only. No remote model, hosted CI, physical phones or Word desktop tested. The detached verification registered no remaining checkout; ignored files may remain in .turbo/review-bfcc4cf. Preexisting apps/web/AGENTS.md preserved.

Final commands: pnpm --filter @belladona/web test, pnpm --filter @belladona/web check-types, pnpm --filter @belladona/web build, pnpm smoke, pnpm --filter @belladona/web test:e2e --reporter=list and git diff --check f6cd94f passed. Full pnpm verify ran at bfcc4cf only.

Changed under apps/web:

- src/app: globals.css, product.css, reader.css, studio.css.
- src/features/overview: assistant, comment-anchors, comments, delivery, drafting, file-row, files, model, overview, reader, records, review, sharing, store, studio, table-tools, toolbar, tools, ui, version-history.
- e2e: comments, delivery, drafting, editor-safety, fields, history, input-focus, isolation, reader, templates, toolbar, workspace-writing, workspace.
