import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = join(__dirname, "..");
const source = readFileSync(join(root, ".github/workflows/secret-scan.yml"), "utf8");
const checker = join(root, "scripts/check-guard-pin.sh");

const release = "a".repeat(40);
const older = "b".repeat(40);

function workflow(name: string, workflowRef: string, guardRef: string | null): string {
	const lines = [
		"name: Caller",
		"",
		"on: [push, pull_request]",
		"",
		"jobs:",
		`  ${name.replace(/\.yml$/, "")}:`,
		`    uses: TouchFlows/buzzcasting-storage/.github/workflows/${name}@${workflowRef}`,
	];
	if (guardRef !== null) {
		lines.push("    with:", `      guard-ref: ${guardRef}`);
	}
	return `${lines.join("\n")}\n`;
}

// The run block of the scan's pin step, dedented, so the test runs the command
// the workflow runs instead of a copy of it.
function pinCheckStep(): string {
	const marker = "      - name: Check every pinned workflow is on this commit\n        run: |\n";
	const start = source.indexOf(marker);
	if (start < 0) {
		throw new Error("secret-scan.yml has no pin agreement step");
	}
	const run: string[] = [];
	for (const line of source.slice(start + marker.length).split("\n")) {
		if (line.startsWith("      - ") || (line !== "" && !line.startsWith("          "))) {
			break;
		}
		run.push(line.slice(10));
	}
	return run.join("\n");
}

function runStep(files: Record<string, string>, guardRef = release) {
	const repo = mkdtempSync(join(tmpdir(), "scan-pins-"));
	const workflows = join(repo, ".github", "workflows");
	mkdirSync(workflows, { recursive: true });
	for (const [name, text] of Object.entries(files)) {
		writeFileSync(join(workflows, name), text);
	}
	const runnerTemp = join(repo, "runner-temp");
	mkdirSync(join(runnerTemp, "guard"), { recursive: true });
	writeFileSync(join(runnerTemp, "guard", "check-guard-pin.sh"), readFileSync(checker, "utf8"));
	const step = join(repo, "step.sh");
	writeFileSync(step, `#!/usr/bin/env bash\n${pinCheckStep()}\n`);
	return spawnSync("bash", [step], {
		cwd: repo,
		encoding: "utf8",
		env: { ...process.env, RUNNER_TEMP: runnerTemp, GUARD_REF: guardRef },
	});
}

describe("secret-scan pin check", () => {
	it("fetches the checker from the pinned commit", () => {
		expect(source).toMatch(/for file in [^\n]*check-guard-pin\.sh/);
	});

	// The blind spot: the guard itself runs from guard-pin.yml's pin, so when
	// that file is the stale one the daily guard is the old logic and only
	// checks secret-scan.yml. The scan runs at the bumped pin, so its check is
	// what has to fail the half-bump.
	it("fails when guard-pin.yml is the stale file", () => {
		const result = runStep({
			"secret-scan.yml": workflow("secret-scan.yml", release, release),
			"guard-pin.yml": workflow("guard-pin.yml", older, older),
		});

		expect(result.status).toBe(1);
		expect(result.stderr).toContain("pinned bbbbbbb in guard-pin.yml");
	});

	it("passes when every pinned workflow is on the scan's commit", () => {
		const result = runStep({
			"secret-scan.yml": workflow("secret-scan.yml", release, release),
			"guard-pin.yml": workflow("guard-pin.yml", release, release),
			"scheduled-run-watch.yml": workflow("scheduled-run-watch.yml", release, release),
		});

		expect(result.status).toBe(0);
		expect(result.stdout).toContain("current");
	});

	// Storage's own main workflow calls the scan locally, so it pins nothing and
	// passes no guard-ref; the step must not treat that as a half-bump.
	it("skips when the caller pins nothing", () => {
		const result = runStep({ "secret-scan.yml": workflow("secret-scan.yml", "main", "main") }, "main");

		expect(result.status).toBe(0);
		expect(result.stdout).toContain("skipping");
	});
});
