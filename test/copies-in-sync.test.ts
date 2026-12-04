import type { AddressInfo } from "node:net";
import { spawn, spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { describe, expect, it } from "vitest";

import { pollDelayMs, siblingSources } from "../scripts/check-copies-in-sync.mjs";
import { SHARED_FILES } from "../scripts/check-pnpm-pin.mjs";

const script = join(__dirname, "..", "scripts", "check-copies-in-sync.mjs");
const SIBLINGS = [
	"buzzcasting-utils",
	"buzzcasting-sncf",
	"buzzcasting-axa",
	"buzzcasting-axagroup",
	"buzzcasting-app",
];
const WORKFLOWS: Record<string, string> = {
	"buzzcasting-utils": ".github/workflows/main.yml",
	"buzzcasting-sncf": ".github/workflows/age-gate.yml",
	"buzzcasting-axa": ".github/workflows/age-gate.yml",
	"buzzcasting-axagroup": ".github/workflows/age-gate.yml",
	"buzzcasting-app": ".github/workflows/test.yml",
};

// Five checkouts of this repo's copies, which is what the check sees once the
// copies are in step. CHECK_COPIES_SIBLINGS_DIR keeps it offline.
function siblingsFixture(): string {
	const root = mkdtempSync(join(tmpdir(), "siblings-"));
	for (const repo of SIBLINGS) {
		mkdirSync(join(root, repo, "scripts"), { recursive: true });
		mkdirSync(join(root, repo, ".github", "workflows"), { recursive: true });
		for (const file of SHARED_FILES) {
			copyFileSync(join(__dirname, "..", file), join(root, repo, file));
		}
		writeFileSync(
			join(root, repo, WORKFLOWS[repo]),
			"jobs:\n  age-gate:\n    steps:\n      - run: node scripts/check-pnpm-pin.mjs --copies\n",
		);
	}
	return root;
}

function checkSiblings(dir: string) {
	return spawnSync(process.execPath, [script], {
		encoding: "utf8",
		env: { ...process.env, CHECK_COPIES_SIBLINGS_DIR: dir, CHECK_COPIES_ORIGIN: "", COPIES_TOKEN: "" },
	});
}

// The retry path needs a fetch that fails, so the check is pointed at a local
// server through CHECK_COPIES_ORIGIN. Only buzzcasting-utils is public, so a run
// with no token fetches its three files and skips the four private repos.
async function originServer(
	statusFor: (url: string, attempt: number) => number,
	bodyFor?: (url: string) => string | undefined,
	delayMs = 0,
) {
	const attempts = new Map<string, number>();
	// How many requests were open at once, so a test can tell parallel reads from
	// sequential ones; delayMs holds each answer open long enough to see it.
	let inFlight = 0;
	let peak = 0;
	const server = createServer(async (request, response) => {
		// the path only: the check asks the contents API with ?ref=main, and the
		// query would break both the file lookup below and the assertions
		const url = new URL(request.url ?? "/", "http://127.0.0.1").pathname;
		inFlight += 1;
		peak = Math.max(peak, inFlight);
		try {
			if (delayMs > 0) {
				await new Promise((resolve) => setTimeout(resolve, delayMs));
			}
			const attempt = (attempts.get(url) ?? 0) + 1;
			attempts.set(url, attempt);
			const status = statusFor(url, attempt);
			if (status !== 200) {
				response.writeHead(status).end("no");
				return;
			}
			response.writeHead(200, { "content-type": "text/plain" });
			const override = bodyFor?.(url);
			if (override !== undefined) {
				response.end(override);
				return;
			}
			const name = basename(url);
			if (name.endsWith(".yml")) {
				response.end("jobs:\n  age-gate:\n    steps:\n      - run: node scripts/check-pnpm-pin.mjs --copies\n");
				return;
			}
			response.end(readFileSync(join(__dirname, "..", "scripts", name), "utf8"));
		} finally {
			inFlight -= 1;
		}
	});
	await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
	const { port } = server.address() as AddressInfo;
	return {
		origin: `http://127.0.0.1:${port}`,
		attempts,
		peak: () => peak,
		close: () => new Promise<void>((resolve) => server.close(() => resolve())),
	};
}

// spawnSync would block this process's event loop, and the server under test runs
// in it, so the fetch would never be answered; spawn keeps both sides alive.
function checkOrigin(origin: string, args: string[] = [], extraEnv: Record<string, string> = {}) {
	return new Promise<{ status: number | null; stdout: string; stderr: string }>((resolve) => {
		const child = spawn(process.execPath, [script, ...args], {
			env: {
				...process.env,
				CHECK_COPIES_ORIGIN: origin,
				CHECK_COPIES_SIBLINGS_DIR: "",
				COPIES_TOKEN: "",
				...extraEnv,
			},
		});
		let stdout = "";
		let stderr = "";
		child.stdout.on("data", (chunk) => {
			stdout += chunk;
		});
		child.stderr.on("data", (chunk) => {
			stderr += chunk;
		});
		child.on("close", (status) => resolve({ status, stdout, stderr }));
	});
}

// Only utils is public, so it is the one repo CI can check before any secret
// exists. The private four are named as not compared without the token rather
// than counted as matching.
describe("siblingSources", () => {
	it("reads the public repo with no credential and nothing else", () => {
		const plan = siblingSources(false);

		expect(plan.filter((sibling) => sibling.source === "public").map((sibling) => sibling.repo)).toEqual(["buzzcasting-utils"]);
		expect(plan.filter((sibling) => sibling.source === "skipped").map((sibling) => sibling.repo)).toEqual([
			"buzzcasting-sncf",
			"buzzcasting-axa",
			"buzzcasting-axagroup",
			"buzzcasting-app",
		]);
	});

	it("reads every private repo through the token once there is one", () => {
		expect(siblingSources(true).filter((sibling) => sibling.source === "token").map((sibling) => sibling.repo)).toEqual([
			"buzzcasting-sncf",
			"buzzcasting-axa",
			"buzzcasting-axagroup",
			"buzzcasting-app",
		]);
	});
});

// The local checkout mode reads all five, so the drift path is exercised against
// every sibling regardless of which ones need a token over the network.
describe("check-copies-in-sync", () => {
	it("passes when every sibling has this repo's copies", () => {
		const result = checkSiblings(siblingsFixture());

		expect(result.status).toBe(0);
		expect(result.stdout).toContain("5 of 5 siblings compared, all match");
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
		expect(result.stderr).toContain("1 copy is not the one this repo runs");
	});

	// Without the step a repo compares nothing and its CI stays green, so a step
	// that disappears is as bad as a copy that differs.
	it("fails when a sibling's workflow stops running the copy check", () => {
		const siblings = siblingsFixture();
		writeFileSync(
			join(siblings, "buzzcasting-sncf", WORKFLOWS["buzzcasting-sncf"]),
			"jobs:\n  age-gate:\n    steps:\n      - run: pnpm test\n",
		);

		const result = checkSiblings(siblings);

		expect(result.status).toBe(1);
		expect(result.stderr).toContain("buzzcasting-sncf: .github/workflows/age-gate.yml does not run check-pnpm-pin.mjs --copies");
	});

	// A local checkout that is absent is a real error, not the private-repo skip:
	// the check must not report a sibling it never read as matching.
	it("fails with exit 2 when a sibling cannot be read", () => {
		const siblings = siblingsFixture();
		rmSync(join(siblings, "buzzcasting-app"), { recursive: true });

		const result = checkSiblings(siblings);

		expect(result.status).toBe(2);
		expect(result.stderr).toContain("could not read");
		expect(result.stderr).toContain("buzzcasting-app");
		expect(result.stderr).toContain("was not compared, so the check fails");
	});
});

// A fetch error says nothing about the bytes, so one failed request must not fail
// the job; a permanent one still must, and only after every attempt.
describe("fetch failures", () => {
	it("retries a transient error instead of failing on the first attempt", async () => {
		const server = await originServer((_url, attempt) => (attempt === 1 ? 502 : 200));
		try {
			const result = await checkOrigin(server.origin);

			expect(result.status).toBe(0);
			expect(result.stdout).toContain("1 of 5 siblings compared, all match");
			// three copies plus the workflow, each fetched twice
			expect([...server.attempts.values()]).toEqual([2, 2, 2, 2]);
		} finally {
			await server.close();
		}
	});

	it("fails once the error persists across every attempt", async () => {
		const server = await originServer(() => 502);
		try {
			const result = await checkOrigin(server.origin);

			expect(result.status).toBe(2);
			expect(result.stderr).toContain("could not read");
			expect([...server.attempts.values()]).toEqual([3, 3, 3, 3]);
		} finally {
			await server.close();
		}
	}, 20_000);

	// A push to main can only be satisfied once the siblings take the new bytes,
	// so waiting for the wave is what keeps the job from needing a manual re-run.
	it("keeps checking until the copies land when given --wait", async () => {
		let served = 0;
		const server = await originServer(() => (served++ < 12 ? 503 : 200));
		try {
			const result = await checkOrigin(server.origin, ["--wait", "5"], { CHECK_COPIES_POLL_MS: "50" });

			expect(result.status).toBe(0);
			expect(result.stdout).toContain("waiting for the wave");
			expect(result.stdout).toContain("ok (1 of 5 siblings compared, all match");
		} finally {
			await server.close();
		}
	}, 20_000);
});

// A wave in flight leaves a copy stale on purpose, so a wait run has nothing to
// retry: the next pass reads it again anyway, and three reads plus two sleeps per
// file would put the poll interval behind the pass's own sleeps.
describe("wait cadence", () => {
	// One stale copy served for buzzcasting-utils, everything else canonical.
	function staleAgeGate() {
		const current = readFileSync(join(__dirname, "..", "scripts", "check-age-gate.mjs"), "utf8");
		return current.replace("EXIT_UNUSABLE = 2", "EXIT_UNUSABLE = 3");
	}

	it("reads a differing copy once per pass while waiting", async () => {
		const stale = staleAgeGate();
		const server = await originServer(
			() => 200,
			(url) => (url.endsWith("check-age-gate.mjs") ? stale : undefined),
		);
		try {
			const result = await checkOrigin(server.origin, ["--wait", "1"], { CHECK_COPIES_POLL_MS: "50" });

			expect(result.status).toBe(1);
			expect(result.stdout).toContain("waiting for the wave");
			// every copy and the workflow are read once per pass; a retried file
			// would stand out with three reads where the others have one
			expect(new Set(server.attempts.values()).size).toBe(1);
		} finally {
			await server.close();
		}
	}, 20_000);

	// Without a wait the answer is final, so the cache lag that can serve the
	// previous main for a minute is still worth the retries.
	it("still retries a differing copy when the run is not waiting", async () => {
		const stale = staleAgeGate();
		const server = await originServer(
			() => 200,
			(url) => (url.endsWith("check-age-gate.mjs") ? stale : undefined),
		);
		try {
			const result = await checkOrigin(server.origin);

			expect(result.status).toBe(1);
			const staleReads = [...server.attempts.entries()].filter(([url]) => url.endsWith("check-age-gate.mjs"));
			expect(staleReads.map(([, count]) => count)).toEqual([3]);
		} finally {
			await server.close();
		}
	}, 20_000);

	// The same rule has to cover the workflow read, which is a separate request:
	// retrying a 5xx there spends 500ms of the poll interval inside every pass.
	it("reads the workflow once per pass while waiting", async () => {
		const server = await originServer((url) => (url.endsWith(".yml") ? 503 : 200));
		try {
			const result = await checkOrigin(server.origin, ["--wait", "1"], { CHECK_COPIES_POLL_MS: "50" });

			expect(result.status).toBe(1);
			expect(result.stdout).toContain("waiting for the wave");
			// every read is one per pass; a retried workflow would stand out
			expect(new Set(server.attempts.values()).size).toBe(1);
		} finally {
			await server.close();
		}
	}, 20_000);
});

// A wave usually lands inside a minute, so the wait run looks every 5s at first;
// past that the contents API's own minute-long cache makes a faster poll
// pointless, and the interval backs off to 30s.
describe("poll backoff", () => {
	it("starts fast and backs off to the cache's own minute", () => {
		expect([0, 1, 2, 3, 6, 9, 20].map((pass) => pollDelayMs(pass))).toEqual([5_000, 5_000, 5_000, 10_000, 20_000, 30_000, 30_000]);
	});

	it("pins one interval when CHECK_COPIES_POLL_MS is set", () => {
		expect([0, 5, 20].map((pass) => pollDelayMs(pass, 50))).toEqual([50, 50, 50]);
	});
});

// raw.githubusercontent.com went on serving utils' copy from before a wave for
// five minutes, so a drift job that had the token reported the same single drift
// for ten passes after the wave had landed. With the token every sibling is read
// through the contents API, whose answer is cached for a minute at most.
describe("read path", () => {
	it("reads every sibling through the contents API when there is a token", async () => {
		const server = await originServer(() => 200);
		try {
			const result = await checkOrigin(server.origin, [], { COPIES_TOKEN: "token" });

			expect(result.status).toBe(0);
			const urls = [...server.attempts.keys()];
			// five siblings of three copies and a workflow, none of them from raw
			expect(urls).toHaveLength(20);
			expect(urls.every((url) => url.startsWith("/repos/TouchFlows/") && url.includes("/contents/"))).toBe(true);
			expect(urls.some((url) => url.includes("/repos/TouchFlows/buzzcasting-utils/contents/"))).toBe(true);
		} finally {
			await server.close();
		}
	});

	// Without the secret the public repo is the only one compared, and raw is what
	// keeps that read out of the 60-an-hour anonymous contents budget.
	// A pass used to read twenty files one after another, which cost about five
	// seconds and was then added to the poll interval; the reads are independent,
	// so they have to overlap.
	it("reads the siblings together rather than one after another", async () => {
		const server = await originServer(() => 200, undefined, 50);
		try {
			const result = await checkOrigin(server.origin, [], { COPIES_TOKEN: "token" });

			expect(result.status).toBe(0);
			expect(server.peak()).toBeGreaterThan(1);
		} finally {
			await server.close();
		}
	});

	it("reads the public sibling from raw when there is no token", async () => {
		const server = await originServer(() => 200);
		try {
			const result = await checkOrigin(server.origin);

			expect(result.status).toBe(0);
			const urls = [...server.attempts.keys()];
			expect(urls).toHaveLength(4);
			expect(urls.every((url) => url.startsWith("/TouchFlows/buzzcasting-utils/main/"))).toBe(true);
		} finally {
			await server.close();
		}
	});
});
