import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { DRIFT_WAIT_MS, POLL_MS, rollout, SCAN_WAIT_MS, waitForCheck } from "../scripts/rollout-copies.mjs";

interface Result { status: number | null; stdout: string; stderr: string }
interface Call { command: string; args: string[]; cwd: string }
interface Check { conclusion: string; headSha?: string }
// One `gh run list` answer: a single run, or the whole newest-first list.
type GhResponse = Check | Check[];

function runsOf(response: GhResponse) {
	return (Array.isArray(response) ? response : [response]).map((check) => ({
		headSha: check.headSha ?? "aaaaaaa1",
		status: check.conclusion === "pending" ? "in_progress" : "completed",
		conclusion: check.conclusion,
	}));
}

// Absolute so the expectations resolve the same way on every platform; the
// script resolves each repo's dir against it with path.resolve.
const STORAGE = path.resolve("repos/buzzcasting-storage");

const REPOS = [
	{ name: "buzzcasting-axa", dir: "../axa", push: "main" },
	{ name: "buzzcasting-utils", dir: "../buzzcasting-utils", push: "scratch" },
	{ name: "backup", dir: "../backup", push: "follow" },
];

const dirOf = (repo: (typeof REPOS)[number]) => path.resolve(STORAGE, repo.dir);
const [AXA, UTILS, BACKUP] = REPOS;

function ok(stdout = ""): Result {
	return { status: 0, stdout, stderr: "" };
}

/**
 * A runner that answers from a script of results, and records every call so the
 * test can assert the order of the wave. It is asynchronous, as the real runner
 * is: `delayMs` holds a call in flight long enough for another checkout's
 * command to start beside it, and `peak()` reports the most calls that were ever
 * in flight at once.
 */
function runner(options: { syncStatus?: Record<string, number | number[]>; checks?: GhResponse[]; drift?: GhResponse[]; storageDirty?: string; main?: string | string[]; delayMs?: number } = {}) {
	const { syncStatus = {}, checks = [{ conclusion: "success" }], drift = [{ conclusion: "success" }], storageDirty = "", main = "aaaaaaa1", delayMs = 0 } = options;
	const calls: Call[] = [];
	let inFlight = 0;
	let peak = 0;
	const checkResults = [...checks];
	const driftResults = [...drift];
	// Successive answers for `rev-parse origin/main`: the check at the start of the
	// wave, then the one after its pushes. The last value sticks.
	const mains = Array.isArray(main) ? [...main] : [main];
	const syncs = new Map(Object.entries(syncStatus));
	const answer = (command: string, args: string[], cwd: string): Result => {
		calls.push({ command, args, cwd });
		if (command === "git" && args[0] === "status") {
			return ok(storageDirty);
		}
		if (command === "git" && args[0] === "rev-parse") {
			return ok(args[1] === "origin/main" ? `${mains.length > 1 ? mains.shift()! : mains[0]}\n` : "aaaaaaa1\n");
		}
		if (command === "git" && args[0] === "diff" && args[1] === "--cached") {
			return { status: 1, stdout: "", stderr: "" };
		}
		if (command === process.execPath) {
			const target = args[args.length - 1]!;
			const name = REPOS.find((repo) => dirOf(repo) === target)?.name ?? target;
			const queue = syncs.get(name);
			const status = Array.isArray(queue) ? (queue.length > 1 ? queue.shift()! : queue[0]!) : (queue ?? 1);
			return status === 0 ? ok() : { status, stdout: "", stderr: "differs" };
		}
		if (command === "gh") {
			const queue = args.includes("Copies drift") ? driftResults : checkResults;
			const response = queue.length > 1 ? queue.shift()! : queue[0]!;
			return ok(JSON.stringify(runsOf(response)));
		}
		return ok();
	};
	const run = async (command: string, args: string[], cwd: string): Promise<Result> => {
		inFlight += 1;
		peak = Math.max(peak, inFlight);
		try {
			const result = answer(command, args, cwd);
			if (delayMs > 0) {
				await new Promise((resolve) => setTimeout(resolve, delayMs));
			}
			return result;
		} finally {
			inFlight -= 1;
		}
	};
	return { run, calls, peak: () => peak };
}

