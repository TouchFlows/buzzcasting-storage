import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { copyStep, packageManagerVersion, pinnedVersions, scriptDigest } from "../scripts/check-pnpm-pin.mjs";

const script = join(__dirname, "..", "scripts", "check-pnpm-pin.mjs");

const SHARED_FILES = [
	"scripts/check-pnpm-pin.mjs",
	"scripts/check-age-gate.mjs",
	"scripts/check-age-gate.unit.mjs",
];

// The step shape the workflows actually carry, so the indentation scan is
// exercised against real YAML rather than a convenient string.
interface WorkflowShape {
	copies?: "before" | "after" | "none";
	token?: string | null;
}

// Written as a concatenation so the file reads as the expression workflows carry
// without the lint rule that guards template strings in plain quotes.
const COPY_TOKEN = "$" + "{{ github.token }}";

// The copy check's own step: present by default, github.token by default,
// before the setup step -- the shape every repo's workflow is held to.
function copyBlock(token: string | null): string[] {
	return [
		"      - run: node scripts/check-pnpm-pin.mjs --copies",
		...(token === null ? [] : ["        env:", `          GITHUB_TOKEN: ${token}`]),
		"",
	];
}

function workflow(pin: string | null, shape: WorkflowShape = {}): string {
	const { copies = "before", token = COPY_TOKEN } = shape;
	const lines = ["jobs:", "  main:", "    steps:", "      - uses: actions/checkout@v4", ""];
	if (copies === "before") {
		lines.push(...copyBlock(token));
	}
	lines.push("      - name: 'Setup pnpm'", "        uses: pnpm/action-setup@v4");
	if (pin !== null) {
		lines.push("        with:", `          ${pin}`);
	}
	lines.push("", "      - uses: actions/setup-node@v4", "        with:", "          node-version: '22'");
	if (copies === "after") {
		lines.push("", ...copyBlock(token));
	}
	return `${lines.join("\n")}\n`;
}

function fixture(packageManager: string | null, workflows: Record<string, string>): string {
	const dir = mkdtempSync(join(tmpdir(), "pnpm-pin-"));
	writeFileSync(
		join(dir, "package.json"),
		JSON.stringify(packageManager === null ? { name: "fixture" } : { name: "fixture", packageManager }),
	);
	if (Object.keys(workflows).length > 0) {
		const dirPath = join(dir, ".github", "workflows");
		mkdirSync(dirPath, { recursive: true });
		for (const [name, content] of Object.entries(workflows)) {
			writeFileSync(join(dirPath, name), content);
		}
	}
	return dir;
}

function check(dir: string) {
	return spawnSync(process.execPath, [script, dir], { encoding: "utf8" });
}

describe("packageManagerVersion", () => {
	it("reads the version out of the pnpm pin", () => {
		expect(packageManagerVersion(JSON.stringify({ packageManager: "pnpm@12.15.0" }))).toBe("12.15.0");
	});

	it("reports nothing when the field is absent or belongs to another package manager", () => {
		expect(packageManagerVersion(JSON.stringify({ name: "x" }))).toBeNull();
		expect(packageManagerVersion(JSON.stringify({ packageManager: "npm@10.0.0" }))).toBeNull();
	});
});

describe("pinnedVersions", () => {
	it("finds the version passed to the action, quoted or prefixed", () => {
		/* the copies step now sits above the setup step, which moves the pin to 13 */
		expect(pinnedVersions(workflow("version: 12.15.0"))).toEqual([{ line: 13, raw: "12.15.0", version: "12.15.0" }]);
		expect(pinnedVersions(workflow("version: '11.5.2'"))[0].version).toBe("11.5.2");
		expect(pinnedVersions(workflow("version: \"pnpm@12.15.0\""))[0].version).toBe("12.15.0");
	});

	it("ignores a version key on a neighbouring step", () => {
		const text = workflow(null);
		expect(pinnedVersions(text)).toEqual([]);
		/* actions/setup-node's own `with:` block must not be read as the action's */
		expect(pinnedVersions(workflow(null).replace("node-version: '22'", "version: 9.9.9"))).toEqual([]);
	});
});

describe("copyStep", () => {
	it("finds the step and the token it passes", () => {
		expect(copyStep(workflow(null))).toEqual({ line: 6, token: COPY_TOKEN });
	});

	it("reads back any token the step hands over", () => {
		const other = "$" + "{{ secrets.GITHUB_TOKEN }}";

		expect(copyStep(workflow(null, { token: other }))).toEqual({ line: 6, token: other });
	});

	it("reports a step with no token, and no step at all", () => {
		expect(copyStep(workflow(null, { token: null }))).toEqual({ line: 6, token: null });
		expect(copyStep(workflow(null, { copies: "none" }))).toBeNull();
	});
});

