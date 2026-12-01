# Belladona product identity readiness checklist

Use this after the KDL baseline is working. The goal is to leave every identity decision in the
target repository, not in an agent conversation.

## Decisions

- [ ] Product promise, audience and verbal DNA are written down.
- [ ] Affinity is confirmed: A0, A1, A2, A3 or A4.
- [ ] The product knows what it inherits from KDL and what it owns.
- [ ] No Kamelod logo, endorsement or certification is implied without authorization.

## Palette and type

- [ ] Every semantic role has light/dark values or an explicit single-appearance decision.
- [ ] Primary, accent and status roles are separate; Racing Red is not used as a generic danger color.
- [ ] Contrast pairs are tested, not rounded to pass.
- [ ] Display, interface and technical families are chosen with licenses and provenance.
- [ ] Numeric data uses tabular figures and locale-aware formatting.
- [ ] Charts have non-color encoding and tested series palettes.

## Brand assets

- [ ] Logo/mark/app icon source files are in the repo with ownership and license notes.
- [ ] Favicon, splash, launcher and social assets are derived from the approved mark.
- [ ] Imagery, illustration and icon rules are documented.
- [ ] No external asset is hotlinked in production.

## Tokens and implementation

- [ ] `design-system/<product>/tokens.yaml` contains the approved semantic values.
- [ ] `design-system/<product>/theme.yaml` records appearances, status and provenance.
- [ ] The stack adapter reads tokens rather than duplicating hex values.
- [ ] Focus, reduced motion, target sizes and status text are implemented.
- [ ] Platform-specific surfaces are adapted, not copied across platforms.

## Manifest and docs

- [ ] `kamelod.product.yaml` reflects the real affinity, theme, appearance and platforms.
- [ ] `docs/design-system/DESIGN.md` is updated with the identity decisions.
- [ ] `resources.identity-status` changes from `base-palette` only after approval.
- [ ] Resolver limitations are documented honestly.

## Verification

- [ ] Target lint, types, tests and build pass.
- [ ] Keyboard, focus, screen-reader labels and error/empty/loading states are checked.
- [ ] Light/dark and reduced-motion behavior are checked where in scope.
- [ ] Visual evidence is recorded as Passed, Failed, Not Run, Blocked or Not Applicable.
- [ ] Any remaining decision is listed with an owner and next action.