describe("rollout", () => {
	it("syncs, commits and pushes each repo, using the scratch branch for utils", async () => {
		const { run, calls } = runner();
		const result = await rollout({ storageDir: STORAGE, run, repos: REPOS, sleep: async () => {} });

		expect(result.updated).toEqual(["buzzcasting-axa", "buzzcasting-utils", "backup"]);

		const axa = calls.filter((call) => call.cwd === dirOf(AXA));
		expect(axa.map((call) => [call.command, call.args[0]])).toEqual([
			["git", "add"],
			["git", "diff"],
			["git", "commit"],
			["git", "push"],
		]);
		expect(axa.at(-1)?.args).toEqual(["push", "origin", "main"]);

		const utils = calls.filter((call) => call.cwd === dirOf(UTILS));
		expect(utils.map((call) => call.args.join(" "))).toEqual([
			"add -A -- scripts/check-pnpm-pin.mjs scripts/check-age-gate.mjs scripts/check-age-gate.unit.mjs",
			"diff --cached --quiet",
			"commit -m chore(scripts): sync the shared scripts from buzzcasting-storage@aaaaaaa",
			"rev-parse HEAD",
			"push --force origin HEAD:refs/heads/ci/copies-wave",
			"run list --branch ci/copies-wave --workflow Secret scan --limit 1 --json status,conclusion,headSha",
			"fetch origin",
			"merge --ff-only origin/ci/copies-wave",
			"push origin main",
			"push origin --delete ci/copies-wave",
		]);

		const backup = calls.filter((call) => call.cwd === dirOf(BACKUP));
		expect(backup.map((call) => call.args.join(" "))).toEqual(["fetch origin", "reset --hard origin/main"]);

		const syncs = calls.filter((call) => call.command === process.execPath).map((call) => call.args.at(-1));
		expect(syncs).toEqual([dirOf(AXA), dirOf(UTILS), dirOf(BACKUP)]);

		// The wave is not done until this repo's drift run for the canonical commit
		// has passed; it is the check that the siblings took the copies.
		expect(calls.at(-1)?.cwd).toBe(STORAGE);
		expect(calls.at(-1)?.args).toContain("Copies drift");
	});

	it("lands what it wrote again when main moves under the wave", async () => {
		// A canonical commit landing mid-wave leaves the copies this wave just
		// pushed stale again; without a second pass the drift run for that commit
		// waits for another wave instead of going green.
		const { run, calls } = runner({
			main: ["aaaaaaa1", "ddddddd4"],
			syncStatus: { "buzzcasting-axa": [1, 1], "buzzcasting-utils": [1, 0], "backup": [1, 1] },
			drift: [{ conclusion: "success", headSha: "ddddddd4" }],
		});

		const result = await rollout({ storageDir: STORAGE, run, repos: REPOS, sleep: async () => {} });

		// Every repo the wave wrote is synced from the newer commit; utils already
		// matched it on that pass, so it is not pushed a second time.
		const syncs = calls.filter((call) => call.command === process.execPath).map((call) => call.args.at(-1));
		expect(syncs).toEqual([dirOf(AXA), dirOf(UTILS), dirOf(BACKUP), dirOf(AXA), dirOf(UTILS), dirOf(BACKUP)]);

		const messages = calls
			.filter((call) => call.cwd === dirOf(AXA) && call.args[0] === "commit")
			.map((call) => call.args[2]);
		expect(messages).toEqual([
			"chore(scripts): sync the shared scripts from buzzcasting-storage@aaaaaaa",
			"chore(scripts): sync the shared scripts from buzzcasting-storage@ddddddd",
		]);

		// The drift run that decides the wave is the one for the newer commit.
		expect(result.updated).toEqual(["buzzcasting-axa", "buzzcasting-utils", "backup"]);
	});

	it("waits for the drift run for less time than that job is allowed to live", async () => {
		// The workflow's `timeout-minutes` is the outer bound: waiting past it would
		// leave the wave watching a run GitHub has already killed.
		const workflow = readFileSync(path.join(__dirname, "..", ".github/workflows/copies-drift.yml"), "utf8");
		const minutes = Number(/timeout-minutes:\s*(\d+)/.exec(workflow)?.[1]);

		expect(minutes).toBeGreaterThan(0);
		expect(DRIFT_WAIT_MS).toBeLessThan(minutes * 60_000);
	});

	it("caps the scan job above the wave's wait instead of GitHub's six-hour default", async () => {
		// A hung scan used to hold a runner for the default six hours. The cap has
		// to stay above the wave's own wait, or the wave would be watching a run
		// GitHub had already killed.
		const workflow = readFileSync(path.join(__dirname, "..", ".github/workflows/secret-scan.yml"), "utf8");
		const minutes = Number(/timeout-minutes:\s*(\d+)/.exec(workflow)?.[1]);

		expect(minutes).toBeGreaterThan(0);
		expect(minutes).toBeLessThan(360);
		expect(SCAN_WAIT_MS).toBeLessThan(minutes * 60_000);
	});

	it("backs the drift wait off after its first three five-second polls", async () => {
		// A healthy drift run goes green seconds after the last sibling lands, so the
		// first looks stay at the scan's five seconds and a run that finished just
		// after the last push is caught at once. A stuck run then backs off on the
		// drift check's own schedule instead of spending 132 lookups on the same
		// eleven minutes of waiting.
		const { run, calls } = runner({ drift: [{ conclusion: "pending" }] });
		const delays: number[] = [];

		await expect(
			rollout({
				storageDir: STORAGE,
				run,
				repos: REPOS,
				sleep: async (delay: number) => {
					delays.push(delay);
				},
			}),
		).rejects.toThrow(/did not finish/);

		const driftPolls = calls.filter((call) => call.command === "gh" && call.args.includes("Copies drift")).length;
		expect(POLL_MS).toBe(5_000);
		expect(delays.slice(0, 4)).toEqual([POLL_MS, POLL_MS, POLL_MS, 10_000]);
		expect(delays.at(-1)).toBe(30_000);
		// A fifth of the lookups the flat interval made, and the waits still add up to
		// the ceiling the wave reports.
		expect(driftPolls).toBeGreaterThan(20);
		expect(driftPolls).toBeLessThan(30);
		expect(delays.reduce((sum, ms) => sum + ms, 0)).toBe(DRIFT_WAIT_MS);
	});

	it("backs the scratch-scan wait off the same way, staying inside its old ceiling", async () => {
		// A healthy scan goes green about ten seconds after the push, so its first
		// looks stay at five seconds; one that stops moving then backs off on the
		// drift wait's schedule. Twelve looks cover the 195s the forty flat polls
		// (200s) gave, in a third of the `gh run list` calls.
		const { run, calls } = runner({ checks: [{ conclusion: "pending" }] });
		const delays: number[] = [];

		await expect(
			rollout({
				storageDir: STORAGE,
				run,
				repos: REPOS,
				sleep: async (delay: number) => {
					delays.push(delay);
				},
			}),
		).rejects.toThrow(/Secret scan did not finish/);

		const polls = calls.filter((call) => call.command === "gh" && call.args.includes("Secret scan")).length;
		expect(delays.slice(0, 4)).toEqual([POLL_MS, POLL_MS, POLL_MS, 10_000]);
		expect(delays.at(-1)).toBe(30_000);
		expect(polls).toBe(12);
		expect(delays.reduce((sum, ms) => sum + ms, 0)).toBe(SCAN_WAIT_MS);
		// The ceiling the flat forty polls gave: no longer, and not much shorter.
		expect(SCAN_WAIT_MS).toBeLessThanOrEqual(40 * POLL_MS);
		expect(SCAN_WAIT_MS).toBeGreaterThan(40 * POLL_MS - 30_000);
	});

	it("does nothing when every checkout is canonical", async () => {
		const syncStatus = Object.fromEntries(REPOS.map((repo) => [repo.name, 0]));
		const { run, calls } = runner({ syncStatus });
		const result = await rollout({ storageDir: STORAGE, run, repos: REPOS, sleep: async () => {} });

		expect(result.updated).toEqual([]);
		expect(result.clean).toEqual(["buzzcasting-axa", "buzzcasting-utils", "backup"]);
		expect(calls.some((call) => call.command === "git" && ["add", "commit", "push"].includes(call.args[0]!))).toBe(false);
	});

	it("refuses to run with uncommitted canonical files", async () => {
		const { run, calls } = runner({ storageDirty: " M scripts/check-pnpm-pin.mjs\n" });

		await expect(rollout({ storageDir: STORAGE, run, repos: REPOS })).rejects.toThrow(/uncommitted changes/);
		expect(calls.some((call) => call.command === process.execPath)).toBe(false);
	});

	it("keeps two checkouts' commands in flight at once", async () => {
		// The plain checkouts start together, so their pushes only overlap if the
		// runner is awaited rather than blocked on: a synchronous runner starts them
		// together but still runs one subprocess at a time, and the commits landed
		// seconds apart. axa (main) and utils (scratch) are both plain here.
		const { run, peak } = runner({ delayMs: 10 });

		await rollout({ storageDir: STORAGE, run, repos: REPOS, sleep: async () => {} });

		expect(peak()).toBeGreaterThan(1);
	});

	it("starts the checkouts that do not follow another remote before a follower", async () => {
		// The plain checkouts' sync-and-push steps start together, and backup,
		// which follows the app's remote, only starts once those have pushed.
		const { run, calls } = runner();
		await rollout({ storageDir: STORAGE, run, repos: REPOS, sleep: async () => {} });

		const firstCallOf = (cwd: string, joined: string) => calls.findIndex((call) => call.cwd === cwd && call.args.join(" ") === joined);
		const backupReset = firstCallOf(dirOf(BACKUP), "reset --hard origin/main");
		expect(backupReset).toBeGreaterThan(-1);
		// backup only starts once the plain checkouts have pushed; utils' main
		// push is deferred until its scratch check, so only axa's immediate
		// push can be compared with backup's first call.
		expect(firstCallOf(dirOf(AXA), "push origin main")).toBeLessThan(backupReset);
	});

	it("stops the wave when the required check fails", async () => {
		const { run, calls } = runner({ checks: [{ conclusion: "failure" }] });

		await expect(rollout({ storageDir: STORAGE, run, repos: REPOS, sleep: async () => {} })).rejects.toThrow(
			/Secret scan on ci\/copies-wave finished failure/,
		);
		const utils = calls.filter((call) => call.cwd === dirOf(UTILS));
		expect(utils.some((call) => call.args.join(" ") === "push origin main")).toBe(false);
		// The other checkouts are pushed while the scan runs, so a failed scan leaves
		// them updated and utils behind; the drift check on main names utils as the
		// one that did not take the copies.
		expect(calls.some((call) => call.cwd === dirOf(AXA) && call.args.join(" ") === "push origin main")).toBe(true);
		expect(calls.some((call) => call.args.includes("Copies drift"))).toBe(false);
	});

	it("pushes the other checkouts while utils waits on its required check", async () => {
		// utils' main is gated by a status check on GitHub, and nothing else in the
		// wave depends on it, so the other checkouts must not queue behind that wait.
		const { run, calls } = runner();
		await rollout({ storageDir: STORAGE, run, repos: REPOS, sleep: async () => {} });

		const indexOf = (cwd: string, joined: string) => calls.findIndex((call) => call.cwd === cwd && call.args.join(" ") === joined);
		const scratch = indexOf(dirOf(UTILS), "push --force origin HEAD:refs/heads/ci/copies-wave");
		const backup = indexOf(dirOf(BACKUP), "reset --hard origin/main");
		const utilsMain = indexOf(dirOf(UTILS), "push origin main");

		expect(scratch).toBeGreaterThan(-1);
		expect(backup).toBeGreaterThan(scratch);
		// the merge and the main push wait for the scan, after the other checkouts
		expect(utilsMain).toBeGreaterThan(backup);
	});

	it("stops the wave when the drift check for its commit was cancelled", async () => {
		// A drift run cancelled or failed for the commit just pushed used to leave
		// the wave reporting success; only the Actions tab showed the gap.
		const { run, calls } = runner({ drift: [{ conclusion: "cancelled" }] });

		await expect(rollout({ storageDir: STORAGE, run, repos: REPOS, sleep: async () => {} })).rejects.toThrow(
			/Copies drift on main finished cancelled/,
		);
		const drift = calls.filter((call) => call.command === "gh" && call.args.includes("Copies drift"));
		expect(drift).toHaveLength(1);
		expect(drift[0]?.cwd).toBe(STORAGE);
		expect(drift[0]?.args).toEqual(["run", "list", "--branch", "main", "--workflow", "Copies drift", "--limit", "5", "--json", "status,conclusion,headSha"]);
	});

	it("follows the newer drift run when its own was cancelled", async () => {
		// `cancel-in-progress` kills this commit's check as soon as the next push
		// starts its own; the newer run is what decides whether the siblings caught
		// up, so the wave waits for that one instead of guessing.
		const { run, calls } = runner({
			drift: [
				[{ conclusion: "pending", headSha: "ccccccc3" }, { conclusion: "cancelled" }],
				[{ conclusion: "success", headSha: "ccccccc3" }],
			],
		});

		const result = await rollout({ storageDir: STORAGE, run, repos: REPOS, sleep: async () => {} });

		expect(result.updated).toEqual(["buzzcasting-axa", "buzzcasting-utils", "backup"]);
		const drift = calls.filter((call) => call.command === "gh" && call.args.includes("Copies drift"));
		expect(drift).toHaveLength(2);
	});

	it("survives a drift check slower than the old five-minute ceiling", async () => {
		// The workflow gets 12 minutes; the old 20 polls of 15s gave it 5. A run
		// still in progress is waited for past that, and only a run for its commit
		// that has not finished by the new ceiling the wave reports as failed.
		const { run, calls } = runner({ drift: [{ conclusion: "pending" }] });

		await expect(rollout({ storageDir: STORAGE, run, repos: REPOS, sleep: async () => {} })).rejects.toThrow(/did not finish/);
		const drift = calls.filter((call) => call.command === "gh" && call.args.includes("Copies drift"));
		expect(drift.length).toBeGreaterThan(20);
	});

	it("does not fail a wave whose commit has no drift run", async () => {
		// The drift workflow is path-filtered, so a wave that changed no shared file
		// triggers nothing here; the newest run belongs to some other commit.
		const { run, calls } = runner({ drift: [{ conclusion: "failure", headSha: "bbbbbbb2" }] });

		const result = await rollout({ storageDir: STORAGE, run, repos: REPOS, sleep: async () => {} });

		expect(result.updated).toEqual(["buzzcasting-axa", "buzzcasting-utils", "backup"]);
		const drift = calls.filter((call) => call.command === "gh" && call.args.includes("Copies drift"));
		expect(drift.length).toBeGreaterThan(1);
	});

	it("reports the drift without touching a checkout in a dry run", async () => {
		const { run, calls } = runner();
		const result = await rollout({ storageDir: STORAGE, run, repos: REPOS, dryRun: true });

		expect(result).toEqual({ updated: ["buzzcasting-axa", "buzzcasting-utils", "backup"], clean: [], dryRun: true });
		expect(calls.some((call) => call.command === "gh")).toBe(false);
		const syncCalls = calls.filter((call) => call.command === process.execPath);
		expect(syncCalls.every((call) => call.args.includes("--copies"))).toBe(true);
		expect(calls.some((call) => ["add", "commit", "push", "reset"].includes(call.args[0]!))).toBe(false);
	});
});

