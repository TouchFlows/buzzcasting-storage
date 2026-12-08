import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

const workflow = readFileSync(path.join(__dirname, "..", ".github/workflows/main.yml"), "utf8");

// The job's own block, cut at the next two-space job key, so a cap that belongs
// to a neighbouring job cannot satisfy a check written for this one.
function jobBlock(source: string, job: string): string {
	const start = source.indexOf(`\n  ${job}:\n`);
	if (start < 0) {
		throw new Error(`no ${job} job in main.yml`);
	}
	const next = source.slice(start + 1).search(/\n {2}[a-z][\w-]*:\n/);
	return next < 0 ? source.slice(start) : source.slice(start, start + 1 + next);
}

describe("main workflow", () => {
	it("caps every matrix leg well under GitHub's six-hour default", () => {
		// Each OS in the matrix is its own job, so the job-level cap applies per
		// leg. Twelve recent runs spent 33-53s on ubuntu, 37-77s on macOS and
		// 57-89s on Windows, so a cap below a few minutes would kill real runs.
		const block = jobBlock(workflow, "main");
		expect(block).toMatch(/^ {4}runs-on: .*matrix\.os/m);
		const minutes = Number(/timeout-minutes:\s*(\d+)/.exec(block)?.[1]);

		expect(minutes).toBeGreaterThanOrEqual(5);
		expect(minutes).toBeLessThan(360);
	});
});
