#!/usr/bin/env bash
# Fail when a repository's shared secret-scan pin lags the latest release, or
# when the workflows pinned to it disagree with each other.
#
# A caller pins the reusable workflow and the guard it fetches to one commit,
# which is what stops an unreviewed commit from running in other repositories'
# CI. A caller now carries up to three pinned workflows - secret-scan.yml,
# guard-pin.yml and, when it runs the watchdog, scheduled-run-watch.yml - and
# every one of them has to name the same commit: a bump that moves only the scan
# leaves the guard and the watchdog fetching old scripts, and a file whose own
# guard-ref disagrees with its uses: line would run old logic against new ones.
#
# This compares each pinned commit with the commit of the newest `vX.Y.Z` tag,
# not with the guard's main: main also carries docs and other non-guard commits,
# and comparing against it made every one of those invalidate every caller's
# pin. A pin is therefore current until a new release is tagged.
#
# Usage: check-guard-pin.sh <workflows-dir> <guard-release-sha>
# Exit: 0 current, 1 stale, 2 malformed pin (including a missing pin).
set -uo pipefail

dir="${1:-}"
release="${2:-}"
if [ -z "$dir" ] || [ -z "$release" ]; then
	echo "usage: check-guard-pin.sh <workflows-dir> <guard-release-sha>" >&2
	exit 2
fi
if [ ! -d "$dir" ]; then
	echo "check-guard-pin: no workflow directory at $dir" >&2
	exit 2
fi
if ! printf '%s' "$release" | grep -Eq '^[0-9a-f]{40}$'; then
	echo "check-guard-pin: the release commit '$release' is not a 40-character commit" >&2
	exit 2
fi

# secret-scan.yml is the pin this check exists for, so it is required. The other
# two are checked when the repository carries them: a repository that has not
# adopted the watchdog is not failed for a file it does not have.
workflows="secret-scan.yml guard-pin.yml scheduled-run-watch.yml"

stale=0
for name in $workflows; do
	file="$dir/$name"
	if [ ! -f "$file" ]; then
		if [ "$name" = "secret-scan.yml" ]; then
			echo "check-guard-pin: no workflow at $file" >&2
			exit 2
		fi
		continue
	fi

	# A file has to pin its own workflow: a secret-scan.yml that names
	# guard-pin.yml@<sha> is not a pin of the scan and must not look like one.
	escaped=${name//./\\.}
	pinned=$(sed -nE "s#.*${escaped}@([0-9a-f]{40}).*#\\1#p" "$file" | head -1)
	guard_ref=$(sed -nE 's#^[[:space:]]*guard-ref:[[:space:]]*([0-9a-f]{40})[[:space:]]*$#\1#p' "$file" | head -1)

	if [ -z "$pinned" ]; then
		echo "check-guard-pin: $file does not pin $name to a 40-character commit" >&2
		exit 2
	fi
	if [ -z "$guard_ref" ]; then
		echo "check-guard-pin: $file does not pass guard-ref, so the guard is fetched from a moving ref" >&2
		exit 2
	fi
	if [ "$guard_ref" != "$pinned" ]; then
		echo "check-guard-pin: $file runs the workflow at ${pinned:0:7} but fetches the guard at ${guard_ref:0:7}" >&2
		echo "  they must match, or old logic runs against new scripts" >&2
		exit 2
	fi

	if [ "$pinned" != "$release" ]; then
		echo "check-guard-pin: pinned ${pinned:0:7} in $name; the latest release is ${release:0:7}" >&2
		stale=1
	fi
done

if [ "$stale" -ne 0 ]; then
	echo "  this repository is running an older guard. bump both references in every pinned workflow here:" >&2
	echo "    gh api repos/TouchFlows/buzzcasting-storage/commits/<latest vX.Y.Z tag> --jq .sha" >&2
	echo "  then put that SHA after the workflow name in uses: and in guard-ref" >&2
	exit 1
fi

echo "check-guard-pin: current (${release:0:7})"
exit 0
