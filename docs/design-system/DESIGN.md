# Belladona product design authority

This document records the product design decisions that sit on top of Kamelod Design Language
(KDL). It is the design authority for the Belladona implementation; KDL remains the system authority
for structure, accessibility and quality obligations.

## 1. Product purpose and users

- Product: Belladona, a two-app starter monorepo with a Next.js web app and a Go HTTP API.
- Primary users: contributors, reviewers and evaluators of the starter.
- Primary jobs: run the web page and health API, verify the baseline checks, and use the repository
  as a starting point.
- Explicit non-goals: end-user product features, mobile UI, hosting and deployment, authentication,
  data persistence, and a custom Belladona visual identity.
- Demo data or backend boundary: one static home page and a health endpoint. There is no database,
  credentials or web-to-API data flow.

## 2. Design direction

- Brand line: none supplied. The pinned KDL Native base palette is the current visual direction.
- Personality: quiet, functional and content-first.
- Avoid: an invented logo, palette, type pairing, icon set, marketing voice or Kamelod branding.
- First-slice experience: one semantic page with a skip link, `<main id="main-content">` and the
  `Belladona` heading, styled only through KDL semantic tokens.

## 3. Affinity and identity boundary

- Declared affinity: A0 (Native corporate).
- Inherited from KDL: Native base palette, semantic aliases, light appearance, standard density,
  token semantics and the focus requirement.
- Owned by the product: the manifest, the local token and theme mapping, documentation and the web
  shell.
- Explicitly not claimed: endorsement, ownership, certification, Kamelod branding or redistribution
  rights. KDL `LICENSE.md` is an internal-use policy; see [provenance](PROVENANCE.md).

## 4. Visual system

### 4.1 Palette

- Source: pinned KDL Native base at `design-system/kamelod/native.css`, SHA-256
  `0e8bb8c2c785989f8079033cef59e802196e2b06181995306e9b45520cb2d206`.
- Status: base palette; the custom visual identity is deferred.
- Semantic roles in use: canvas for the page background, surface for the content column, ink for
  body text, secondary for supporting text, action for links, and focus for the focus ring. Only the
  light appearance is enabled.
- Contrast: locally computed WCAG ratios for the pairs used are ink on surface 17.14:1, secondary
  on surface 9.37:1, action on surface 4.85:1, and focus on surface 9.39:1. This is not a full
  palette or status audit; contrast pairs must be re-checked when the palette or roles change.
- No color-only status communication: the current shell has no status UI. Status roles are not
  implemented.

### 4.2 Typography

- Display: `--kdl-identity-font-display` (`"Space Grotesk", system-ui, sans-serif`).
- Interface: `--kdl-identity-font-interface` (`"Instrument Sans", system-ui, sans-serif`).
- Technical: KDL declares `"Source Code Pro"` but the current shell does not use it.
- Font source and licenses: KDL fonts are not bundled in Belladona. No font files were copied and
  no font loading was added, so the `system-ui` fallback is what renders. KDL font redistribution
  terms were not reviewed.
- Numeric formatting and tabular figures: not used by the current shell.

### 4.3 Geometry, spacing and motion

- Spacing scale: the existing `1rem` block margin and inline padding are retained (16px). KDL
  semantic spacing aliases are available but not broadly adopted.
- Radii: none are consumed by the current shell; KDL radius aliases remain available.
- Motion durations and easing: none are used. No transitions or animations were added.
- Reduced-motion behavior: not applicable to the current static page; it must be verified when
  motion is introduced.
- Focus and target size: `:focus-visible` uses a 2px `--focus` outline with a 2px offset. The skip
  link keeps its 44px minimum block size and `touch-action: manipulation`.

## 5. Platform expressions

| Platform | Surface and navigation              | Constraints                                           |
| -------- | ----------------------------------- | ----------------------------------------------------- |
| Web      | Next.js App Router, one page at `/` | Light only; no navigation UI; 64ch measure; skip link |
| Mobile   | Not implemented                     | Out of scope                                          |
| Other    | Go API JSON only                    | No UI tokens                                          |

The document sets `data-theme="light"` and `data-density="standard"`. The viewport
`color-scheme` is narrowed from `light dark` to `light`, so the browser UI follows the single
supported appearance.

## 6. KDL mapping

- Pinned KDL version: 2.0.0-dev.1.
- KDL source and commit: `design-system/kamelod/native.css` from upstream commit
  `6cd17aac8506272f8413b7bb396633d7d1e8ab51`.
- Product manifest: [kamelod.product.yaml](../../kamelod.product.yaml).
- Blueprints: none declared. The starter does not implement B02.
- Extensions: none.
- Component and pattern contracts used: none; this is a tokens-only adoption.
- Local primitives: none. `apps/web/src/app/globals.css` consumes the KDL aliases directly.
- Local layer: [tokens.yaml](../../design-system/belladona/tokens.yaml) and
  [theme.yaml](../../design-system/belladona/theme.yaml).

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
- Evidence boundary: resolver acceptance covers the A0/Native context, not visual or accessibility
  review. The KDL checkout used for the pin reported pre-existing local state (`dirty`) and a
  failing root integrity check; Belladona copied only `dist/css/native.css` and modified no KDL
  source.

## 8. Conventions

- Code identifiers, file names and documentation: English, lower-case file names, and KDL alias
  names rather than raw hex values.
- Visible product language: English. The visible name is `Belladona`; there is no marketing voice.
- Directory and modularity rules: route → feature → shared in the web app. The design system lives at
  the repository root and product docs live under `docs/design-system/`.
- Fixture and data rules: no demo data and no client-side fetching.
- Icons, fonts and assets: none are bundled. Do not hotlink external assets.
- Accessibility: semantic landmarks, skip link, visible focus and a 44px skip-link target are
  retained. The current contrast pairs are locally computed; a full accessibility audit is not
  claimed.
- Test and verification commands: `pnpm docs:check`, `pnpm format:check`,
  `pnpm --filter @belladona/web test`, `pnpm --filter @belladona/web run build`, `pnpm verify` and
  `pnpm smoke`.

## 9. Identity backlog

- [ ] Product promise, audience and verbal DNA.
- [ ] Confirmed affinity beyond the temporary A0 Native baseline.
- [ ] Approved palette and tested contrast evidence.
- [ ] Typography pairing with licenses and provenance.
- [ ] Logo, mark and app icons.
- [ ] Imagery and illustration rules.
- [ ] Motion signature and reduced-motion evidence.
- [ ] Manifest and theme status update after approval.
- [ ] Human visual and accessibility evidence.

Use the repository [identity checklist](identity-checklist.md) before changing the base palette.
Update the manifest, theme and this document together when Belladona moves from the base palette to
its own identity.
