import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const script = join(__dirname, "..", "scripts", "check-guard-pin.sh");
const release = "a".repeat(40);
const older = "b".repeat(40);

// A caller workflow in the shape the repositories actually carry, so the sed
// expressions are exercised against real YAML rather than a convenient string.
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

function check(files: Record<string, string>, target = release) {
	const dir = mkdtempSync(join(tmpdir(), "guard-pin-"));
	for (const [name, content] of Object.entries(files)) {
		writeFileSync(join(dir, name), content);
	}
	return spawnSync("bash", [script, dir, target], { encoding: "utf8" });
}

describe("guard pin", () => {
	it("passes when every pinned workflow is the latest release", () => {
		const result = check({
			"secret-scan.yml": workflow("secret-scan.yml", release, release),
			"guard-pin.yml": workflow("guard-pin.yml", release, release),
			"scheduled-run-watch.yml": workflow("scheduled-run-watch.yml", release, release),
		});
		expect(result.status).toBe(0);
		expect(result.stdout).toContain("current");
	});

	// A commit on main that is not a release (docs, chores) must not make every
	// caller's pin stale: only a new vX.Y.Z tag moves the reference.
	it("fails only when a newer release exists, and says how to bump", () => {
		const result = check({
			"secret-scan.yml": workflow("secret-scan.yml", older, older),
		}, release);
		expect(result.status).toBe(1);
		expect(result.stderr).toContain("pinned bbbbbbb");
		expect(result.stderr).toContain("latest release is aaaaaaa");
		expect(result.stderr).toContain("gh api repos/TouchFlows/buzzcasting-storage/commits/");
	});

	// The half-bump the guard now has to catch: the scan is current, but the
	// guard or the watchdog still fetches the previous release.
	it("fails when the guard or the watchdog is left on the previous release", () => {
		const guard = check({
			"secret-scan.yml": workflow("secret-scan.yml", release, release),
			"guard-pin.yml": workflow("guard-pin.yml", older, older),
		});
		expect(guard.status).toBe(1);
		expect(guard.stderr).toContain("pinned bbbbbbb in guard-pin.yml");

		const watch = check({
			"secret-scan.yml": workflow("secret-scan.yml", release, release),
			"scheduled-run-watch.yml": workflow("scheduled-run-watch.yml", older, older),
		});
		expect(watch.status).toBe(1);
		expect(watch.stderr).toContain("pinned bbbbbbb in scheduled-run-watch.yml");
	});

	// The two references moving apart is worse than either being old: the
	// workflow would run old logic against new scripts.
	it("fails when the workflow ref and the guard ref disagree", () => {
		const result = check({
			"secret-scan.yml": workflow("secret-scan.yml", release, older),
		});
		expect(result.status).toBe(2);
		expect(result.stderr).toContain("must match");
	});

	it("fails when the scan is pinned to a branch or not pinned at all", () => {
		const branch = check({ "secret-scan.yml": workflow("secret-scan.yml", "main", "main") });
		expect(branch.status).toBe(2);
		expect(branch.stderr).toContain("does not pin");

		const missing = check({ "secret-scan.yml": workflow("secret-scan.yml", release, null) });
		expect(missing.status).toBe(2);
		expect(missing.stderr).toContain("does not pass guard-ref");
	});

	it("refuses a release argument that is not a commit", () => {
		const result = check({ "secret-scan.yml": workflow("secret-scan.yml", release, release) }, "main");
		expect(result.status).toBe(2);
		expect(result.stderr).toContain("not a 40-character commit");
	});

	it("requires the secret-scan pin but not the optional workflows", () => {
		const onlyScan = check({ "secret-scan.yml": workflow("secret-scan.yml", release, release) });
		expect(onlyScan.status).toBe(0);

		const missingScan = check({ "guard-pin.yml": workflow("guard-pin.yml", release, release) });
		expect(missingScan.status).toBe(2);
		expect(missingScan.stderr).toContain("no workflow");
	});

	// A file pinning a different workflow is not a pin of the one it is named
	// for; treating it as one would let a renamed copy pass.
	it("does not accept another workflow's pin as this file's pin", () => {
		const result = check({
			"secret-scan.yml": workflow("guard-pin.yml", release, release),
		});
		expect(result.status).toBe(2);
		expect(result.stderr).toContain("does not pin secret-scan.yml");
	});
});
