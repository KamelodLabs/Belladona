# Belladona product design authority

The design authority for Belladona is the Galeeuz redesign in `docs/galeeuz/` (start with
`implementation-spec.md`: tokens, typography, motion, accessibility). Where this document disagrees,
`docs/galeeuz/` wins. What follows records the layering on Kamelod Design Language (KDL), which
remains the system authority for structure, accessibility and quality obligations, and the adoption
history.

## Current workspace decisions

The legal agent owns the root route. The first screen provides a single place to write, choose a matter and inspect sources. Keep deadlines in the calendar and case work in the matter record. Avoid supplementary dashboards, personal shortcut lists and repeated calls to action. Conversation history, audit events and document versions have separate recovery purposes.

Kamelod is the design system and is edited directly. `design-system/kamelod/foundations.css` holds the non-color tokens and baseline (type scale, 4 pt spacing, radii, layered elevation, material recipe, motion, safe areas, touch targets, reduced-motion/transparency/contrast and forced-colors handling); `components.css` holds the Apple-grade controls, fields, overlays and feedback; `native.css` stays the pinned, generated token export. The Galeeuz layer in `design-system/belladona/` is the palette (`theme.css`, the only file that may hold literal colors) plus product layout (`shell.css`, `chrome.css`, `agent.css`, `studio.css`, `editor.css`, `reader.css`, `manuscript.css`, `workbench.css`, `records.css`). `apps/web/src/app/globals.css` only imports them in cascade order. The KDL variable fonts are no longer declared: the interface uses Inter and legal document sheets use Source Serif 4, both served by the app through `next/font`.

Use the A2 product layer in [theme.css](../../design-system/belladona/theme.css) over the pinned KDL base. Neutral chrome, a plum accent, restrained primary actions and quiet row separators keep the working content prominent. Use explicit focus states, retain the user's document typeface (Source Serif 4 by default) and keep mobile navigation reachable. Light, dark and system appearance are local mappings; document sheets stay light in all of them. The native preview's resolver result does not certify the custom theme.

The product manifest at the repository root and the current workspace decisions above supersede the original starter assumptions below. The following sections preserve the adoption history for the original static preview.

## 1. Product purpose and users

- Product: Belladona, a two-app starter monorepo with a Next.js web app and a Go HTTP API. The web
  app renders a static KDL-based SaaS workspace overview at `/`.
- Primary users: contributors, reviewers and evaluators who need a credible dashboard mock and a
  working example of KDL token and component adoption.
- Primary jobs: inspect the overview, compare it with KDL patterns and contracts, run the local
  checks, and use the repository as a starting point for a real product UI.
- Explicit non-goals: live data, authentication, persistence, a web-to-API data flow, client-side
  state, chart or icon dependencies, mobile UI, hosting and deployment, and a custom Belladona
  visual identity.
- Demo data and backend boundary: the overview uses feature-local static mock data. There is no
  database, credentials, API coupling or fetching. The Go API still exposes only `/health`.

## 2. Design direction

- Brand line: the visible `Belladona` wordmark. The geometric mark is a typographic placeholder,
  not an approved logo.
- Personality: calm, operational and specific. The interface should look like a product a finance
  or customer team uses every day, not a marketing page.
- Avoid: invented slogans, more than one accent, decorative gradient identities, stock imagery,
  and controls that pretend to work.
- First-slice experience: an application shell with a desktop sidebar that becomes a horizontal
  top navigation on narrow screens, a top bar with breadcrumb and search, four metric cards, a
  revenue chart, plan usage, a recent customer activity table and a branded not-found page.

## 3. Affinity and identity boundary

- Declared affinity: A0 (Native corporate).
- Inherited from KDL: Native base palette, semantic aliases, light appearance, standard density,
  token semantics, the focus requirement, the component contracts and the typographic families.
- Owned by the product: the manifest, local token and theme mapping, the curated component layer,
  the overview feature and its demo content, the not-found page, documentation and the web shell.
- Explicitly not claimed: endorsement, certification, Kamelod branding or redistribution outside
  owner-authorized products. The product owner confirmed that KDL is their own design system and
  authorized this use; the upstream `LICENSE.md` remains an internal-use policy. Third-party fonts
  and icons keep their own licenses. See [provenance](PROVENANCE.md) and
  [third-party notices](../../design-system/kamelod/THIRD_PARTY_NOTICES.md).

## 4. Visual system

### 4.1 Palette

