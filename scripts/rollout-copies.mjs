#!/usr/bin/env node
/**
 * rollout-copies.mjs - one command for a canonical wave.
 *
 * A change to a shared script lands in buzzcasting-storage first, because every
 * other repo's `--copies` compares against this repo's main. The wave that
 * follows is the same six steps every time: sync each checkout, commit, push,
 * and for buzzcasting-utils go through a scratch branch because its main requires
 * the secret scan to have passed on the commit. Doing that by hand is how a repo
 * gets forgotten, so this starts the checkouts' sync-and-push steps
 * together, except a repo that follows another checkout's remote (backup
 * adopts the app's), which starts once that one has pushed. The runner spawns a
 * command and returns a promise for it, so "together" is real: the plain
 * checkouts' pushes run in their own processes at the same time instead of one
 * blocking subprocess at a time.
 *
 * Only utils has to wait on GitHub, so its scratch push goes first, the other
 * checkouts are pushed while that scan runs, and its merge and main push are
 * finished afterwards: the scan overlaps the rest of the wave instead of making
 * it queue behind a status check nothing else depends on. Both waits start on
 * five seconds, which catches a scan that takes the usual ten at once, and back
 * off from there, so neither spends a lookup every five seconds on a run that
 * has stopped moving.
 *
 * Usage:
 *   node scripts/rollout-copies.mjs             sync, commit and push every repo
 *   node scripts/rollout-copies.mjs --dry-run   report which copies differ, change nothing
 *
 * Run it from buzzcasting-storage after the canonical change is already on main:
 * `--sync` reads the published files, so an uncommitted or unpushed edit would be
 * compared against the version it is meant to replace.
 *
 * A canonical push that lands while the wave is pushing makes the copies it just
 * wrote stale again, which would leave that commit's drift run waiting for a
 * second wave. Once the pushes are done the wave re-reads main and, when it has
 * moved, syncs and pushes what it wrote once more before waiting for the run.
 *
 * Exit codes:
 *   0  every repo landed, or there was nothing to do
 *   1  a step failed (the message names the repo and the command)
 *   2  this checkout is not ready for a wave
 *
 * Requires `gh` on PATH for the scratch-branch wait, and GITHUB_TOKEN to lift the
 * anonymous rate limit on the contents API when the six syncs run.
 */

import { spawn } from "node:child_process";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

import { pollDelayMs } from "./check-copies-in-sync.mjs";
import { SHARED_FILES } from "./check-pnpm-pin.mjs";

const EXIT_OK = 0;
const EXIT_FAILED = 1;
const EXIT_UNUSABLE = 2;

// Every checkout that carries the shared scripts, in the order a wave updates
// them: the app pushes its own commit, then `backup` follows it, since backup is
// a second checkout of the same remote.
export const WAVE = [
	{ name: "buzzcasting-utils", dir: "../buzzcasting-utils", push: "scratch" },
	{ name: "buzzcasting-sncf", dir: "../customers/sncf", push: "main" },
	{ name: "buzzcasting-axa", dir: "../axa", push: "main" },
	{ name: "buzzcasting-axagroup", dir: "../axagroup", push: "main" },
	{ name: "buzzcasting-app", dir: "../buzzcasting-app", push: "main" },
	{ name: "backup", dir: "../backup", push: "follow" },
];

// Only utils has a required status check on main, so only utils needs the
// scratch branch and the wait.
const REQUIRED_CHECK = "Secret scan";
const BRANCH = "ci/copies-wave";
/** The interval a wave's waits poll at first, in milliseconds. */
export const POLL_MS = 5_000;

/**
 * A wait's ceiling, in milliseconds: the backoff schedule's own sum.
 *
 * @param {number} attempts how many polls the wait allows
 * @returns {number} the total time those polls cover
 */
const scheduleSum = (attempts) => Array.from({ length: attempts }, (_, poll) => pollDelayMs(poll)).reduce((sum, delay) => sum + delay, 0);

// The scan on utils' scratch branch is the wave's critical path, and it
// normally finishes about ten seconds after its push, so its first three looks
// stay at five seconds. The old wait was forty flat polls, 200s; twelve looks on
// the backoff schedule cover 195s of that, still far above a healthy scan.
const SCAN_ATTEMPTS = 12;

