import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { packageManagerVersion, pinnedVersions, scriptDigest, sourceDigest } from "../scripts/check-pnpm-pin.mjs";

const script = join(__dirname, "..", "scripts", "check-pnpm-pin.mjs");

// The step shape the workflows actually carry, so the indentation scan is
// exercised against real YAML rather than a convenient string.
function workflow(pin: string | null): string {
	const lines = [
		"jobs:",
		"  main:",
		"    steps:",
		"      - uses: actions/checkout@v4",
		"",
		"      - name: 'Setup pnpm'",
		"        uses: pnpm/action-setup@v4",
	];
	if (pin !== null) {
		lines.push("        with:", `          ${pin}`);
	}
	lines.push("", "      - uses: actions/setup-node@v4", "        with:", "          node-version: '22'");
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
		expect(pinnedVersions(workflow("version: 12.15.0"))).toEqual([{ line: 9, raw: "12.15.0", version: "12.15.0" }]);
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

// The age gate and its unit test are copied into every repo, and each repo's
// eslint formats them differently, so those two compare on tokens. A changed
// value, call or operator must still read as drift.
describe("sourceDigest", () => {
	it("ignores comments, whitespace, quote style, semicolons and trailing commas", () => {
		const strict = "const a = { b: \"x\", c: 1 };\nfunction f(x) {\n\treturn x + \"y\";\n}\n";
		const loose = "const a = {b: 'x', c: 1,}\nfunction f (x) {\n  return x + 'y'\n}\n";
		expect(sourceDigest(loose)).toBe(sourceDigest(strict));
	});

	it("ignores a header comment that differs between copies", () => {
		expect(sourceDigest("// one repo's header\nconst a = 1;\n")).toBe(
			sourceDigest("/* another repo's header */\nconst a = 1;\n"),
		);
	});

	it("ignores arrow-parameter parens and quote style inside a template", () => {
		/* the interpolation marker is built, so this fixture is not itself a template */
		const marker = "$" + "{";
		const parens = `items.map((item) => \`${marker}item.name}@${marker}item.v.join(" || ")}\`)\n`;
		const bare = `items.map(item => \`${marker}item.name}@${marker}item.v.join(' || ')}\`)\n`;
		expect(sourceDigest(bare)).toBe(sourceDigest(parens));
	});

	it("changes when a value or a call changes", () => {
		expect(sourceDigest("const a = 1;\n")).not.toBe(sourceDigest("const a = 2;\n"));
		expect(sourceDigest("expect(releaseAgePolicy(y).ok)\n")).not.toBe(
			sourceDigest("expect(releaseAgePolicy(y).minutes)\n"),
		);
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
		expect(result.stderr).toContain(".github/workflows/test.yml:9");
	});

	// The exact break of 2026-12-03: packageManager moved to 12.15.0 while every
	// workflow still pinned 11.5.2, and the setup step failed before any test ran.
	it("fails on a stale pin and names the file, line and version", () => {
		const result = check(fixture("pnpm@12.15.0", { "test.yml": workflow("version: 11.5.2") }));
		expect(result.status).toBe(1);
		expect(result.stderr).toContain(".github/workflows/test.yml:9");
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
	it("--copies fails when the canonical script cannot be fetched", () => {
		const dir = fixture("pnpm@12.15.0", { "test.yml": workflow(null) });
		const result = spawnSync(process.execPath, [script, "--copies", dir], {
			encoding: "utf8",
			env: { ...process.env, CHECK_PNPM_PIN_API: "http://127.0.0.1:9/check-pnpm-pin.mjs" },
		});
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
