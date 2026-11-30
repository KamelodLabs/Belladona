# Promote reviewed changes from `dev` to `main`

The normal path is `feature/* → dev → staging → main`. These names describe Git branches, not deployed environments. CI verifies code; it does not deploy it.

| Destination | Role                                   | How to merge                              |
| ----------- | -------------------------------------- | ----------------------------------------- |
| `dev`       | Integrate feature work                 | Feature PRs may squash                    |
| `staging`   | Review and validate release candidates | Promotion PR from `dev`; merge commit     |
| `main`      | Record the approved release line       | Promotion PR from `staging`; merge commit |

## Bootstrap once

After the authorized initial commit on `main`, run these commands with approval from the repo owner. They create local refs at that commit and leave `main` checked out. An unborn `main` is only a symbolic `HEAD`, so this cannot run before the first commit.

```sh
git branch dev main
git branch staging main
git branch --list dev staging main
```

## Review and promote

1. Once hosted and authorized, fetch the remote (for example, `git fetch origin`). In a clean worktree, record the destination and source SHAs from the fetched refs, for example `git rev-parse origin/staging origin/dev`. Freeze the intended source at that SHA. If the destination tip is an ancestor of that source, use the source branch as the PR head only while it is frozen; otherwise use a temporary head. Check ancestry with `git merge-base --is-ancestor DEST_SHA SOURCE_SHA` (`0` yes, `1` no; stop on errors).
2. For a temporary head, **start from the destination**, then merge the frozen source. Substitute the recorded SHAs and a unique branch name. Open the PR from that branch into the destination.

   ```sh
   git switch -c promote/unique-name DEST_SHA
   git merge --no-ff SOURCE_SHA
   ```

   On conflicts, stop and abort the in-progress merge (`git merge --abort`); resolve the divergence in a separately reviewed PR and revalidate. Do not cherry-pick, drop changes, or silently advance either long-lived tip instead.

3. Record the source and candidate SHAs in the PR. Review the combined diff against the destination and require **Web checks**, **Go checks**, and human approval on the current candidate. If the destination advances, re-evaluate ancestry, rebuild the candidate from the new destination as needed, and rerun review and checks. Merge with a **merge commit**, never squash or rebase a promotion or back-sync. Check CI on the resulting destination commit as well.

## Keep `staging`, `main`, and `dev` in sync

- **Before promoting to `main`:** If the latest `main` is not in the reviewed `staging` history (including an earlier promotion merge or a hotfix), sync `main` back into `staging` by reviewed merge PR. Use the same temporary-head procedure with destination `staging` and source the frozen `main` SHA when they diverge. Revalidate the resulting `staging` tip and freeze that new SHA before promoting. If `main` moves again, repeat this check.
- **Promote the reviewed tree:** Confirm `git rev-parse "STAGING_SHA^{tree}" "PR_HEAD_SHA^{tree}"` returns two identical tree IDs before merging into `main`. Compare again using the resulting `main` commit in place of `PR_HEAD_SHA`. If the trees differ, stop and investigate rather than treating the result as the release candidate.
- **After the promotion:** Sync the validated `main` tip back to `dev` by reviewed merge PR, starting from `dev` and merging the frozen `main` SHA when they diverge. This carries the approved content and both histories upstream without discarding newer work on `dev`. If the host cannot open a history-only sync PR, stop and agree on a reviewed path; do not bypass protections.

## Host setup (not configured)

After a remote is chosen and CI reports both check names, maintainers can configure a ruleset for `dev`, `staging`, and `main`: require PRs, approvals and both checks, enable strict up-to-date checks, and block force-pushes and deletion. Enable merge commits; **do not require linear history** on these branches. The workflow cannot configure these settings. See the [Rose audit](rose-audit.md) for the branching trap this process avoids.