/** How long the wave waits for utils' scratch-branch scan, in milliseconds: the backoff schedule's own sum. */
export const SCAN_WAIT_MS = scheduleSum(SCAN_ATTEMPTS);

// The other half of a wave: the drift check on this repo's main watches the
// canonical commit and goes green once the siblings have caught up. It can be
// cancelled or failed by things outside the wave (a superseded run, a cancelled
// run, a sibling that did not land), so the wave waits for it too instead of
// leaving a red or cancelled run as the only record.
const DRIFT_WORKFLOW = "Copies drift";
const DRIFT_BRANCH = "main";
// The drift job's own `timeout-minutes: 12` is the outer bound, and its check
// gives up after `--wait 600`. A healthy run goes green seconds after the last
// sibling lands, and a stuck one only needs to be noticed, so the wait starts at
// the scan's five seconds and then backs off on the drift check's own schedule
// (5s three times, then 10s, 20s and a 30s ceiling): 27 looks is about the eleven
// minutes of waiting the flat interval gave, in a fifth of the `gh run list`
// calls. Inside both bounds, so a run still in progress at this ceiling is one
// GitHub is about to kill rather than one worth waiting for, and the wave says so
// instead of outliving it.
const DRIFT_ATTEMPTS = 27;

/** How long the wave waits for this repo's drift run, in milliseconds: the backoff schedule's own sum. */
export const DRIFT_WAIT_MS = scheduleSum(DRIFT_ATTEMPTS);

/**
 * Run one command and fail the wave when it does.
 *
 * @param {{ status: number | null, stdout: string, stderr: string }} result
 * @param {string} what a description for the error
 * @returns {{ status: number | null, stdout: string, stderr: string }} the result
 */
function must(result, what) {
	if (result.status !== 0) {
		throw new Error(`${what} failed: ${(result.stderr || result.stdout).trim()}`);
	}
	return result;
}

/**
 * Wait for a workflow run that belongs to one commit, then let the caller
 * continue.
 *
 * @param {object} options
 * @param {(command: string, args: string[], cwd: string) => Promise<{ status: number | null, stdout: string }>} options.run
 * @param {string} options.dir the repo checkout
 * @param {string} options.head the commit the run has to belong to
 * @param {(message: string) => void} options.log
 * @param {(delay: number) => Promise<void>} options.sleep waits this many milliseconds; the caller owns the timer
 * @param {(poll: number) => number} [options.delayFor] the wait before the next poll, by poll index; defaults to the scan's backoff
 * @param {string} [options.workflow] the workflow whose run is awaited
 * @param {string} [options.branch] the branch that run belongs to
 * @param {number} [options.attempts] how many polls before giving up; defaults to the scan's budget
 * @param {number} [options.limit] how many runs to look at, newest first
 * @param {boolean} [options.optional] a commit with no run returns instead of failing
 * @param {boolean} [options.allowSuperseded] a cancelled run is followed when a newer one exists
 * @returns {Promise<string>} the conclusion that let the wave continue
 */
