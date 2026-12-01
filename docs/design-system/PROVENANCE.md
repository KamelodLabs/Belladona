# Design system provenance

This file records the pinned KDL source used by Belladona. It is not a license grant or a
redistribution statement.

## Source

- Project: Kamelod Design Language (KDL), canonical repository.
- Version: 2.0.0-dev.1.
- Commit: `6cd17aac8506272f8413b7bb396633d7d1e8ab51`.
- Source file: `dist/css/native.css`.
- Local copy: `design-system/kamelod/native.css`.
- SHA-256:
  `0e8bb8c2c785989f8079033cef59e802196e2b06181995306e9b45520cb2d206`.
- Size: 32,731 bytes.
- Copy method: exact byte copy, verified by hash after copying. The local copy is represented in
  `.prettierignore` and is not reformatted.

## License status

KDL `LICENSE.md` is an internal-use policy. It states that no public license or exclusive ownership
claim is granted and that rights and authority must be confirmed by the appropriate owner before
redistribution. Third-party materials retain their own terms.

Belladona records `license-status: internal-use-review` in the product manifest. This adoption makes
no redistribution claim and does not treat KDL as MIT or otherwise publicly licensed.

## What was copied

- `dist/css/native.css` only, as a checksummed snapshot for the token layer.

## What was not copied

- KDL components, patterns or registries.
- KDL `AGENTS.md` or other agent instructions.
- The `dist/product-kit` tree or any KDL source, schema, script or checksum manifest.
- KDL fonts or icons.
- KDL `.gitignore`, `.codegraph` or other local working-tree state.

KDL is not installed as a package dependency. Belladona added no npm dependency for this adoption.

## Source state observed

The KDL checkout used for the pin reported commit `6cd17aa` with pre-existing local changes, and its
own root integrity check failed for that checkout. Belladona did not modify KDL source; the copied
file matches the pinned `dist/css/native.css` hash above.
