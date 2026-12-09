#!/usr/bin/env bash
# Refuse a manual fan-out target that is not the newest release commit.
#
# A tag push proves the commit: push-release-tag.sh refuses a tag that is not
# the newest, and release.yml refuses a tag that does not match package.json.
# A workflow_dispatch takes any 40-hex value instead, so a typo or a stale SHA
# could pin every caller to a commit that was never released. This checks the
# target against the newest vX.Y.Z tag before the fan-out writes anything.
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

echo "check-release-target: $target is $tag"
exit 0