export async function waitForCheck({
	run,
	dir,
	head,
	log,
	sleep,
	delayFor = pollDelayMs,
	workflow = REQUIRED_CHECK,
	branch = BRANCH,
	attempts = SCAN_ATTEMPTS,
	limit = 1,
	optional = false,
	allowSuperseded = false,
}) {
	// The commit whose run is being watched: the pushed one, then whichever newer
	// run took over from it.
	let watched = head;
	let seen = false;
	for (let attempt = 1; attempt <= attempts; attempt += 1) {
		const result = must(
			await run("gh", ["run", "list", "--branch", branch, "--workflow", workflow, "--limit", String(limit), "--json", "status,conclusion,headSha"], dir),
			"gh run list",
		);
		const runs = JSON.parse(result.stdout || "[]");
		// A leftover branch carries the previous wave's run, and that run may be a
		// failure that would stop this wave before its own run even appears. Only a
		// run for the commit just pushed counts.
		const index = runs.findIndex((candidate) => candidate?.headSha === watched);
		if (index === -1) {
			log(`  waiting for a run of ${watched.slice(0, 7)} for ${workflow} on ${branch} (attempt ${attempt}/${attempts})`);
			await sleep(delayFor(attempt - 1));
			continue;
		}
		seen = true;
		const latest = runs[index];
		if (latest.status === "completed") {
			if (latest.conclusion === "success") {
				return latest.conclusion;
			}
			// `cancel-in-progress` kills this commit's check when a newer push starts
			// its own, and the newer run is what decides whether the siblings caught
			// up. Failing here would trade the old silence for a false red, so follow
			// that run to its conclusion; a cancellation with nothing newer behind it
			// is still a failure.
			if (allowSuperseded && latest.conclusion === "cancelled" && index > 0) {
				const newer = runs[0]?.headSha;
				log(`  ${workflow} for ${watched.slice(0, 7)} was cancelled by a newer run for ${String(newer).slice(0, 7)}; following it`);
				watched = newer;
				await sleep(delayFor(attempt - 1));
				continue;
			}
			throw new Error(`${workflow} on ${branch} finished ${latest.conclusion}`);
		}
		log(`  waiting for ${workflow} on ${branch} (attempt ${attempt}/${attempts})`);
		await sleep(delayFor(attempt - 1));
	}
	if (optional && !seen) {
		// A wave that changed no shared file triggers no drift run at all.
		log(`  no ${workflow} run for ${watched.slice(0, 7)}; nothing to wait for`);
		return "absent";
	}
	throw new Error(`${workflow} did not finish on ${branch}; main was not updated`);
}

/**
 * Sync every checkout, commit what changed and push it.
 *
 * The runner is injected so the sequence can be tested without touching GitHub.
 *
 * @param {object} options
 * @param {string} options.storageDir the buzzcasting-storage checkout
 * @param {(command: string, args: string[], cwd: string) => Promise<{ status: number | null, stdout: string, stderr: string }>} options.run
 * @param {(message: string) => void} [options.log]
 * @param {(delay: number) => Promise<void>} [options.sleep] waits this many milliseconds; the caller owns the timer
 * @param {typeof WAVE} [options.repos]
 * @param {boolean} [options.dryRun] report the drift instead of repairing it
 * @returns {Promise<{ updated: string[], clean: string[], dryRun: boolean }>} the outcome
 */
