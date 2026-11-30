# Promote the exact artifact tested in staging

Build once from the frozen staging source. Test that carrier in staging, then verify the same bytes at consumption using a digest obtained independently of the candidate manifest. Belladona has no hosting or deployment target configured; these commands implement the local byte-identity check only.

## Declare and verify

1. The team or CI chooses an already-built, deployable regular file. From the build's Git checkout, declare it against the full build source commit. The script checks that the exact commit and its tree exist locally; it writes JSON to stdout. Capture stdout to a new file and use it only if the command succeeds.

   ```sh
   node scripts/release-candidate.mjs declare --artifact carrier.bin --commit "$STAGING_SHA" > candidate.json
   ```

   The example uses a POSIX shell. On Windows PowerShell 5.1, `>` writes UTF-16; run the redirect in `cmd.exe`, or capture stdout and save it as ASCII after checking `$LASTEXITCODE`.

2. Require **Web checks** and **Go checks** on the exact build source, and run staging smoke against the actual carrier that produced the staging digest. Capture the successful checks, source commit, reviewed tree, and artifact `sha256:` digest in trusted staging evidence independent of the candidate manifest. Do not fall back to another commit, job, or build.

3. Follow [branch promotion](branching.md#keep-staging-main-and-dev-in-sync): compare the reviewed staging tree with the promotion PR head tree and the resulting `main` tree. The `main` merge commit can have a different ID; pass the original staged build source as the expected commit, and never rebuild from `main` to substitute new bytes.

4. At consumption, verify the same file or a byte-identical copy. Set `STAGING_DIGEST`, `STAGING_SHA`, and `REVIEWED_TREE` from trusted staging evidence, never by reading them back from `candidate.json`.

   ```sh
   node scripts/release-candidate.mjs verify --artifact received.bin --manifest candidate.json \
     --expected-digest "$STAGING_DIGEST" --expected-commit "$STAGING_SHA" --expected-tree "$REVIEWED_TREE"
   ```

   Exit `0` means the digest and byte count match and any supplied source identities match. Exit `1` means the check failed; stop. Exit `2` means invalid arguments. Verification does not need Git. Omitting either expected source flag leaves that claim unchecked.

## Contract and limits

- Schema `1` is a UTF-8 JSON object (no BOM, up to 4 KiB) with `schemaVersion`, `sourceCommit`, `sourceTree`, `digest`, and `sizeBytes`. The IDs are full lowercase Git object IDs (SHA-1 or SHA-256). The digest is `sha256:` plus 64 lowercase hex characters. Byte length is a nonnegative safe integer; the carrier is streamed rather than loaded into memory.
- Use ordinary local paths without `..` in a stable directory you control. The script rejects symbolic links, non-regular files, and observed changes during a read; on Windows, use drive-letter paths without alternate data streams. The CLI neither writes files itself nor runs or unpacks a carrier. Declaration needs local Git supporting `--no-lazy-fetch`; missing objects are not fetched.
- The digest identifies bytes. Commit and tree metadata are source claims; successful verification does not prove how or where those bytes were built. Trusted build provenance, signatures, who can attest to staging, and an atomic verify-to-deploy handoff are responsibilities of the future host. The CLI has no builder, deployment, or approval integration.

Run `node --test scripts/release-candidate.test.mjs` to exercise the contract with local files and disposable Git objects.
