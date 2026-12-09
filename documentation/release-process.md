# Release process

Publishing to npm is CI-driven, triggered by pushing a version tag - not a local `npm publish` anymore.

## The flow

1. Locally, run `pnpm run release` (`pnpm test && pnpm run build && changelogen --release --no-github && bash scripts/push-release-tag.sh`). `changelogen` reads conventional commits since the last tag to pick the version bump, updates `CHANGELOG.md`, bumps `package.json`'s `version`, commits, and creates an annotated `vX.Y.Z` git tag. `scripts/push-release-tag.sh` then pushes the release commit, pushes `refs/tags/vX.Y.Z` explicitly, and reads both the tag and `main` back from the remote to assert the tag is annotated, that it peels to the release commit, and that `main` is at that commit.

   **Why `--no-github` is not optional**: `changelogen --release` also creates a GitHub release. A GitHub release names a tag, and when that tag does not exist yet GitHub creates it itself from the repository's default branch - `main`, which is still the pre-release commit because the release commit has not been pushed yet. That is what produced the stray lightweight `v4.2.2` and both stray `v4.2.3` tags seconds after each release commit; only `release.yml` noticed the wrong one (`Tag v4.2.3 does not match package.json version v4.2.2`). `--no-github` keeps changelogen out of the GitHub API, so the only tag that can appear is the annotated one `scripts/push-release-tag.sh` pushes. GitHub release notes are a separate, deliberate step if wanted; the tag must already exist when they are written.

   The script refuses to push if the local tag is lightweight or points away from HEAD, and refuses to overwrite an existing remote tag, so the tag CI publishes from is verified before it can be trusted. After pushing it also fails if the newest `vX.Y.Z` tag on the remote is not the one it just pushed, since `scripts/check-guard-pin.sh` resolves that tag to decide whether every caller's pin is current.

   The shared pre-push hook is the other half: it reads the refs git is pushing and blocks any `refs/tags/vX.Y.Z` that is not an annotated tag, so a lightweight release tag cannot be published by `--tags`, a mirror push or an explicit refspec either.