export async function rollout({ storageDir, run, log = () => {}, sleep, repos = WAVE, dryRun = false }) {
	const status = must(await run("git", ["status", "--porcelain", "--", ...SHARED_FILES], storageDir), "git status");
	if (status.stdout.trim() !== "") {
		throw new Error("the shared files have uncommitted changes here; commit and push them before a wave");
	}
	must(await run("git", ["fetch", "origin"], storageDir), "git fetch");
	// The canonical commit the wave copies from; it moves if a newer push lands
	// while the wave is running.
	let commit = must(await run("git", ["rev-parse", "HEAD"], storageDir), "git rev-parse HEAD").stdout.trim();
	const upstream = must(await run("git", ["rev-parse", "origin/main"], storageDir), "git rev-parse origin/main").stdout.trim();
	if (commit !== upstream) {
		throw new Error(`HEAD ${commit.slice(0, 7)} is not origin/main ${upstream.slice(0, 7)}; push the canonical change first`);
	}

	const updated = [];
	const clean = [];

	// Sync one checkout to the canonical bytes of `from`, commit and push them.
	// Returns whether anything was written, so the caller can tell a repo the wave
	// updated from one that was already canonical, and -- for a scratch push -- a
	// `finish` that lands the commit on main once its required check has passed.
	const land = async (repo, from) => {
		const message = `chore(scripts): sync the shared scripts from buzzcasting-storage@${from.slice(0, 7)}`;
		const dir = path.resolve(storageDir, repo.dir);
		const syncArgs = dryRun ? [path.join(storageDir, "scripts/check-pnpm-pin.mjs"), "--copies", dir] : [path.join(storageDir, "scripts/check-pnpm-pin.mjs"), "--sync", dir];
		const synced = await run(process.execPath, syncArgs, storageDir);
		// 0 is "already canonical", 1 is "wrote files" for --sync and "differs" for
		// --copies; 2 means the check could not read the canonical files at all.
		if (synced.status === EXIT_UNUSABLE) {
			throw new Error(`${repo.name}: could not read the canonical files\n${synced.stderr.trim()}`);
		}
		if (synced.status !== EXIT_OK && synced.status !== EXIT_FAILED) {
			throw new Error(`${repo.name}: sync exited ${synced.status}\n${synced.stderr.trim()}`);
		}
		if (synced.status === EXIT_OK) {
			log(`${repo.name}: already canonical`);
			return { written: false };
		}
		if (dryRun) {
			log(`${repo.name}: differs`);
			return { written: true };
		}

		if (repo.push === "follow") {
			// backup shares buzzcasting-app's remote, so it takes the pushed commit
			// rather than making one of its own; committing first would only be
			// thrown away by the reset.
			must(await run("git", ["fetch", "origin"], dir), `${repo.name}: git fetch`);
			must(await run("git", ["reset", "--hard", "origin/main"], dir), `${repo.name}: adopt origin/main`);
			log(`${repo.name}: adopted origin/main`);
			return { written: true };
		}

		must(await run("git", ["add", "-A", "--", ...SHARED_FILES], dir), `${repo.name}: git add`);
		const staged = await run("git", ["diff", "--cached", "--quiet"], dir);
		if (staged.status === 0) {
			log(`${repo.name}: nothing staged after the sync`);
			return { written: false };
		}
		must(await run("git", ["commit", "-m", message], dir), `${repo.name}: git commit`);

		if (repo.push === "main") {
			must(await run("git", ["push", "origin", "main"], dir), `${repo.name}: git push main`);
			log(`${repo.name}: pushed`);
			return { written: true };
		}

		// The scratch branch carries the commit through a status check on GitHub.
		// Pushing it is local work; the wait for the check and the merge that
		// follows are returned as `finish`, so the caller can push the other
		// checkouts while GitHub runs the check.
		const pushed = must(await run("git", ["rev-parse", "HEAD"], dir), `${repo.name}: git rev-parse HEAD`).stdout.trim();
		// Replace any branch an interrupted wave left behind instead of letting a
		// non-fast-forward rejection block this one; the branch is disposable and
		// only exists to carry the commit through the check.
		must(await run("git", ["push", "--force", "origin", `HEAD:refs/heads/${BRANCH}`], dir), `${repo.name}: push scratch branch`);
		log(`${repo.name}: scratch branch pushed; its required check runs while the other checkouts are pushed`);
		return {
			written: true,
			finish: async () => {
				await waitForCheck({ run, dir, head: pushed, log, sleep });
				must(await run("git", ["fetch", "origin"], dir), `${repo.name}: git fetch`);
				must(await run("git", ["merge", "--ff-only", `origin/${BRANCH}`], dir), `${repo.name}: fast-forward main`);
				must(await run("git", ["push", "origin", "main"], dir), `${repo.name}: git push main`);
				await run("git", ["push", "origin", "--delete", BRANCH], dir);
				log(`${repo.name}: pushed`);
			},
		};
	};

	// The deferred halves of the scratch pushes, drained after the loop so the
	// scan and the other checkouts' pushes overlap.
	const pending = [];
	const finishPending = async () => {
		for (const finish of pending.splice(0)) {
			await finish();
		}
	};
	const push = async (repo, from) => {
		const outcome = await land(repo, from);
		if (outcome.finish) {
			pending.push(outcome.finish);
		}
		return outcome.written;
	};

	// The sync-and-push steps of the checkouts that do not follow another
	// checkout's remote start together, so the wave's pushes overlap; a repo
	// that follows another (backup) starts once those have pushed, since it
	// adopts origin/main. The results are recorded in `repos` order regardless.
	const pushRepos = async (reposToPush, from) => {
		const plain = [];
		const followers = [];
		for (const repo of reposToPush) {
			(repo.push === "follow" ? followers : plain).push(repo);
		}
		const written = new Map();
		await Promise.all(plain.map((repo) => push(repo, from).then((flag) => written.set(repo.name, flag))));
		for (const repo of followers) {
			written.set(repo.name, await push(repo, from));
		}
		return reposToPush.map((repo) => written.get(repo.name));
	};

	const writtenRepos = await pushRepos(repos, commit);
	for (const [index, repo] of repos.entries()) {
		if (writtenRepos[index]) {
			updated.push(repo.name);
		} else {
			clean.push(repo.name);
		}
	}
	await finishPending();

	// A canonical commit can land while the wave is pushing, which leaves the bytes
	// it just wrote stale again and makes the drift run for that newer commit wait
	// for a second wave. Re-read main once the pushes are done and, when it moved,
	// land what the wave wrote again from it. Two passes is the ceiling: a third
	// move means pushes are still coming and the next wave's drift run will catch
	// them.
	const RESYNC_PASSES = 2;
	if (!dryRun && updated.length > 0) {
		for (let pass = 0; pass < RESYNC_PASSES; pass += 1) {
			must(await run("git", ["fetch", "origin"], storageDir), "git fetch");
			const moved = must(await run("git", ["rev-parse", "origin/main"], storageDir), "git rev-parse origin/main").stdout.trim();
			if (moved === commit) {
				break;
			}
			log(`origin/main moved to ${moved.slice(0, 7)} while the wave was pushing; landing what it wrote again`);
			commit = moved;
			const toResync = repos.filter((repo) => updated.includes(repo.name));
			await pushRepos(toResync, commit);
			await finishPending();
		}
	}

	if (!dryRun && updated.length > 0) {
		// The drift check on the commit the copies now carry is what proves the
		// siblings actually took them; a cancelled or failed run there used to be
		// noticed only by whoever happened to look at the Actions tab.
		await waitForCheck({
			run,
			dir: storageDir,
			head: commit,
			log,
			sleep,
			workflow: DRIFT_WORKFLOW,
			branch: DRIFT_BRANCH,
			attempts: DRIFT_ATTEMPTS,
			delayFor: pollDelayMs,
			limit: 5,
			optional: true,
			allowSuperseded: true,
		});
	}

	return { updated, clean, dryRun };
}