- Source: pinned KDL Native base at `design-system/kamelod/native.css`, SHA-256
  `0e8bb8c2c785989f8079033cef59e802196e2b06181995306e9b45520cb2d206`.
- Status: base palette; the custom visual identity is deferred.
- Semantic roles in use: canvas for the page background, surface for cards and the sidebar, raised
  and inset surfaces for secondary fills, ink for primary text, secondary for supporting text,
  action/hover/pressed/on-action for the single accent and primary buttons, border and decorative
  for separators, focus for focus rings, and context/on-context for the current navigation item.
- Feedback roles: success, warning, danger and info. `apps/web/src/app/globals.css` maps them to
  local `--success`, `--success-bg`, `--warning`, `--warning-bg`, `--info` and `--info-bg`
  aliases; danger already has KDL aliases. Status badges include text and a dot, so color is never
  the only cue.
- The component layer and global styles use KDL semantic variables only. They do not introduce raw
  palette hex values. The only literal color in the app metadata is the viewport `themeColor`,
  matched to the KDL canvas token.
- Contrast: locally computed WCAG ratios for the pairs used are ink on surface 17.14:1, secondary
  on surface 9.37:1, action on surface 4.85:1, on-action on action 4.85:1, focus on surface
  9.39:1, success on success background 5.74:1, warning on warning background 5.76:1, danger on
  danger background 5.48:1, and info on info background 15.16:1. This is not a full palette or
  status audit; re-check pairs whenever roles or surfaces change.

### 4.2 Typography

- Display: `--kdl-identity-font-display` (`"Space Grotesk", system-ui, sans-serif`), used for the
  wordmark, page headings, metric values and card titles.
- Interface: `--kdl-identity-font-interface` (`"Instrument Sans", system-ui, sans-serif`), used for
  navigation, body copy, controls and table text.
- Technical: `--kdl-identity-font-technical` (`"Source Code Pro", monospace`), used for monetary
  values in the activity table.
- Font source and licenses: the three KDL variable WOFF2 files, their OFL-1.1 license files and
  `PROVENANCE.json` are copied to `apps/web/public/kdl/fonts/`. `components.css` declares them with
  `font-display: swap` and `/kdl/fonts/...` URLs. No font is hotlinked.
- Numeric formatting: `Intl.NumberFormat` formats currency, counts and percentages. Metrics,
  chart labels and table amounts use `font-variant-numeric: tabular-nums`.
- Typography behavior: headings use `text-wrap: balance`, prose uses `text-wrap: pretty`, and long
  labels truncate or wrap without forcing horizontal page overflow.

### 4.3 Geometry, spacing and motion

- Spacing: `apps/web/src/app/globals.css` maps a small local scale to KDL semantic spacing roles
  (`--kdl-semantic-spacing-stack-related`, `stack-content`, `group-default` and
  `section-default`). Components consume `--space-2xs` through `--space-3xl`.
- Radii: compact 4px for chart bars, control 8px for buttons and inputs, container 12px for cards,
  and the capsule radius for badges, avatars and the progress track.
- Control height: the KDL `--control` density alias (40px at standard density). Coarse pointers and
  small screens raise interactive targets to 44px.
- Motion: KDL semantic state, feedback and enter durations with KDL easing primitives. Hover,
  focus and active feedback use explicit property transitions. Cards enter once with a short
  opacity and transform change when motion is allowed.
- Reduced motion: `prefers-reduced-motion: reduce` disables animations, transitions and smooth
  scrolling. No essential meaning depends on motion.
- Focus and target size: `:focus-visible` uses a 2px `--focus` outline with a 2px offset. Buttons,
  navigation links, the search field, the skip link and the table scroll region are keyboard
  reachable.

## 5. Platform expressions

| Platform      | Surface and navigation                                                             | Constraints                                                                    |
| ------------- | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Web           | Next.js App Router; `/` overview and not-found page; sidebar or horizontal top nav | Light only; static demo data; responsive grid; skip link; no client-side state |
| Native mobile | Not implemented                                                                    | Out of scope; the web shell is responsive                                      |
| Other         | Go API JSON only                                                                   | No UI tokens                                                                   |

The document sets `data-theme="light"` and `data-density="standard"`. The viewport `color-scheme`
is `light`, and `themeColor` matches the KDL canvas so browser chrome follows the supported
appearance.

## 6. KDL mapping

- Pinned KDL version: 2.0.0-dev.1.
- KDL source: `design-system/kamelod/native.css` from upstream commit
  `6cd17aac8506272f8413b7bb396633d7d1e8ab51`.
