import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const script = join(__dirname, "..", "scripts", "check-scheduled-run.sh");

interface Run {
	created_at: string;
	conclusion: string;
}

/** `gh` replaced by a stub that always returns the same schedule-run page. */
function stubGh(runs: Run[]): string {
	const root = mkdtempSync(join(tmpdir(), "scheduled-run-"));
	const bin = join(root, "bin");
	mkdirSync(bin);
	const payload = JSON.stringify({
		workflow_runs: runs.map((run) => ({ ...run, html_url: "https://example.invalid/run" })),
	});
	writeFileSync(join(bin, "gh"), `#!/usr/bin/env bash\ncat <<'JSON'\n${payload}\nJSON\n`, { mode: 0o755 });
	return bin;
}

function check(bin: string, now: string) {
	return spawnSync(
		"bash",
		[script, "guard-pin.yml", "--repo", "TouchFlows/buzzcasting-admo", "--now", now],
		{ encoding: "utf8", env: { ...process.env, PATH: `${bin}:${process.env.PATH}` } },
	);
}

describe("scheduled run check", () => {
	// The delay seen in practice: a 06:17 slot delivered at 15:38 the same day.
	it("passes when a late run still started inside the window", () => {
		const result = check(stubGh([{ created_at: "2026-11-30T15:38:16Z", conclusion: "failure" }]), "2026-11-30T18:30:00Z");

		expect(result.status).toBe(0);
		expect(result.stdout).toContain("ran for the 06:17Z slot");
		expect(result.stdout).toContain("2026-11-30T15:38:16.000Z");
	});

	it("passes on a run at the slot itself", () => {
		const result = check(stubGh([{ created_at: "2026-11-30T06:17:00Z", conclusion: "success" }]), "2026-11-30T18:30:00Z");

		expect(result.status).toBe(0);
	});

	// The regression: a dropped slot produces no run, so nothing goes red.
	it("fails when the slot produced no run at all today", () => {
		const result = check(stubGh([{ created_at: "2026-11-29T15:38:16Z", conclusion: "failure" }]), "2026-11-30T18:30:00Z");

		expect(result.status).toBe(1);
		expect(result.stderr).toContain("has no schedule-triggered run since 2026-11-30T06:17:00.000Z");
		expect(result.stderr).toContain("newest schedule run: 2026-11-29T15:38:16.000Z");
		expect(result.stderr).toContain("gh workflow run guard-pin.yml -R TouchFlows/buzzcasting-admo");
	});

	it("fails when the workflow never ran on a schedule", () => {
		const result = check(stubGh([]), "2026-11-30T18:30:00Z");

		expect(result.status).toBe(1);
		expect(result.stderr).toContain("no schedule-triggered run at all");
	});

	// Regression: the 18:47Z watch for 2026-12-21 was delayed to 01:01Z on
	// 2026-12-22, before the 06:17Z slot opened. It must judge yesterday's slot.
	it("judges the previous day's slot when it runs before today's slot opens", () => {
		const result = check(stubGh([{ created_at: "2026-12-21T07:02:00Z", conclusion: "success" }]), "2026-12-22T01:01:00Z");

		expect(result.status).toBe(0);
		expect(result.stdout).toContain("ran for the 06:17Z slot");
		expect(result.stderr).not.toContain("Broken pipe");
	});

	it("fails after midnight when the previous day's slot produced no run", () => {
		const result = check(stubGh([{ created_at: "2026-12-20T06:20:00Z", conclusion: "success" }]), "2026-12-22T01:01:00Z");

		expect(result.status).toBe(1);
		expect(result.stderr).toContain("has no schedule-triggered run since 2026-12-21T06:17:00.000Z");
		expect(result.stderr).not.toContain("Broken pipe");
	});

	// Judging before the window closes would flag every ordinary run as missing.
	it("refuses to judge while the window is still open", () => {
		const result = check(stubGh([{ created_at: "2026-11-30T08:00:00Z", conclusion: "success" }]), "2026-11-30T12:00:00Z");

		expect(result.status).toBe(2);
		expect(result.stderr).toContain("still open until 2026-11-30T18:17:00.000Z");
	});

	it("reports an unreadable API as a judgement error, not as green", () => {
		const root = mkdtempSync(join(tmpdir(), "scheduled-run-"));
		const bin = join(root, "bin");
		mkdirSync(bin);
		writeFileSync(join(bin, "gh"), "#!/usr/bin/env bash\nexit 1\n", { mode: 0o755 });

		const result = check(bin, "2026-11-30T18:30:00Z");

		expect(result.status).toBe(2);
		expect(result.stderr).toContain("cannot read guard-pin.yml runs");
	});
});
