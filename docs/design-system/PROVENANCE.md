# Design system provenance

This file records the pinned KDL source used by Belladona and the local assets derived from it. It is
not a license grant or a redistribution statement.

## Source

- Project: Kamelod Design Language (KDL), canonical repository.
- Version: 2.0.0-dev.1.
- Pinned token commit: `6cd17aac8506272f8413b7bb396633d7d1e8ab51`.
- Local KDL checkout used for the component, font and icon decisions: `e805964` (`fix(tools):
exclude local AI state from integrity checks`). This local hygiene commit does not change
  `native.css`; the token copy remains pinned to `6cd17aa` and the same hash.
- Source file: `dist/css/native.css`.
- Local copy: `design-system/kamelod/native.css`.
- SHA-256:
  `0e8bb8c2c785989f8079033cef59e802196e2b06181995306e9b45520cb2d206`.
- Size: 32,731 bytes.
- Copy method: exact byte copy, verified by hash after copying. The local copy is represented in
  `.prettierignore` and is not reformatted.

## What was copied or adapted

- `dist/css/native.css` as an exact, checksummed token snapshot.
- `design-system/kamelod/foundations.css` and `components.css` are written locally and edited directly
  (Kamelod is the owner's design system); only `native.css` remains the pinned export. The original
  adaptation below describes the first `components.css`, which is superseded:
- `design-system/kamelod/components.css` (first version) as a curated local component layer adapted from KDL
  `examples/shared/reference.css` and the application-shell, card, metric, table, badge, button,
  progress and icon contracts. It is a derived product layer, not a copy of the gallery stylesheet
  and not a canonical KDL artifact. It contains only the rules this mock uses.
- The three KDL variable fonts and their license files, copied from `assets/fonts/` to
  `apps/web/public/kdl/fonts/`:
  - `space-grotesk.woff2`, SHA-256
    `8e085aa438094f11487a836652edd5c054fa6a96f63fc7c282105ee3a4b08c07`, OFL-1.1.
  - `instrument-sans.woff2`, SHA-256
    `55ff84a7a3ac3d4b37b1d071f23e6c9403813dc958f073b5e654f48eba690781`, OFL-1.1.
  - `source-code-pro.woff2`, SHA-256
    `d5354036d08c4a7cea27a1e02bd3c1bc2fbfdd8c85818a35ee890068eb4a4217`, OFL-1.1.
  - `PROVENANCE.json` from KDL `assets/fonts/`, recording the pinned Google Fonts commit
    `5026800714d07231937d92eb4cceabf06e05d74e`, source URLs, versions and axes.
- Selected Lucide icons from KDL `assets/icons/lucide/`, derived from `lucide-static` 1.82.0 (ISC).
  The paths used by the overview are rendered as inline SVG components with `currentColor`, a 24px
  viewBox and 2px stroke. The Lucide license is copied to
  `design-system/kamelod/LUCIDE_LICENSE.txt`.
- `design-system/kamelod/THIRD_PARTY_NOTICES.md`, summarizing the KDL, OFL font and ISC Lucide
  notices.

## What was not copied

- KDL registry, schema, validation scripts and checksum manifests.
- KDL `AGENTS.md`, `ai/` files or other agent instructions.
- The `dist/product-kit` tree or any KDL source outside the listed assets.
- Gallery HTML, pattern scripts, motion scripts or catalog behavior.
- KDL `.gitignore`, `.codegraph` or other local working-tree state.

KDL is not installed as a package dependency. Belladona added no npm dependency for this adoption.
The three font files, their license files and the font provenance are static public assets. The
selected icon geometry is inlined in the overview feature; no icon package is installed.

## License status

KDL `LICENSE.md` is an internal-use policy. It states that no public license or exclusive ownership
claim is granted and that rights and authority must be confirmed by the appropriate owner before
redistribution. Third-party materials retain their own terms.

Belladona records `license-status: owner-authorized` in the product manifest. The product owner
confirmed that KDL is their own design system and authorized this use for Belladona. This does not
relicense KDL or grant redistribution rights to third parties. The bundled fonts remain under the
SIL Open Font License 1.1, and the Lucide icon geometry remains under the ISC license. See
[third-party notices](../../design-system/kamelod/THIRD_PARTY_NOTICES.md).

## Source state observed

The KDL checkout used for the token pin reported commit `6cd17aa` with pre-existing local changes,
and its own root integrity check failed at that time. The KDL repository later advanced to local
commit `e805964` through a repository hygiene change in KDL; Belladona's adoption did not modify KDL
artifact files. `native.css` was not part of that change, and the local copy still matches the
pinned `dist/css/native.css` hash above.