// The check only guards a copy if its own step runs, and a step that reads the
// API without a token goes red on a fork pull request -- so the workflow text is
// held to both, not just the copy bytes.
describe("the --copies step in the workflow", () => {
	it("fails when no workflow runs it", () => {
		const dir = fixture("pnpm@12.15.0", { "test.yml": workflow(null, { copies: "none" }) });

		const result = check(dir);

		expect(result.status).toBe(1);
		expect(result.stderr).toContain("no workflow runs");
	});

	it("fails when it sits after pnpm/action-setup", () => {
		const dir = fixture("pnpm@12.15.0", { "test.yml": workflow(null, { copies: "after" }) });

		const result = check(dir);

		expect(result.status).toBe(1);
		expect(result.stderr).toContain("sits after pnpm/action-setup");
	});

	it("fails when it passes no token", () => {
		const dir = fixture("pnpm@12.15.0", { "test.yml": workflow(null, { token: null }) });

		const result = check(dir);

		expect(result.status).toBe(1);
		expect(result.stderr).toContain("passes no GITHUB_TOKEN");
	});

	it("fails when the token is one a fork pull request does not get", () => {
		const dir = fixture("pnpm@12.15.0", {
			"test.yml": workflow(null, { token: "$" + "{{ secrets.GITHUB_TOKEN }}" }),
		});

		const result = check(dir);

		expect(result.status).toBe(1);
		expect(result.stderr).toContain("which a fork pull request does not get");
	});

	it("passes when it runs before the setup with a token", () => {
		const dir = fixture("pnpm@12.15.0", { "test.yml": workflow(null) });

		expect(check(dir).status).toBe(0);
	});
});

// Keeps the copies in step: each repo's CI compares its script with the
// canonical one from buzzcasting-storage@main, so a checkout that rewrote line
// endings must not read as drift, and any real change must read as drift.
describe("scriptDigest", () => {
	it("ignores line endings and a trailing newline", () => {
		const lf = "a\nb\n";
		expect(scriptDigest("a\r\nb\r\n")).toBe(scriptDigest(lf));
		expect(scriptDigest("a\nb")).toBe(scriptDigest(lf));
	});

	it("changes with the content", () => {
		expect(scriptDigest("const a = 1;\n")).not.toBe(scriptDigest("const a = 2;\n"));
	});
});

// Comparing is the point of --copies, so a copy that differs must fail. A
// fixture repo and a local canonical directory keep the drift path offline.
function copiesFixture(): { repo: string; canonical: string } {
	const root = mkdtempSync(join(tmpdir(), "copies-"));
	const repo = join(root, "repo");
	const canonical = join(root, "canonical");
	for (const dir of [repo, canonical]) {
		mkdirSync(join(dir, "scripts"), { recursive: true });
		for (const file of SHARED_FILES) {
			copyFileSync(join(__dirname, "..", file), join(dir, file));
		}
	}
	return { repo, canonical };
}

function checkCopies(repo: string, canonical: string) {
	return spawnSync(process.execPath, [script, "--copies", repo], {
		encoding: "utf8",
		env: { ...process.env, CHECK_PNPM_PIN_CANONICAL_DIR: canonical },
	});
}

describe("--copies", () => {
	it("passes when every copy matches the canonical files", () => {
		const { repo, canonical } = copiesFixture();

		const result = checkCopies(repo, canonical);

		expect(result.status).toBe(0);
		expect(result.stdout).toContain("3 copies match");
	});

	it("fails with exit 1 and names the file a copy has drifted from", () => {
		const { repo, canonical } = copiesFixture();
		const drifted = join(canonical, "scripts/check-age-gate.mjs");
		writeFileSync(drifted, readFileSync(drifted, "utf8").replace("EXIT_UNUSABLE = 2", "EXIT_UNUSABLE = 3"));

		const result = checkCopies(repo, canonical);

		expect(result.status).toBe(1);
		expect(result.stderr).toContain("drifted");
		expect(result.stderr).toContain("scripts/check-age-gate.mjs");
	});

	it("fails with exit 2 when a copy is missing", () => {
		const { repo, canonical } = copiesFixture();
		unlinkSync(join(repo, "scripts/check-age-gate.unit.mjs"));

		const result = checkCopies(repo, canonical);

		expect(result.status).toBe(2);
		expect(result.stderr).toContain("has no scripts/check-age-gate.unit.mjs");
	});
});

