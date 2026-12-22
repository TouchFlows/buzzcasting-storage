#!/usr/bin/env bash
# Fail when a scheduled workflow's slot produced no run at all.
#
# A schedule that GitHub drops leaves no trace: no run, no red check, so a
# missed slot looks exactly like a healthy one. Observed 2026-11-30: the 06:17
# UTC guard-pin slot produced nothing all day, while the day before's run
# arrived roughly nine hours late - and nothing anywhere reported either.
#
# The guard-pin check itself cannot catch that, because the check only runs when
# the schedule already did. This is the watchdog half: it runs after the slot's
# window has closed and asserts that at least one schedule-triggered run of the
# watched workflow started inside it.
#
# Usage: check-scheduled-run.sh <workflow-file> [options]
#   --repo OWNER/NAME   default: $GITHUB_REPOSITORY
#   --slot HH:MM        default: 06:17 (UTC)
#   --grace-hours N     default: 12 - how late a run may start and still count
#   --now ISO8601       default: now; for tests, not a way to skip the check
# Exit: 0 ran, 1 missed, 2 cannot judge (bad input, window still open, API error).
set -uo pipefail

fail() {
	echo "check-scheduled-run: $*" >&2
	exit 2
}

repo="${GITHUB_REPOSITORY:-}"
workflow=""
slot="06:17"
grace=12
now=""

while [ $# -gt 0 ]; do
	case "$1" in
	--repo) repo="${2:-}" && shift 2 ;;
	--slot) slot="${2:-}" && shift 2 ;;
	--grace-hours) grace="${2:-}" && shift 2 ;;
	--now) now="${2:-}" && shift 2 ;;
	-*) fail "unknown option $1" ;;
	*) workflow="$1" && shift ;;
	esac
done

[ -n "$workflow" ] || fail "usage: check-scheduled-run.sh <workflow-file> [--repo OWNER/NAME] [--slot HH:MM] [--grace-hours N]"
[ -n "$repo" ] || fail "no repository given: pass --repo or set GITHUB_REPOSITORY"

# actions: read on the workflow's own repository. A 403 here is reported rather
# than read as "no runs", because an unreadable schedule must not pass as green.
json=$("${GH_BIN:-gh}" api "repos/$repo/actions/workflows/$workflow/runs?event=schedule&per_page=50" 2>/dev/null) ||
	fail "cannot read $workflow runs from $repo (the job needs actions: read)"

# The date math lives in node: GNU and BSD `date` disagree about `-d`, and the
# tenants run this on both, while node is already required by the package.
# The API response goes through a temp file: when node exits before reading
# stdin, printf into the pipe gets SIGPIPE and reports a broken pipe.
json_file=$(mktemp) || fail "cannot create a temp file for the API response"
trap 'rm -f "$json_file"' EXIT
printf '%s' "$json" > "$json_file" || fail "cannot write the API response to $json_file"
node -e '
// `node -e` has no script argument, so the first user argument is argv[1].
const [slot, graceArg, nowArg, workflow, repo] = process.argv.slice(1)
const [hh, mm] = slot.split(":").map(Number)
const grace = Number(graceArg)
if (!Number.isInteger(hh) || !Number.isInteger(mm) || hh < 0 || hh > 23 || mm < 0 || mm > 59 || !(grace > 0)) {
	console.error(`check-scheduled-run: bad slot "${slot}" or grace "${graceArg}"`)
	process.exit(2)
}
const now = nowArg ? new Date(nowArg) : new Date()
if (Number.isNaN(now.getTime())) {
	console.error(`check-scheduled-run: bad --now "${nowArg}"`)
	process.exit(2)
}
let slotAt = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), hh, mm))
// A watch scheduled late in the day can be delayed past midnight UTC, before
// the slot of the new day opens. The window that has closed by then is the
// previous day window, so judge that one instead of exiting without a verdict.
if (now < slotAt) {
	slotAt = new Date(slotAt.getTime() - 24 * 3600 * 1000)
}
const closesAt = new Date(slotAt.getTime() + grace * 3600 * 1000)
if (now < closesAt) {
	console.error(`check-scheduled-run: the ${slot}Z window is still open until ${closesAt.toISOString()}; run this after it closes`)
	process.exit(2)
}
let data
try {
	data = JSON.parse(require("node:fs").readFileSync(0, "utf8"))
} catch {
	console.error("check-scheduled-run: the runs API returned something that is not JSON")
	process.exit(2)
}
const runs = (data.workflow_runs || []).map((r) => ({
	at: new Date(r.created_at),
	conclusion: r.conclusion,
	url: r.html_url,
}))
const hit = runs.find((r) => r.at >= slotAt && r.at <= now)
if (hit) {
	console.log(`check-scheduled-run: ${workflow} ran for the ${slot}Z slot at ${hit.at.toISOString()} (${hit.conclusion})`)
	process.exit(0)
}
const latest = runs.reduce((a, b) => (!a || b.at > a.at ? b : a), null)
console.error(`check-scheduled-run: ${workflow} has no schedule-triggered run since ${slotAt.toISOString()} (window closed ${closesAt.toISOString()}).`)
console.error(latest ? `  newest schedule run: ${latest.at.toISOString()} (${latest.conclusion}) ${latest.url}` : "  no schedule-triggered run at all")
console.error(`  a dropped slot runs nothing, so nothing goes red; dispatch it: gh workflow run ${workflow} -R ${repo}`)
process.exit(1)
' "$slot" "$grace" "$now" "$workflow" "$repo" < "$json_file"