// Spawn each command and hand back a promise for its exit, so the callers that
// run together (the plain checkouts in `pushRepos`) overlap in separate
// processes instead of queueing behind one blocked call. stdin is closed, as a
// spawnSync call left it, so a child that tries to prompt fails instead of
// hanging with its input pipe open.
function defaultRun() {
	return (command, args, cwd) =>
		new Promise((resolve) => {
			const child = spawn(command, args, { cwd, env: process.env, stdio: ["ignore", "pipe", "pipe"] });
			let stdout = "";
			let stderr = "";
			let settled = false;
			const settle = (status) => {
				if (settled) {
					return;
				}
				settled = true;
				resolve({ status, stdout, stderr });
			};
			// stdout and stderr are utf8 because they are read as text, as spawnSync's
			// `encoding` did.
			child.stdout.setEncoding("utf8");
			child.stderr.setEncoding("utf8");
			child.stdout.on("data", (chunk) => {
				stdout += chunk;
			});
			child.stderr.on("data", (chunk) => {
				stderr += chunk;
			});
			// A missing binary (gh not on PATH) arrives as `error`, never as an exit
			// code; a null status makes `must` report it like any other failure.
			child.on("error", (error) => {
				stderr += error.message;
				settle(null);
			});
			child.on("close", (status) => settle(status));
		});
}

async function main() {
	const storageDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
	const dryRun = process.argv.includes("--dry-run");
	try {
		const { updated, clean, dryRun: preview } = await rollout({
			storageDir,
			run: defaultRun(),
			log: (message) => console.log(`rollout-copies: ${message}`),
			sleep: (delay = POLL_MS) => new Promise((resolve) => setTimeout(resolve, delay)),
			dryRun,
		});
		if (preview) {
			console.log(`rollout-copies: ${updated.length} would change, ${clean.length} already canonical`);
		} else if (updated.length === 0) {
			console.log("rollout-copies: nothing to do; every checkout is canonical");
		} else {
			console.log(`rollout-copies: ${updated.join(", ")} updated`);
		}
		process.exit(EXIT_OK);
	} catch (error) {
		console.error(`rollout-copies: ${error.message}`);
		process.exit(EXIT_FAILED);
	}
}

const invokedDirectly = /rollout-copies\.mjs$/.test(process.argv[1] ?? "");

if (invokedDirectly) {
	await main();
}
