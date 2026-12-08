import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { bumpRepo, CALLER_REPOS, commitMessage, PINNED_WORKFLOWS, pinTarget } from "../scripts/bump-guard-pins.mjs";

const script = join(__dirname, "..", "scripts", "bump-guard-pins.mjs");
const target = "1".repeat(40);
const older = "a".repeat(40);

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

const pathOf = (name: string) => `.github/workflows/${name}`;

interface WrittenFile { path: string; content: string }
interface Call { method: string; path: string; body?: { tree?: WrittenFile[]; message?: string; sha?: string } }

// The GitHub calls this script makes, answered from a fixture: the contents
// reads, then the Git Data API calls that build one commit.
function fakeClient(files: Record<string, string | null>) {
	const calls: Call[] = [];
	const json = (value: unknown) =>
		new Response(JSON.stringify(value), { status: 200, headers: { "content-type": "application/json" } });
	const client = {
		origin: "https://api.test",
		token: "token",
		branch: "main",
		dryRun: false,
		fetch: async (url: string, init: RequestInit = {}) => {
			const pathname = new URL(url).pathname;
			const method = init.method ?? "GET";
			const body = typeof init.body === "string" ? JSON.parse(init.body) : undefined;
			calls.push({ method, path: pathname, body });
			if (pathname.includes("/contents/")) {
				const name = pathname.split("/contents/")[1]!.split("?")[0]!;
				const text = files[name];
				return text === undefined || text === null
					? new Response("missing", { status: 404 })
					: new Response(text, { status: 200 });
			}
			if (pathname.endsWith("/git/ref/heads/main")) {
				return json({ object: { sha: "c".repeat(40) } });
			}
			if (pathname.includes("/git/commits/")) {
				return json({ tree: { sha: "d".repeat(40) } });
			}
			if (pathname.endsWith("/git/trees")) {
				return json({ sha: "e".repeat(40) });
			}
			if (pathname.endsWith("/git/commits")) {
				return json({ sha: "f".repeat(40) });
			}
			if (pathname.endsWith("/git/refs/heads/main")) {
				return json({ object: { sha: "f".repeat(40) } });
			}
			return new Response(`unexpected ${method} ${pathname}`, { status: 500 });
		},
	};
	return { client, calls };
}

function allFiles(ref: string): Record<string, string> {
	return {
		[pathOf("secret-scan.yml")]: workflow("secret-scan.yml", ref, ref),
		[pathOf("guard-pin.yml")]: workflow("guard-pin.yml", ref, ref),
		[pathOf("scheduled-run-watch.yml")]: workflow("scheduled-run-watch.yml", ref, ref),
	};
}

describe("pinTarget", () => {
	it("rewrites the uses ref and the guard ref together", () => {
		const result = pinTarget(workflow("secret-scan.yml", older, older), "secret-scan.yml", target);
		expect(result.error).toBeUndefined();
		expect(result.text).not.toContain(older);
		expect(result.text!.match(new RegExp(target, "g"))).toHaveLength(2);
		expect(result.changed).toBe(true);
	});

	it("is idempotent once the target is in place", () => {
		const once = pinTarget(workflow("guard-pin.yml", older, older), "guard-pin.yml", target);
		const twice = pinTarget(once.text!, "guard-pin.yml", target);
		expect(twice.changed).toBe(false);
	});

	it("reports a missing pin or guard ref instead of guessing", () => {
		const branch = pinTarget(workflow("secret-scan.yml", "main", "main"), "secret-scan.yml", target);
		expect(branch.error).toContain("no secret-scan.yml@");
		const noGuard = pinTarget(workflow("secret-scan.yml", older, null), "secret-scan.yml", target);
		expect(noGuard.error).toContain("guard-ref");
	});
});

describe("caller list", () => {
	it("names every repository once", () => {
		expect(CALLER_REPOS).toHaveLength(12);
		expect(new Set(CALLER_REPOS).size).toBe(CALLER_REPOS.length);
		expect(CALLER_REPOS).toContain("buzzcasting-admo");
		expect(CALLER_REPOS).toContain("buzzcasting-backoffice");
		expect(CALLER_REPOS).toContain("ksa-moh");
	});
});

describe("bumpRepo", () => {
	it("commits every pinned workflow in one commit", async () => {
		const { client, calls } = fakeClient(allFiles(older));
		const result = await bumpRepo("buzzcasting-admo", target, client);

		expect(result.status).toBe("bumped");
		const tree = calls.find((call) => call.path.endsWith("/git/trees"))!;
		expect(tree.body!.tree!.map((file) => file.path)).toEqual(PINNED_WORKFLOWS.map(pathOf));
		for (const file of tree.body!.tree!) {
			expect(file.content).not.toContain(older);
			expect(file.content.match(new RegExp(target, "g"))).toHaveLength(2);
		}

		const commit = calls.find((call) => call.method === "POST" && call.path.endsWith("/git/commits"))!;
		expect(commit.body!.message).toBe(commitMessage(target));

		const patch = calls.find((call) => call.method === "PATCH")!;
		expect(patch.body!.sha).toBe("f".repeat(40));
	});

	it("leaves a repository that is already at the target alone", async () => {
		const { client, calls } = fakeClient(allFiles(target));
		const result = await bumpRepo("buzzcasting-admo", target, client);
		expect(result.status).toBe("current");
		expect(calls.filter((call) => call.method !== "GET")).toHaveLength(0);
	});

	it("bumps the workflows a repository has and skips the ones it lacks", async () => {
		const files: Record<string, string | null> = allFiles(older);
		files[pathOf("scheduled-run-watch.yml")] = null;
		const { client, calls } = fakeClient(files);
		const result = await bumpRepo("buzzcasting-admo", target, client);

		expect(result.status).toBe("bumped");
		expect(result.files).toEqual([pathOf("secret-scan.yml"), pathOf("guard-pin.yml")]);
		expect(result.skipped).toEqual(["scheduled-run-watch.yml"]);
		expect(calls.find((call) => call.path.endsWith("/git/trees"))!.body!.tree).toHaveLength(2);
	});

	it("fails instead of writing when a workflow is malformed", async () => {
		const files: Record<string, string | null> = allFiles(older);
		files[pathOf("guard-pin.yml")] = workflow("guard-pin.yml", "main", "main");
		const { client, calls } = fakeClient(files);
		const result = await bumpRepo("buzzcasting-admo", target, client);

		expect(result.error).toContain("no guard-pin.yml@<commit> pin");
		expect(calls.filter((call) => call.method !== "GET")).toHaveLength(0);
	});

	it("only reports the files it would change in a dry run", async () => {
		const { client, calls } = fakeClient(allFiles(older));
		client.dryRun = true;
		const result = await bumpRepo("buzzcasting-admo", target, client);
		expect(result.status).toBe("would bump");
		expect(result.files).toHaveLength(3);
		expect(calls.filter((call) => call.method !== "GET")).toHaveLength(0);
	});
});

describe("command line", () => {
	it("refuses to run without a token", () => {
		const result = spawnSync(process.execPath, [script, "--target", target], {
			encoding: "utf8",
			env: { ...process.env, PIN_TOKEN: "" },
		});
		expect(result.status).toBe(2);
		expect(result.stderr).toContain("PIN_TOKEN");
	});

	it("refuses a target that is not a commit", () => {
		const result = spawnSync(process.execPath, [script, "--target", "main"], {
			encoding: "utf8",
			env: { ...process.env, PIN_TOKEN: "token" },
		});
		expect(result.status).toBe(2);
		expect(result.stderr).toContain("--target");
	});
});
