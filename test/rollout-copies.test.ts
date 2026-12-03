import { describe, expect, it } from "vitest";

import { rollout, waitForCheck } from "../scripts/rollout-copies.mjs";

interface Result { status: number | null; stdout: string; stderr: string }
interface Call { command: string; args: string[]; cwd: string }

const STORAGE = "/repos/buzzcasting-storage";

const REPOS = [
	{ name: "buzzcasting-axa", dir: "../axa", push: "main" },
	{ name: "buzzcasting-utils", dir: "../buzzcasting-utils", push: "scratch" },
	{ name: "backup", dir: "../backup", push: "follow" },
];

function ok(stdout = ""): Result {
	return { status: 0, stdout, stderr: "" };
}

/**
 * A runner that answers from a script of results, and records every call so the
 * test can assert the order of the wave.
 */
interface Check { conclusion: string; headSha?: string }

function runner(options: { syncStatus?: Record<string, number>; checks?: Check[]; storageDirty?: string } = {}) {
	const { syncStatus = {}, checks = [{ conclusion: "success" }], storageDirty = "" } = options;
	const calls: Call[] = [];
	const checkResults = [...checks];
	const run = (command: string, args: string[], cwd: string): Result => {
		calls.push({ command, args, cwd });
		if (command === "git" && args[0] === "status") {
			return ok(storageDirty);
		}
		if (command === "git" && args[0] === "rev-parse") {
			return ok("aaaaaaa1\n");
		}
		if (command === process.execPath) {
			const target = args[args.length - 1];
			const name = REPOS.find((repo) => target.endsWith(repo.dir.replace("..", "")))?.name ?? target;
			const status = syncStatus[name] ?? 1;
			return status === 0 ? ok() : { status, stdout: "", stderr: "differs" };
		}
		if (command === "git" && args[0] === "diff" && args[1] === "--cached") {
			return { status: 1, stdout: "", stderr: "" };
		}
		if (command === "gh") {
			const check = checkResults.length > 1 ? checkResults.shift()! : checkResults[0]!;
			const { conclusion } = check;
			return ok(JSON.stringify([{ headSha: check.headSha ?? "aaaaaaa1", status: conclusion === "pending" ? "in_progress" : "completed", conclusion }]));
		}
		return ok();
	};
	return { run, calls };
}

describe("rollout", () => {
	it("syncs, commits and pushes each repo, using the scratch branch for utils", async () => {
		const { run, calls } = runner();
		const result = await rollout({ storageDir: STORAGE, run, repos: REPOS, sleep: async () => {} });

		expect(result.updated).toEqual(["buzzcasting-axa", "buzzcasting-utils", "backup"]);
		const axa = calls.filter((call) => call.cwd === "/repos/axa");
		expect(axa.map((call) => [call.command, call.args[0]])).toEqual([
			["git", "add"],
			["git", "diff"],
			["git", "commit"],
			["git", "push"],
		]);
		expect(axa.at(-1)?.args).toEqual(["push", "origin", "main"]);

		const utils = calls.filter((call) => call.cwd === "/repos/buzzcasting-utils");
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
		expect(utils.some((call) => call.command === "gh")).toBe(true);

		const backup = calls.filter((call) => call.cwd === "/repos/backup");
		expect(backup.map((call) => call.args.join(" "))).toEqual(["fetch origin", "reset --hard origin/main"]);
		const syncTargets = calls.filter((call) => call.command === process.execPath).map((call) => call.args.at(-1));
		expect(syncTargets).toEqual(["/repos/axa", "/repos/buzzcasting-utils", "/repos/backup"]);
	});

	it("does nothing when every checkout is canonical", async () => {
		const syncStatus = Object.fromEntries(REPOS.map((repo) => [repo.name, 0]));
		const { run, calls } = runner({ syncStatus });
		const result = await rollout({ storageDir: STORAGE, run, repos: REPOS, sleep: async () => {} });

		expect(result.updated).toEqual([]);
		expect(result.clean).toEqual(["buzzcasting-axa", "buzzcasting-utils", "backup"]);
		expect(calls.some((call) => call.command === "git" && ["add", "commit", "push"].includes(call.args[0]))).toBe(false);
	});

	it("refuses to run with uncommitted canonical files", async () => {
		const { run, calls } = runner({ storageDirty: " M scripts/check-pnpm-pin.mjs\n" });

		await expect(rollout({ storageDir: STORAGE, run, repos: REPOS })).rejects.toThrow(/uncommitted changes/);
		expect(calls.some((call) => call.command === process.execPath)).toBe(false);
	});

	it("stops the wave when the required check fails", async () => {
		const { run, calls } = runner({ checks: [{ conclusion: "failure" }] });

		await expect(rollout({ storageDir: STORAGE, run, repos: REPOS, sleep: async () => {} })).rejects.toThrow(/Secret scan on ci\/copies-wave finished failure/);
		const utils = calls.filter((call) => call.cwd === "/repos/buzzcasting-utils");
		expect(utils.some((call) => call.args.join(" ") === "push origin main")).toBe(false);
		expect(calls.some((call) => call.cwd === "/repos/backup")).toBe(false);
	});

	it("reports the drift without touching a checkout in a dry run", async () => {
		const { run, calls } = runner();
		const result = await rollout({ storageDir: STORAGE, run, repos: REPOS, dryRun: true });

		expect(result).toEqual({ updated: ["buzzcasting-axa", "buzzcasting-utils", "backup"], clean: [], dryRun: true });
		const syncCalls = calls.filter((call) => call.command === process.execPath);
		expect(syncCalls.every((call) => call.args.includes("--copies"))).toBe(true);
		expect(calls.some((call) => ["add", "commit", "push", "reset"].includes(call.args[0]))).toBe(false);
	});
});

describe("waitForCheck", () => {
	it("polls until the check completes", async () => {
		const { run } = runner({ checks: [{ conclusion: "pending" }, { conclusion: "pending" }, { conclusion: "success" }] });
		let sleeps = 0;

		const conclusion = await waitForCheck({ run, dir: "/repos/buzzcasting-utils", head: "aaaaaaa1", log: () => {}, sleep: async () => {
			sleeps += 1;
		} });

		expect(conclusion).toBe("success");
		expect(sleeps).toBe(2);
	});

	it("gives up after the last attempt", async () => {
		const { run } = runner({ checks: [{ conclusion: "pending" }] });

		await expect(waitForCheck({ run, dir: "/repos/buzzcasting-utils", head: "aaaaaaa1", log: () => {}, sleep: async () => {}, attempts: 3 })).rejects.toThrow(/did not finish/);
	});
});
