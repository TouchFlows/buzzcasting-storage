#!/usr/bin/env bash
# Push the release commit and its version tag, then prove the tag on the remote
# is the annotated tag pointing at that commit.
#
# `git push --follow-tags` pushed the tag alongside the branch, and when that
# went wrong it went wrong silently: the tag landed lightweight on a commit that
# was not the release commit, and only `release.yml` noticed when it refused to
# publish ("Tag v4.2.2 does not match package.json version v4.2.1"). By then the
# tag existed on GitHub and had to be repaired by hand.
#
# So push `refs/tags/vX.Y.Z` explicitly, then read the tag back from the remote
# and compare the commit it peels to with HEAD. A lightweight tag has no peeled
# ref, which is itself a failure: CI publishes from the tag, so it must be the
# annotated tag changelogen created.
#
# Usage: push-release-tag.sh [remote]   (default: origin)
# Exit: 0 pushed and verified, 2 refused (nothing pushed).
set -uo pipefail

fail() {
	echo "release-tag: $*" >&2
	exit 2
}

# For the helpers below, which are called through `$( )`: `exit` there would only
# leave the subshell and the caller would carry on with an empty value. They
# report, return non-zero, and the caller exits.
refuse() {
	echo "release-tag: $*" >&2
	return 3
}

remote="${1:-${RELEASE_REMOTE:-origin}}"
tag="v$(node -p "require('./package.json').version")" || fail "cannot read package.json version"
commit=$(git rev-parse HEAD 2>/dev/null) || fail "not a git checkout"
branch=$(git rev-parse --abbrev-ref HEAD) || fail "cannot resolve HEAD"
[ "$branch" != "HEAD" ] || fail "HEAD is detached; check out the release branch before pushing $tag"

# changelogen has already committed the version bump, so anything uncommitted
# here would publish a tag whose tree is not what was tested. dist/ is exempt:
# the build rewrites tracked bundle files and releases do not commit them.
[ -z "$(git status --porcelain -- . ':(exclude)dist')" ] || fail "working tree is dirty; commit before pushing $tag"

# The local tag is what the remote will be told to accept, so check it first.
if [ "$(git cat-file -t "refs/tags/$tag" 2>/dev/null)" != "tag" ]; then
	fail "no annotated tag $tag; changelogen --release creates it, a hand-made tag will not do"
fi
local_commit=$(git rev-parse -q --verify "refs/tags/$tag^{commit}") || fail "tag $tag does not peel to a commit"
[ "$local_commit" = "$commit" ] || fail "tag $tag points at ${local_commit:0:7} but HEAD is ${commit:0:7}"

# Resolve a tag on the remote: <peeled commit> <tag object or "">, from one call
# because `git ls-remote` prints the tag ref and its ^{} line together.
read_remote_tag() {
	local out direct peeled
	out=$(git ls-remote "$remote" "refs/tags/$tag" "refs/tags/$tag^{}") || {
		refuse "cannot read refs from $remote"
		return 3
	}
	direct=$(printf '%s\n' "$out" | awk -v ref="refs/tags/$tag" '$2 == ref { print $1 }')
	peeled=$(printf '%s\n' "$out" | awk -v ref="refs/tags/$tag^{}" '$2 == ref { print $1 }')
	if [ -z "$direct" ]; then
		echo "absent"
		return 0
	fi
	echo "${peeled:-none} $direct"
}

# Refuse before pushing anything if the remote already has this tag elsewhere.
# Overwriting it needs a deliberate force push or delete, never this script.
existing=$(read_remote_tag) || exit 2
if [ "$existing" != "absent" ]; then
	existing_commit="${existing%% *}"
	if [ "$existing_commit" = "none" ]; then
		fail "$remote already has lightweight tag $tag; delete it, or repair it, before rerunning"
	fi
	[ "$existing_commit" = "$commit" ] ||
		fail "$remote already has $tag at ${existing_commit:0:7}, not ${commit:0:7}; delete it deliberately: git push $remote :refs/tags/$tag"
	echo "release-tag: $remote already has $tag at ${commit:0:7}, verifying only"
else
	git push "$remote" "HEAD:refs/heads/$branch" || fail "could not push $branch to $remote"
	git push "$remote" "refs/tags/$tag" || fail "could not push tag $tag to $remote"
fi

# Read the tag back: the remote, not the local tag, is what CI checks out.
after=$(read_remote_tag)
[ "$after" != "absent" ] || fail "$remote does not have $tag after pushing it"
peeled="${after%% *}"
[ "$peeled" != "none" ] || fail "$remote has $tag as a lightweight tag; CI would publish an unpeeled ref"
[ "$peeled" = "$commit" ] || fail "$remote tag $tag peels to ${peeled:0:7}, not ${commit:0:7}"

# The branch as well as the tag: CI publishes from the tag, but a release whose
# commit never became $branch would leave the next release moving the branch
# from a commit that is not its head, and main would be missing a published
# version. A failed read is reported as such instead of as a wrong head.
if ! branch_head=$(git ls-remote "$remote" "refs/heads/$branch" | awk '{ print $1 }'); then
	refuse "cannot read refs/heads/$branch from $remote"
	exit 2
fi
[ "$branch_head" = "$commit" ] || fail "$remote $branch is ${branch_head:0:7}, not ${commit:0:7} after the push"

# guard-pin resolves the newest vX.Y.Z tag on the remote to decide whether every
# caller's pin is current, so a stray higher tag silently changes what twelve
# repositories compare against. Right after the push, the release tag must be
# that tag.
tags=$(git ls-remote --tags "$remote") || fail "cannot read tags from $remote"
newest=$(printf '%s\n' "$tags" | node -e '
	const lines = require("node:fs").readFileSync(0, "utf8").split("\n");
	let best = null;
	let bestV = null;
	for (const line of lines) {
		const ref = line.split("\t")[1];
		const m = ref && /^refs\/tags\/v(\d+)\.(\d+)\.(\d+)$/.exec(ref);
		if (!m) continue;
		const v = [Number(m[1]), Number(m[2]), Number(m[3])];
		const newer = !bestV || v[0] - bestV[0] || v[1] - bestV[1] || v[2] - bestV[2];
		if (!bestV || newer > 0) {
			best = ref;
			bestV = v;
		}
	}
	if (best) process.stdout.write(best);
') || fail "cannot pick the newest release tag"
[ "$newest" = "refs/tags/$tag" ] || fail "the newest release tag on $remote is ${newest#refs/tags/}, not $tag; guard-pin resolves that tag for every caller, so this release would not be the latest"

echo "release-tag: pushed $tag; $remote tag peels to ${commit:0:7}, $branch is at ${commit:0:7}, and $tag is the newest release tag"