2. The tag push triggers `.github/workflows/release.yml` (`on: push: tags: ['v*']`), which checks out the tagged commit, installs, builds, runs the test suite again (an independent, authoritative re-check - not just trusting the local run), refuses a tag that is not annotated (the GitHub API's tag type must be `tag`, not `commit`), verifies the tag name exactly matches `package.json`'s version (a guard against ever publishing the wrong thing if a stray tag is pushed by hand), and only then runs `npm publish`.
3. The same tag push also triggers `.github/workflows/bump-pins.yml`. It moves every caller's pinned workflows onto the release commit in one run, and leaves a caller already at that commit alone. It acts only on a plain `vX.Y.Z` tag that matches `package.json`. See [Bumping the shared pins](#bumping-the-shared-pins).

**Why this exists**: before this, the same local `release` script ended with `npm publish` itself - a version could be bumped/tagged/committed locally without the publish step actually completing (or without ever running `npm run release` at all after a hand-edited version bump), and nothing would notice. That happened for real once (`buzzcasting-utils` hand-bumped for `EVENTS.UNSUBSCRIBE` but never published - only surfaced as a confusing type error in a downstream consumer's CI). Moving the actual `npm publish` into CI, gated on a real tag push, means "the tag exists on GitHub" and "the version is live on npm" can no longer silently drift apart.

## Bumping the shared pins

A caller pins the shared scan, the guard and the watchdog to one commit. `scripts/check-guard-pin.sh` fails the caller when that commit is not the newest `vX.Y.Z` release. Before the fan-out this was a manual edit in every repository, so a release was not really done until twelve repositories were changed. After `v4.2.4` was tagged, the fleet still pinned `v4.2.3` for a while.

`.github/workflows/bump-pins.yml` runs on the same tag push and calls `scripts/bump-guard-pins.mjs`. For each repository in `CALLER_REPOS` (twelve today) it:

- reads the pinned workflows from the caller's `main` through the GitHub API;
- rewrites every `<workflow>@<commit>` in `uses:` and every `guard-ref: <commit>` to the release commit;
- leaves a caller already at that commit alone and reports it as `current`;
- commits all changed files as one commit per repository through the Git Data API (`tree` → `commit` → `ref` update), without a force-push.

The job does not run on a prerelease or on a tag that does not match `package.json`; a mismatch fails the run instead of moving the pins. A `workflow_dispatch` run takes an explicit `target` commit, but refuses one that is not the newest `vX.Y.Z` release commit, so a typo or a stale SHA cannot pin the fleet to an unreleased commit. It can also set `dry_run` to list the changes without writing to any caller.

`secret-scan.yml` is the one required pin: a caller without it is an error. `guard-pin.yml` and `scheduled-run-watch.yml` are bumped when the caller carries them. The guard treats them the same way: it checks every pinned workflow that is present.

### Required pins

`scheduled-run-watch.yml` stays optional. The guard catches a pin that lags or disagrees; it does not decide which workflows a repository adopts. The scan is required because it is the pin the guard exists for. The watchdog is checked whenever it is present, and every current caller carries it, so the half-bump check covers it today. A caller that adds the watchdog later gets the same check with no extra step. Making it required would fail a repository that runs the scan without the watchdog, and it would not protect a repository that also dropped `guard-pin.yml`, because the guard then never runs to see the missing file.

### Token

The job needs a fine-grained `PIN_TOKEN` with `Contents: read and write` and `Workflows: read and write` on every caller, because the commit touches files under `.github/workflows/`. A missing token is a deployment gap, not a bad bump. The script prints a warning and exits 0, so the release is not turned red. The pins stay where they are, and a later `workflow_dispatch` run moves them. If one repository cannot be read, parsed or written, the run exits 1 and names it.

### Running it by hand

```bash
PIN_TOKEN=... node scripts/bump-guard-pins.mjs --target <40-hex-release-commit> --dry-run
PIN_TOKEN=... node scripts/bump-guard-pins.mjs --target <40-hex-release-commit>
```

A local run refuses a target that is not the newest `vX.Y.Z` release commit, and a tag whose commit does not match its `package.json` version, the same as the dispatch. `PIN_ORIGIN` is the fake-server hook; it skips that check.

A dry run from GitHub needs the workflow on `main`:

```bash
# The dispatch only accepts the newest plain vX.Y.Z release commit.
git fetch --tags origin
tag=$(git tag --list 'v*' --sort=-v:refname | grep -E '^v[0-9]+\.[0-9]+\.[0-9]+$' | head -1)
target=$(git rev-parse "$tag^{commit}")
gh workflow run bump-pins.yml --repo TouchFlows/buzzcasting-storage --ref main \
  -f target="$target" -f dry_run=true
```

`--dry-run` lists what would change and writes nothing. `PIN_ORIGIN` overrides `https://api.github.com` for a local or fake-server run. Exit codes: 0 every caller is at the target, 1 at least one caller failed, 2 the invocation has no usable target.

## Authentication: npm Trusted Publishing (OIDC)

`release.yml` has `permissions: id-token: write` and no `NODE_AUTH_TOKEN`/`NPM_TOKEN` anywhere - it authenticates via npm's [Trusted Publishing](https://docs.npmjs.com/trusted-publishers/) feature, which trusts GitHub Actions' own short-lived OIDC identity for this specific repo + workflow file instead of a stored secret. This requires a one-time manual setup on npmjs.com (package Settings → Trusted Publisher) linking:

- Organization/user: `TouchFlows`
- Repository: `buzzcasting-storage`
- Workflow filename: `release.yml`
- No environment required

**Important**: npm's Trusted Publisher config lets you restrict a linked workflow to `npm stage publish` only, or also allow direct `npm publish` (the default changed for configurations created after 2026-09-03). This workflow runs plain `npm publish`, so direct publish must be permitted on the Trusted Publisher entry, or every release run will fail at the publish step with a permissions error.

This link was configured on npmjs.com on 2026-09-11 (found under the package's own Settings/Access page, not account-level settings). If `release.yml` ever fails with an auth/permission error and nothing else changed, check that link first - it's the one piece of this that isn't in version control and can go stale (e.g. after a package transfer, or if the workflow file is ever renamed). Note that as of this writing the publish leg itself hasn't been exercised by a real release yet - `main.yml` (build+test) is verified green on real pushes, but no tag has actually been pushed through `release.yml` to confirm the OIDC handshake and `npm publish` step work end-to-end. Treat the next genuine version bump as the real first test of this path.

## What's unchanged

- `npm run changelog` (`changelogen` alone - no commit, tag, push or GitHub release) previews the changelog.
- `.github/workflows/main.yml` still runs build+test on every push/PR, independent of releases.
