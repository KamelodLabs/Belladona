# Galeeuz design authority

Galeeuz is the product in `apps/web`: a legal workspace with `es-MX` as its locale. It layers its own theme (affinity A2) on the Kamelod Design Language (KDL). The product manifest is [kamelod.product.yaml](../../kamelod.product.yaml).

## Where styles live

| Path                                                                                                             | Holds                                                                                                                        |
| ---------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| [native.css](../../design-system/kamelod/native.css)                                                             | Generated, pinned KDL token export. Do not hand-edit.                                                                        |
| [foundations.css](../../design-system/kamelod/foundations.css)                                                   | Non-color tokens and baseline: type, spacing, radii, elevation, motion, safe areas, touch targets, accessibility preferences |
| [components.css](../../design-system/kamelod/components.css)                                                     | Shared controls, fields, overlays, feedback                                                                                  |
| [theme.css](../../design-system/belladona/theme.css)                                                             | The palette, light and dark                                                                                                  |
| `design-system/belladona/*.css`                                                                                  | Product layout: primitives (`ui.css`), app frame (`frame.css`) and feature layers                                            |
| [tokens.yaml](../../design-system/belladona/tokens.yaml), [theme.yaml](../../design-system/belladona/theme.yaml) | Token and theme records, with the `native.css` hash                                                                          |

Kamelod is edited directly. `apps/web/src/app/globals.css` only imports these files in cascade order.

## Visual rules

- Neutral surfaces, one plum accent, restrained primary actions, quiet row separators.
- Use token names, not literal colors. Status colors: `verified`, `review`, `issue`, `unverified`, `info`.
- Appearance is light by default, with dark and system. Document paper stays white.
- Inter for the interface and Source Serif 4 for legal documents, both served by the app through `next/font`.
- Components use motion tokens; no `transition: all`.
- Primitives come from `apps/web/src/shared/ui`; see them at `/lab` under `next dev`. Its `layers.ts` defines how each overlay closes and where focus returns.
- Product language is plain Mexican Spanish. The UI names no model, provider, tokens or credits.
- Keep the skip link, `<main id="main-content">`, visible focus and non-color status cues.

Product behavior rules (verification, confirmation, external people, change provenance) are in [web architecture](../web.md#product-rules).

## Enforced by tests

In `apps/web/src/features/overview` (they move as that folder is removed):

- `tokens.test.ts`: theme color values and contrast ratios in light and dark.
- `kamelod.test.ts`: literal colors only in `theme.css` and `native.css`; app CSS lives in the design system; `native.css` matches the recorded hash; motion and accessibility rules.
- `fonts.test.ts`: self-hosted fonts and the document typeface.

These are not a visual approval or a screen-reader audit.

## Provenance and open work

KDL is the product owner's own system, used with authorization; it grants no public license. See [provenance](PROVENANCE.md) and [third-party notices](../../design-system/kamelod/THIRD_PARTY_NOTICES.md). Use the [identity checklist](identity-checklist.md) before changing the base palette.