describe("waitForCheck", () => {
	it("ignores a run left on the branch by an earlier wave", async () => {
		const { run } = runner({ checks: [{ conclusion: "failure", headSha: "bbbbbbb2" }, { conclusion: "success" }] });
		let sleeps = 0;

		const conclusion = await waitForCheck({
			run,
			dir: dirOf(UTILS),
			head: "aaaaaaa1",
			log: () => {},
			sleep: async () => {
				sleeps += 1;
			},
		});

		expect(conclusion).toBe("success");
		expect(sleeps).toBe(1);
	});

	it("polls until the check completes", async () => {
		const { run } = runner({ checks: [{ conclusion: "pending" }, { conclusion: "pending" }, { conclusion: "success" }] });
		let sleeps = 0;

		const conclusion = await waitForCheck({
			run,
			dir: dirOf(UTILS),
			head: "aaaaaaa1",
			log: () => {},
			sleep: async () => {
				sleeps += 1;
			},
		});

		expect(conclusion).toBe("success");
		expect(sleeps).toBe(2);
	});

	it("follows the run that superseded a cancelled one to its conclusion", async () => {
		const { run } = runner({
			checks: [
				[{ conclusion: "pending", headSha: "ccccccc3" }, { conclusion: "cancelled" }],
				[{ conclusion: "success", headSha: "ccccccc3" }],
			],
		});
		let sleeps = 0;

		const conclusion = await waitForCheck({
			run,
			dir: dirOf(UTILS),
			head: "aaaaaaa1",
			log: () => {},
			sleep: async () => {
				sleeps += 1;
			},
			limit: 2,
			allowSuperseded: true,
		});

		expect(conclusion).toBe("success");
		expect(sleeps).toBe(1);
	});

	it("follows a chain of cancellations to the run that finally completes", async () => {
		const { run } = runner({
			checks: [
				[{ conclusion: "pending", headSha: "ccccccc3" }, { conclusion: "cancelled" }],
				[{ conclusion: "pending", headSha: "ddddddd4" }, { conclusion: "cancelled", headSha: "ccccccc3" }],
				[{ conclusion: "success", headSha: "ddddddd4" }],
			],
		});

		const conclusion = await waitForCheck({
			run,
			dir: dirOf(UTILS),
			head: "aaaaaaa1",
			log: () => {},
			sleep: async () => {},
			limit: 2,
			allowSuperseded: true,
		});

		expect(conclusion).toBe("success");
	});

	it("still fails a cancelled run when nothing newer has taken over", async () => {
		const { run } = runner({ checks: [{ conclusion: "cancelled" }] });

		await expect(
			waitForCheck({ run, dir: dirOf(UTILS), head: "aaaaaaa1", log: () => {}, sleep: async () => {}, limit: 2, allowSuperseded: true }),
		).rejects.toThrow(/finished cancelled/);
	});

	it("uses the scan's own budget and backoff when the caller names neither", async () => {
		// The defaults are the scratch scan's wait, so a caller that omits both
		// knobs gets the ceiling a healthy scan needs rather than a shorter one
		// nobody chose.
		const { run, calls } = runner({ checks: [{ conclusion: "pending" }] });
		const delays: number[] = [];

		await expect(
			waitForCheck({
				run,
				dir: dirOf(UTILS),
				head: "aaaaaaa1",
				log: () => {},
				sleep: async (delay: number) => {
					delays.push(delay);
				},
			}),
		).rejects.toThrow(/did not finish/);

		const polls = calls.filter((call) => call.command === "gh" && call.args.includes("Secret scan")).length;
		expect(polls).toBe(12);
		expect(delays[0]).toBe(POLL_MS);
		expect(delays.at(-1)).toBe(30_000);
		expect(delays.reduce((sum, ms) => sum + ms, 0)).toBe(SCAN_WAIT_MS);
	});

	it("gives up after the last attempt", async () => {
		const { run } = runner({ checks: [{ conclusion: "pending" }] });

		await expect(
			waitForCheck({ run, dir: dirOf(UTILS), head: "aaaaaaa1", log: () => {}, sleep: async () => {}, attempts: 3 }),
		).rejects.toThrow(/did not finish/);
	});
});