// Copying three files into six repos by hand is how the copies drifted, so the
// repair is one command: it writes the canonical files and exits 1 to say so.
describe("--sync", () => {
	function sync(repo: string, canonical: string) {
		return spawnSync(process.execPath, [script, "--sync", repo], {
			encoding: "utf8",
			env: { ...process.env, CHECK_PNPM_PIN_CANONICAL_DIR: canonical },
		});
	}

	it("writes the canonical file over a drifted copy and exits 1", () => {
		const { repo, canonical } = copiesFixture();
		writeFileSync(join(repo, "scripts/check-age-gate.mjs"), "stale\n");

		const result = sync(repo, canonical);

		expect(result.status).toBe(1);
		expect(result.stdout).toContain("updated scripts/check-age-gate.mjs");
		expect(readFileSync(join(repo, "scripts/check-age-gate.mjs"), "utf8")).toBe(
			readFileSync(join(canonical, "scripts/check-age-gate.mjs"), "utf8"),
		);
	});

	it("changes nothing and exits 0 when the copies already match", () => {
		const { repo, canonical } = copiesFixture();

		const result = sync(repo, canonical);

		expect(result.status).toBe(0);
		expect(result.stdout).toContain("already has the canonical files");
	});

	// --sync reads the published files, so running it where they are edited would
	// overwrite the very change being made.
	it("refuses to run in the repo that holds the canonical files", () => {
		const { canonical } = copiesFixture();
		const storage = join(mkdtempSync(join(tmpdir(), "canonical-")), "buzzcasting-storage");

		const result = sync(storage, canonical);

		expect(result.status).toBe(2);
		expect(result.stderr).toContain("holds the canonical files");
	});

	it("exits 2 without writing when the canonical file cannot be read", () => {
		const { repo } = copiesFixture();

		const result = sync(repo, join(tmpdir(), "no-such-canonical-directory"));

		expect(result.status).toBe(2);
		expect(result.stderr).toContain("was not written");
	});
});

describe("check-pnpm-pin", () => {
	it("passes when no workflow passes a version, which is the only accepted shape", () => {
		const result = check(fixture("pnpm@12.15.0", { "test.yml": workflow(null) }));
		expect(result.status).toBe(0);
		expect(result.stdout).toContain("1 workflow passes no version");
	});

	// A matching pin is still one bump away from the "Multiple versions" failure,
	// so it is rejected rather than tolerated.
	it("fails even when the pin currently matches packageManager", () => {
		const result = check(fixture("pnpm@12.15.0", { "test.yml": workflow("version: 12.15.0") }));
		expect(result.status).toBe(1);
		expect(result.stderr).toContain(".github/workflows/test.yml:13");
	});

	// The exact break of 2026-12-03: packageManager moved to 12.15.0 while every
	// workflow still pinned 11.5.2, and the setup step failed before any test ran.
	it("fails on a stale pin and names the file, line and version", () => {
		const result = check(fixture("pnpm@12.15.0", { "test.yml": workflow("version: 11.5.2") }));
		expect(result.status).toBe(1);
		expect(result.stderr).toContain(".github/workflows/test.yml:13");
		expect(result.stderr).toContain("version: 11.5.2");
		expect(result.stderr).toContain("Delete the `version:` key");
	});

	it("checks every workflow file, not just the first", () => {
		const result = check(
			fixture("pnpm@12.15.0", {
				"build.yml": workflow(null),
				"release.yml": workflow("version: 11.5.2"),
			}),
		);
		expect(result.status).toBe(1);
		expect(result.stderr).toContain("release.yml");
		expect(result.stderr).not.toContain("build.yml");
	});

	// A copy that was never compared must not count as matching: the API can be
	// rate-limited or unreachable, and a green step in that case would say two
	// files agree when nobody looked.
	it("--copies fails when the canonical files cannot be read", () => {
		const { repo } = copiesFixture();
		const result = checkCopies(repo, join(tmpdir(), "copies-no-such-directory"));

		expect(result.status).toBe(2);
		expect(result.stderr).toContain("could not fetch");
		expect(result.stderr).toContain("was not compared");
	});

	it("exits 2 when there is nothing to compare against", () => {
		const noField = check(fixture(null, { "test.yml": workflow(null) }));
		expect(noField.status).toBe(2);
		expect(noField.stderr).toContain("sets no pnpm packageManager version");
	});
});
