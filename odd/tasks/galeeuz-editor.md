# Galeeuz legal editor

Location: odd/tasks/galeeuz-editor.md. Local feature-branch-chain from 9ee5a7c via codex/galeeuz-editor. No push, merge, API changes, new UI frameworks or live data. Scope: web editor, templates, tests and docs. KDL, Mexican Spanish, keyboard, touch and reduced motion throughout.

## Baseline and evidence

Edge /studio/doc0: 1440×900, 23 toolbar + 5 review controls; 468 px text column, writing starts y=352. At 390×844 y=395. Inserting a variable left a literal marker in TXT. Code inspection: tools substitute plain text separately; chat fabricates edits from selected text. These are high priority data fidelity risks.

Public references (not private product tests): [Docs](https://support.google.com/docs/answer/13584275) for shared fields; [Clio](https://help.clio.com/hc/en-us/articles/9285493193115-Get-Started-With-Custom-Fields) for typed legal data; [Gavel](https://help.gavel.io/articles/test-your-workflow) for repeated template tests. [Word](https://support.microsoft.com/en-gb/word/copilot/edit-rewrite-content), [Notion](https://www.notion.com/da/help/guides/notion-ai-for-docs) and [Tiptap](https://tiptap.dev/docs/ai/ai-toolkit/client/agents/review-changes/suggestions) inform selection, keyboard and preview. [Emil](https://raw.githubusercontent.com/emilkowalski/skills/main/skills/emil-design-eng/SKILL.md) informs anchored menus, immediate keyboard feedback and restrained motion, not theme replacement.

## Journey matrix

- [x] E1 Typed legal fields. Reuse repeated variables; validate text, date, number, MXN and choices. Preserve legacy nodes and marks. Test invalid inputs and missing matter data.
- [x] E2 Insert and fill. Use @ and accessible alternative, edit once across occurrences, correct missing values, preserve drafts and undo. Test keyboard, touch and reload.
- [x] E3 Templates and output. Save reusable rich templates and generate independent copies with selected matter data. No prior values leaking between matters. Check two datasets, originals, pending fields and export.
- [x] E4 Contextual drafting. Replace canned AI actions with inline instructions via keyboard and touch, review and reject before applying, protect stale ranges and structure, distinguish local demo and connected model. Test cancellation and errors.
- [x] E5 Writing workspace. Reduce permanent controls and sidebars; keep advanced actions reachable. Test editor compatibility, measurements and mobile. Run full checks.

- [x] E6 Protect pasted fields, concurrent edits and live reader transitions; exercise clipboard and multiple tabs, then repeat production checks.

All units delegated direct (coordinated changes and browser work). No strict TDD setting found; regression first, pnpm --filter @belladona/web test, check-types, focused Playwright Edge and diff check. Final pnpm verify and pnpm smoke. RDD off globally. Forecast 1,400–2,200 authored lines; one local child per cohesive slice, review size tracked, no PRs. Next: local evaluation.

E1 | editor-fields. Typed data separate from the display string; retain marks and leading zeros. RED missing module → 17/17 web tests, types, package lint and diff pass. Risk medium (generated AGENTS excluded).

E1 2f7c958 (337). E2 | editor-insert. Edge fields RED → 2/2 (keyboard, mobile, undo, repeated fields, email boundary, reload, reader); 17/17 unit tests, types, targeted lint and diff clean. Medium risk. Keep picker with tests locally; before a PR split reusable value control or seek size approval (>400).

E2 519d668 (428). E3 | editor-templates. Edge template/pending tests initially failed → 4/4 across two matters, TXT, DOCX and print guard. 18/18 unit tests, types, targeted lint and diff pass. Medium risk. Static text/images still require manual review. Draft form values survive scope switching, not reload.

E3 0bfde14 (375). E4 | editor-drafting. Edge drafting initially failed → 3/3 including simulated transport boundaries; 18/18 unit tests, types, lint and diff pass. Medium risk. Single uniform text range only; no live model test. Local rules identified separately. Before PR split transport refactor or request size approval.

E4 6df0d77 (474). E5 | editor-workspace. Edge production 75/75, smoke 4/4, web build, 18 unit tests, types and lint passed. Toolbar 23 → 7, width 468 → 673, desktop y=177, phone y=186, no page overflow. Medium risk. Before PR separate toolbar and layout changes (>400). Initial verify blocked by untracked Next-generated AGENTS. Follow-up E6 required for concurrent changes, field paste and role transitions.

E5 b222c13 (714). E6 | editor-safety. Reproduced all three failures. Paste uses destination values or pending; external revisions and role changes reset stale editor state. Edge safety + fields 5/5; unit 18/18, types, focused lint and diff clean. Medium risk. Local tabs are not transactional collaboration.

## Evaluation at 8fe1d7b

Implementation totals 2,560 authored additions and deletions across six local units (E6: 232). No delivery operations. Generated apps/web/AGENTS.md remains untracked and unchanged.

1. Open /studio/doc0. Type @ at a word boundary, choose a linked field or create a custom field. Insert it again and edit one occurrence. Undo and reload.
2. Save via Archivo → Guardar como plantilla. Review static content. Open the template and prepare drafts for two different matters. Confirm correct names and MXN values. Pending fields prevent final output, not editable JSON.
3. Select uniform text and use Ctrl/⌘ J, or type / on an empty line. Without a model try “Simplifica” on redundant text or “Escribe: texto”. Reject, revise or apply and undo. Model transport was mocked; no live model exercised.

Final checks: pnpm --filter @belladona/web build passed; pnpm smoke 4/4; pnpm --filter @belladona/web test:e2e --reporter=list 78/78 in Edge without retries. pnpm verify passed in a detached clean checkout with cached Go 1.26.11 explicitly selected after offline toolchain discovery failed. The primary checkout still has the generated docs guard conflict. No physical phone or hosted CI tested.