- Local KDL checkout: commit `e805964` (a local hygiene commit that does not change
  `native.css`). The copied token file remains byte-identical to the `6cd17aa` pin.
- Product manifest: [kamelod.product.yaml](../../kamelod.product.yaml), with
  `resources.adoption-scope: tokens-and-components`.
- Blueprints: none declared. The starter does not implement B02.
- Extensions: none.
- Component and pattern contracts used: application shell, navigation, card, metric, table, badge,
  button, progress and icon. The overview also follows the dashboard-overview pattern direction
  without copying its gallery markup or scripts.
- Local component layer: [components.css](../../design-system/kamelod/components.css), adapted
  from KDL `examples/shared/reference.css` and the component contracts. It includes only the rules
  this mock needs and is not a canonical KDL distribution.
- Local primitives: none. `apps/web/src/app/globals.css` maps spacing, radius, motion, surfaces and
  feedback roles to KDL semantic variables.
- Local token and theme files: [tokens.yaml](../../design-system/belladona/tokens.yaml) and
  [theme.yaml](../../design-system/belladona/theme.yaml).
- Traceability: major regions carry `data-kdl-component` attributes for the application shell,
  navigation, card, metric, table, badge and button.

## 7. Theme status and resolver limitations

- Theme descriptor: light appearance, standard density, Native base palette.
- Resolver result: accepted by KDL 2.0.0-dev.1 (`python tools/kdl.py resolve --product <manifest>`,
  exit 0). The resolver returned a light/standard token set with the limitation `Native A0 only; no
product override or extension resolution.` The `brief` command also exited 0 with no product
  warnings.
- Unsupported context: system and dark appearance, amoled appearance, custom themes, extensions and
  A1-A4 affinity are not resolved by this preview.
- Local mapping: light is explicit in the manifest and the document attributes. System and dark
  appearance are deferred, not silently reported as resolved.
- Evidence boundary: resolver acceptance covers the A0/Native context, not visual, usability or
  accessibility certification. The overview is a static mock with illustrative data. It was
  rendered in Chrome at 1440, 820, 390 and 320 CSS-pixel widths with no page-level horizontal
  overflow; this is screenshot inspection, not human visual approval. No automated browser E2E,
  screen-reader session or full contrast audit is claimed.

## 8. Conventions

- Code identifiers, file names and documentation: English, lower-case file names, and KDL alias
  names rather than raw palette values.
- Visible product language: English sentence case. Copy is specific and plain; no placeholder
  names, slogans or invented urgency.
- Directory and modularity rules: route → feature → shared in the web app. The design system lives
  at the repository root and product docs live under `docs/design-system/`. The overview owns its
  static data inside the feature.
- Interaction rules: real links use `next/link`; non-current navigation items are `<span>`
  placeholders, not dead `href="#"` links. Non-functional mock controls are buttons or text marked
  as mock and described by the visible note.
- Icons, fonts and assets: the three KDL variable fonts are bundled locally; selected Lucide icons
  are inline SVG components with a 24px viewBox, 2px stroke and `currentColor`. No image assets,
  icon packages or external hotlinks are used.
- Accessibility: semantic landmarks (`aside`, `nav`, `header`, `main`, `section`, `table`), one
  `h1`, card headings as `h2`, scoped table headers, a caption, visible focus, 44px targets on
  coarse pointers and small screens, reduced-motion handling and non-color status cues.
- Test and verification commands: `pnpm docs:check`, `pnpm format:check`,
  `pnpm --filter @belladona/web test`, `pnpm --filter @belladona/web run build`, `pnpm verify` and
  `pnpm smoke`.

## 9. Identity backlog

- [ ] Product promise, audience and verbal DNA beyond the dashboard demo.
- [ ] Confirmed affinity beyond the temporary A0 Native baseline.
- [ ] Approved palette and tested contrast evidence for a product identity.
- [ ] Typography pairing review beyond the inherited KDL families.
- [ ] Approved logo, mark and app icons to replace the typographic placeholder.
- [ ] Imagery and illustration rules.
- [ ] Motion signature and reduced-motion evidence for richer interactions.
- [ ] Manifest and theme status update after approval.
- [ ] Human visual, keyboard-only and screen-reader evidence for the overview.
- [x] Owner-authorized use confirmed for Belladona; third-party asset licenses are recorded.

Use the repository [identity checklist](identity-checklist.md) before changing the base palette.
Update the manifest, theme and this document together when Belladona moves from the base palette to
its own identity.
