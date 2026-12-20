# Studio document design and page views

Location: odd/tasks/studio-paper.md. Local feature-branch-chain from 08007bd via codex/studio-paper. Preserve KDL, es-MX, local data and accessibility. No external uploads, live models, paid extensions, publication, merging or API changes. Leave port 3000 and untracked apps/web/AGENTS.md alone.

## Evidence and scope

Edge 1280×720, supplied links: [Document Editor](https://labs.tiptap.dev/document-editor/d/f51ad130-6312-4175-baf6-8ca7ba455a9e) offered collapsible groups, contextual properties, page pairs and continuous reading with the same 792 words. [Agent](https://template.tiptap.dev/page-ai-toolkit/10e86cfe-6891-4622-b825-87ba1ec7f9da) exposed selection shortcuts near a compact composer. Galeeuz estimated pages from height; zoom resized text. Prioritize reliable paper settings and output before expanding the toolbar. Use a single editable document. Do not promise Word layout equivalence.

[Hick](https://lawsofux.com/hicks-law/) and [Jakob](https://lawsofux.com/jakobs-law/) motivate a compact default with familiar optional tabs. [Proximity](https://lawsofux.com/law-of-proximity/) groups controls near selection. [Drawer](https://component.gallery/components/drawer/), [segmented control](https://component.gallery/components/segmented-control/), [button group](https://component.gallery/components/button-group/) and [slider](https://component.gallery/components/slider/) inform interaction, not visual dependencies. [Pagination constraints](https://tiptap.dev/docs/pages/core-concepts/limitations) motivate scoped print and preview checks.

## Journey checks

- [x] E1 Document inspector: Carta/A4/Oficio with dimensions, orientation, validated margins, headers, footers and numbering. Preserve on reload, templates and versions. Test apply/cancel, read-only and isolation.
- [x] E2 Output: share layout with printing and DOCX. Validate actual PDF sizes, margins, multiple pages, breaks, header/footer, page numbers, XML, and exclusions.
- [x] E3 Views: independent visual zoom, fit width and continuous writing, paged and facing-page preview, navigation and honest count. Test long documents, tables, cursor, mobile and content integrity.
- [x] E4 Formatting: useful contextual properties for selection, real typography controls and style previews. Verify formatting survives editing, reader and output.
- [x] E5 Workspace: compact default, optional pinnable grouped ribbon, efficient keyboard, touch and desktop, clear save status. Avoid duplicate controls, protect focus mode and writing space.
- [x] E6 Agent: selection-aware quick actions, review, cancel, preserve scope, no misleading simulation or duplicate chat. Verify full product and screenshots.

- [x] E7 Show stored headers and footers before restoring older versions. Flag changes to running text even when the document body is unchanged. Verify cancel, restore and exported contents.

Each delegated direct (multi-file and Edge verification). No strict TDD setting found; tests first. Run pnpm --filter @belladona/web test, check-types, targeted lint, Edge tests and git diff --check per unit. Final clean pnpm verify, smoke and full browser suite. RDD disabled globally. Forecast 3,000–5,000 authored changes; split oversized units before any future PR. Next: local evaluation.

E1 | paper-layout. Physical dimensions in mm with cm controls and explicit 8.5 × 13 inch Oficio. Template copies omit private header/footer text. Edge 21/21, web unit 18/18, build, types, lint, format and diff pass. Medium risk; separate inspector and persistence before PR.

E1 df7bff0 (686). E2 | paper-output. Real Edge PDF: three 936 × 612 pt landscape Oficio sheets, 30 items and page numbers; DOCX XML, relationships and PAGE verified. Edge 15/15; web 18/18, build, types, lint, format and diff pass. Medium risk. No desktop Word; browser print settings can override CSS.

E2 f4b25e1 (353). E3 | paper-views. Measured, read-only single and facing pages separate from one editable flow. Tested manual breaks, 64 rows, zoom 125%, mobile, field and agent positioning. Edge 35/35 and 3/3 after final adjustment. Web 18/18, build, types, lint, format and diff pass. Medium risk. Split zoom and pagination before PR.

E3 79ff66a (889). E4 | paper-styles. Shared allowlist for styles in editing, preview and export. Mixed states, semantic styles, marks, comments, undo and output checked. Edge 34/34; unit 18/18, build, types, lint, format and diff pass. Medium risk; split typography support and controls before PR. Desktop Word fonts not verified.

E4 b66f2bb (805). E5 | paper-ribbon. Optional ribbon, contextual table tab, save errors and responsive keyboard controls. Corrected visible value names and three breakpoint regressions. Edge 63/63 after fixes, unit 18/18, build, types, lint, format and diff pass. Medium risk; separate shared controls, layout and keyboard work for PR.

E5 8c18e89 (1,304). E6 | paper-agent. Separate deterministic replacements from model prompts; warn on changed numbers and negation. Two unit regressions and one Edge regression corrected. Web 21/21, Edge 45/45, build, types, lint, format and diff pass. Medium risk. Mock transport, no real model. Independent full proof pending.

E6 dfc7b0a (322). Clean pnpm verify (31 tooling, 21 web, 3 Go packages), pnpm smoke 4/4 and production Edge 148/148 without retries. E7 | paper-history. Reproduced missing historical header, then confirmed preview, comparison, restore, cancellation, backup, DOCX and public isolation. Edge 27/27 focused, web 21/21, types, production build, smoke, lint, format and diff pass. Medium risk. Full suite not repeated after this adjustment.

## Local evaluation

E7 2d7128c (308). Total across seven implementation units: 4,667 additions and deletions including tests and tracking. No publication or merge. Test with Ctrl+F1, Disposición, Vista and Ctrl+J. Editing uses one continuous tree; one- and two-sheet review is read-only and can differ from Word. Not tested on physical phones, desktop Word or a live model. Existing untracked apps/web/AGENTS.md preserved; ignored verification cache remains under .turbo/review-dfc7b0a.

Full run at dfc7b0a: node scripts/doctor.mjs (detached HEAD warning), pnpm install --offline --frozen-lockfile, pnpm verify, pnpm smoke and pnpm --filter @belladona/web test:e2e --reporter=list. Final revision: pnpm --filter @belladona/web test, pnpm --filter @belladona/web check-types, pnpm --filter @belladona/web build, pnpm smoke, focused Edge history/paper/reader/output/isolation, git diff --check 08007bd.

Changed under apps/web: e2e/{output,paper,ribbon,selection-agent,styles,views}.e2e.ts; src/app/studio.css; src/features/overview/{delivery,drafting,drafting.test,engine,extensions,files,model,overview.test,page-views,paper-settings,paper,reader,ribbon,selection-properties,studio,toolbar,tools,typography,ui,version-history}.
