#!/usr/bin/env bash
# Refuse a manual fan-out target that is not the newest release commit.
#
# A tag push proves the commit: push-release-tag.sh refuses a tag that is not
# the newest, and release.yml refuses a tag that does not match package.json.
# A workflow_dispatch takes any 40-hex value instead, so a typo or a stale SHA
# could pin every caller to a commit that was never released. This checks the
# target against the newest vX.Y.Z tag before the fan-out writes anything, and
# that the tag's commit has a package.json whose version is the tag.
#
# Usage: check-release-target.sh <target-sha> [remote]
#
# The remote defaults to origin, which the workflow's checkout configures with
# its own token; a plain https URL would fail on a private repository.
# Exit: 0 target is the newest release commit, 1 it is not, 2 the check cannot run.
set -uo pipefail

target="${1:-}"
remote="${2:-origin}"

# A hand-typed SHA may be upper case; compare with the lowercase form.
target=$(printf '%s' "$target" | tr 'A-F' 'a-f')

if ! printf '%s' "$target" | grep -Eq '^[0-9a-f]{40}$'; then
	echo "check-release-target: '$target' is not a 40-character commit" >&2
	exit 2
fi

if ! refs=$(git ls-remote --tags --sort=-v:refname "$remote" 2>/dev/null); then
	echo "check-release-target: cannot read tags from $remote" >&2
	exit 2
fi

# The first plain vX.Y.Z ref in version order. git sorts the peeled line
# (refs/tags/<tag>^{}) next to its tag, and the pattern skips it.
tag_ref=$(printf '%s\n' "$refs" |
	awk '$2 ~ /^refs\/tags\/v[0-9]+\.[0-9]+\.[0-9]+$/ { print $2; exit }')
if [ -z "$tag_ref" ]; then
	echo "check-release-target: $remote has no vX.Y.Z release tag" >&2
	exit 2
fi
tag="${tag_ref#refs/tags/}"

# An annotated tag lists its commit as refs/tags/<tag>^{}; a lightweight tag
# points at the commit directly.
sha=$(printf '%s\n' "$refs" | awk -v ref="$tag_ref" '$2 == ref "^{}" { print $1 }')
if [ -z "$sha" ]; then
	sha=$(printf '%s\n' "$refs" | awk -v ref="$tag_ref" '$2 == ref { print $1 }')
fi

if [ "$sha" != "$target" ]; then
	echo "check-release-target: $target is not the newest release; $tag is ${sha:0:7}" >&2
	echo "  use $sha (the commit of $tag)" >&2
	exit 1
fi

# The tag's commit must carry a package.json whose version is the tag, so a
# stray tag cannot be the release target.
version="${tag#v}"
# The clone may already hold the commit; only a missing one costs a fetch, and
# a network fault must not refuse a tag that is already here.
if ! git cat-file -e "$sha^{commit}" 2>/dev/null; then
	if ! git fetch --quiet "$remote" "refs/tags/$tag" 2>/dev/null; then
		echo "check-release-target: fetch-failed: cannot get tag $tag from $remote" >&2
		exit 2
	fi
fi
# A partial clone can hold the commit but miss the tree object; without this
# check the ls-tree read would call that a missing package.json path.
if ! git cat-file -e "$sha^{tree}" 2>/dev/null; then
	echo "check-release-target: package-json-missing: $sha has no package.json object" >&2
	exit 1
fi
if ! git ls-tree "$sha" -- package.json 2>/dev/null | grep -q .; then
	echo "check-release-target: no-package-json: $sha has no package.json" >&2
	exit 1
fi
if ! pkg_text=$(git show "$sha:package.json" 2>/dev/null); then
	echo "check-release-target: package-json-missing: $sha has no package.json object" >&2
	exit 1
fi
pkg_version=$(printf '%s\n' "$pkg_text" | sed -n 's/.*"version"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p')
if [ -z "$pkg_version" ]; then
	echo "check-release-target: no-version: $sha has a package.json with no version" >&2
	exit 1
fi
if [ "$pkg_version" != "$version" ]; then
	echo "check-release-target: version-mismatch: $sha has package.json version '$pkg_version', not $version" >&2
	exit 1
fi

echo "check-release-target: $target is $tag"
exit 0
