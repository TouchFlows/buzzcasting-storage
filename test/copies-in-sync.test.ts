import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const script = join(__dirname, "..", "scripts", "check-copies-in-sync.mjs");
const FILES = [
	"scripts/check-pnpm-pin.mjs",
	"scripts/check-age-gate.mjs",
	"scripts/check-age-gate.unit.mjs",
];
const SIBLINGS = [
	"buzzcasting-utils",
	"buzzcasting-sncf",
	"buzzcasting-axa",
	"buzzcasting-axagroup",
	"buzzcasting-app",
];

// Five checkouts of this repo's copies, which is what the check sees once the
// copies are in step. CHECK_COPIES_SIBLINGS_DIR keeps it offline.
function siblingsFixture(): string {
	const root = mkdtempSync(join(tmpdir(), "siblings-"));
	for (const repo of SIBLINGS) {
		mkdirSync(join(root, repo, "scripts"), { recursive: true });
		for (const file of FILES) {
			copyFileSync(join(__dirname, "..", file), join(root, repo, file));
		}
	}
	return root;
}

function checkSiblings(dir: string) {
	return spawnSync(process.execPath, [script], {
		encoding: "utf8",
		env: { ...process.env, CHECK_COPIES_SIBLINGS_DIR: dir },
	});
}

describe("check-copies-in-sync", () => {
	it("passes when every sibling has this repo's copies", () => {
		const result = checkSiblings(siblingsFixture());

		expect(result.status).toBe(0);
		expect(result.stdout).toContain("5 siblings match");
	});

	// The case the storage-side check exists for: the canonical file moved here
	// and a sibling was left behind.
	it("fails with exit 1 and names the sibling and file that are stale", () => {
		const siblings = siblingsFixture();
		const stale = join(siblings, "buzzcasting-axa", "scripts/check-age-gate.mjs");
		writeFileSync(stale, readFileSync(stale, "utf8").replace("EXIT_UNUSABLE = 2", "EXIT_UNUSABLE = 3"));

		const result = checkSiblings(siblings);

		expect(result.status).toBe(1);
		expect(result.stderr).toContain("TouchFlows/buzzcasting-axa");
		expect(result.stderr).toContain("scripts/check-age-gate.mjs");
		expect(result.stderr).toContain("1 copy is");
	});

	// app is private, so a job without COPIES_TOKEN sees exactly this, and an
	// unread sibling must not pass as a matching one.
	it("fails with exit 2 when a sibling cannot be read", () => {
		const siblings = siblingsFixture();
		rmSync(join(siblings, "buzzcasting-app"), { recursive: true });

		const result = checkSiblings(siblings);

		expect(result.status).toBe(2);
		expect(result.stderr).toContain("could not read");
		expect(result.stderr).toContain("buzzcasting-app");
		expect(result.stderr).toContain("COPIES_TOKEN");
	});
});
