import { execFileSync, spawn, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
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
	it("skips with a warning when there is no token", () => {
		const result = spawnSync(process.execPath, [script, "--target", target], {
			encoding: "utf8",
			env: { ...process.env, PIN_TOKEN: "" },
		});
		expect(result.status).toBe(0);
		expect(result.stderr).toContain("skipping");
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

// A local run writes to GitHub, so it must refuse the same targets the dispatch
// refuses. A temp repository with itself as origin keeps the check offline.
describe("newest-release check", () => {
	it("refuses a target that is not the newest release", () => {
		const work = mkdtempSync(join(tmpdir(), "bump-release-"));
		const git = (...args: string[]) =>
			execFileSync(
				"git",
				["-c", "user.name=Test", "-c", "user.email=test@example.com", "-c", "commit.gpgsign=false", ...args],
				{ cwd: work, encoding: "utf8" },
			);
		git("init", "-q", "-b", "main");
		git("commit", "-q", "--allow-empty", "-m", "release");
		git("tag", "-a", "v1.0.0", "-m", "v1.0.0");
		git("remote", "add", "origin", ".");
		git("commit", "-q", "--allow-empty", "-m", "after the release");
		const other = git("rev-parse", "HEAD").trim();

		const result = spawnSync(process.execPath, [script, "--target", other], {
			cwd: work,
			encoding: "utf8",
			env: { ...process.env, PIN_TOKEN: "token", PIN_ORIGIN: "" },
		});

		expect(result.status).toBe(2);
		expect(result.stderr).toContain("is not the newest release");
	});

	it("refuses a tag that does not match its package.json version", () => {
		const work = mkdtempSync(join(tmpdir(), "bump-release-"));
		const git = (...args: string[]) =>
			execFileSync(
				"git",
				["-c", "user.name=Test", "-c", "user.email=test@example.com", "-c", "commit.gpgsign=false", ...args],
				{ cwd: work, encoding: "utf8" },
			);
		writeFileSync(join(work, "package.json"), `${JSON.stringify({ version: "0.9.0" })}\n`);
		git("init", "-q", "-b", "main");
		git("add", "package.json");
		git("commit", "-q", "-m", "chore: package");
		const head = git("rev-parse", "HEAD").trim();
		git("tag", "-a", "v1.0.0", "-m", "v1.0.0");
		git("remote", "add", "origin", ".");

		const result = spawnSync(process.execPath, [script, "--target", head], {
			cwd: work,
			encoding: "utf8",
			env: { ...process.env, PIN_TOKEN: "token", PIN_ORIGIN: "" },
		});

		expect(result.status).toBe(2);
		expect(result.stderr).toContain("version-mismatch: ");
		expect(result.stderr).toContain("has package.json version '0.9.0', not 1.0.0");
	});
});

// Exercises the real GitHub request paths and bodies end to end: a local HTTP
// server answers every call the script makes, so a change to a URL, method or
// payload shape breaks here instead of in production. The target below is not a
// release, so these runs also prove that PIN_ORIGIN bypasses the release check.
describe("fan-out against a fake GitHub server", () => {
	const workflowText = (name: string, ref: string) =>
		`name: Caller\n\njobs:\n  x:\n    uses: TouchFlows/buzzcasting-storage/.github/workflows/${name}@${ref}\n    with:\n      guard-ref: ${older}\n`;

	function startServer() {
		const files = new Map<string, Map<string, string>>();
		for (const repo of CALLER_REPOS) {
			const store = new Map<string, string>();
			for (const name of PINNED_WORKFLOWS) {
				// one caller is missing scheduled-run-watch.yml to exercise the skip path
				if (repo === "buzzcasting-backoffice" && name === "scheduled-run-watch.yml") {
					continue;
				}
				store.set(`.github/workflows/${name}`, workflowText(name, older));
			}
			files.set(repo, store);
		}
		const requests: { method: string; path: string; body?: any }[] = [];
		const server = createServer(async (req, res) => {
			const url = new URL(req.url ?? "/", "http://127.0.0.1");
			const path = url.pathname;
			const chunks: string[] = [];
			req.on("data", (c) => chunks.push(String(c)));
			await new Promise<void>((resolve) => req.on("end", () => resolve()));
			const raw = chunks.join("");
			const body = raw ? JSON.parse(raw) : undefined;
			requests.push({ method: req.method ?? "GET", path, body });

			const send = (status: number, value: unknown) => {
				res.writeHead(status, { "content-type": "application/json" });
				res.end(typeof value === "string" ? value : JSON.stringify(value));
			};

			const contents = path.match(/^\/repos\/TouchFlows\/([^/]+)\/contents\/(.+)$/);
			if (contents && req.method === "GET") {
				const repo = contents[1]!;
				const filePath = decodeURIComponent(contents[2]!);
				const text = files.get(repo)?.get(filePath);
				if (text === undefined) {
					send(404, { message: "not found" });
					return;
				}
				send(200, text);
				return;
			}
			const ref = path.match(/^\/repos\/TouchFlows\/([^/]+)\/git\/ref\/heads\/main$/);
			if (ref && req.method === "GET") {
				send(200, { object: { sha: "c".repeat(40) } });
				return;
			}
			const commit = path.match(/^\/repos\/TouchFlows\/([^/]+)\/git\/commits\/([0-9a-f]{40})$/);
			if (commit && req.method === "GET") {
				send(200, { tree: { sha: "d".repeat(40) } });
				return;
			}
			const trees = path.match(/^\/repos\/TouchFlows\/([^/]+)\/git\/trees$/);
			if (trees && req.method === "POST") {
				send(200, { sha: "e".repeat(40) });
				return;
			}
			const commits = path.match(/^\/repos\/TouchFlows\/([^/]+)\/git\/commits$/);
			if (commits && req.method === "POST") {
				send(200, { sha: "f".repeat(40) });
				return;
			}
			const patch = path.match(/^\/repos\/TouchFlows\/([^/]+)\/git\/refs\/heads\/main$/);
			if (patch && req.method === "PATCH") {
				send(200, { object: { sha: "f".repeat(40) } });
				return;
			}
			send(404, { message: `not found: ${path}` });
		});
		return new Promise<{ server: ReturnType<typeof createServer>; origin: string; requests: typeof requests }>((resolve) => {
			server.listen(0, "127.0.0.1", () => {
				const addr = server.address();
				const port = typeof addr === "object" && addr ? addr.port : 0;
				resolve({ server, origin: `http://127.0.0.1:${port}`, requests });
			});
		});
	}

	function runCli(origin: string, args: string[] = [], env: Record<string, string> = {}) {
		return new Promise<{ status: number | null; stdout: string; stderr: string }>((resolve) => {
			const child = spawn(process.execPath, [script, "--target", target, ...args], {
				env: { ...process.env, PIN_ORIGIN: origin, PIN_TOKEN: "token", ...env },
			});
			let stdout = "";
			let stderr = "";
			child.stdout.on("data", (c) => (stdout += c));
			child.stderr.on("data", (c) => (stderr += c));
			child.on("close", (code) => resolve({ status: code, stdout, stderr }));
		});
	}

	it("bumps every caller and posts the right commit", async () => {
		const { server, origin, requests } = await startServer();
		try {
			const result = await runCli(origin);
			expect(result.status).toBe(0);
			expect(result.stdout).toContain("bumped");
			expect(result.stdout).toContain("repositories at");

			const byMethod = (method: string) => requests.filter((r) => r.method === method);
			expect(byMethod("GET").filter((r) => r.path.includes("/contents/")).length).toBe(CALLER_REPOS.length * PINNED_WORKFLOWS.length);
			expect(byMethod("GET").filter((r) => r.path.endsWith("/git/ref/heads/main")).length).toBe(CALLER_REPOS.length);
			expect(byMethod("GET").filter((r) => r.path.includes("/git/commits/")).length).toBe(CALLER_REPOS.length);
			expect(byMethod("POST").filter((r) => r.path.endsWith("/git/trees")).length).toBe(CALLER_REPOS.length);
			expect(byMethod("POST").filter((r) => r.path.endsWith("/git/commits")).length).toBe(CALLER_REPOS.length);
			expect(byMethod("PATCH").length).toBe(CALLER_REPOS.length);

			const treeBody = byMethod("POST").find((r) => r.path.endsWith("/git/trees"))!.body;
			expect(treeBody.tree).toHaveLength(3);
			expect(treeBody.tree.map((f: { path: string }) => f.path).sort()).toEqual(
				PINNED_WORKFLOWS.map((n) => `.github/workflows/${n}`).sort(),
			);
			for (const file of treeBody.tree) {
				expect(file.content).toContain(target);
			}

			const commitBody = byMethod("POST").find((r) => r.path.endsWith("/git/commits"))!.body;
			expect(commitBody.message).toBe(commitMessage(target));
			expect(commitBody.parents).toEqual(["c".repeat(40)]);

			const patchBody = byMethod("PATCH")[0]!.body;
			expect(patchBody.sha).toBe("f".repeat(40));
			expect(patchBody.force).toBe(false);
		} finally {
			server.close();
		}
	});

	it("does not write anything in dry-run mode", async () => {
		const { server, origin, requests } = await startServer();
		try {
			const result = await runCli(origin, ["--dry-run"]);
			expect(result.status).toBe(0);
			expect(result.stdout).toContain("would bump");
			expect(requests.filter((r) => r.method !== "GET").length).toBe(0);
		} finally {
			server.close();
		}
	});
});

// A dispatch is the only way to run the fan-out by hand, so the dry_run input
// must actually reach the script; a test run must not write to the callers.
describe("bump workflow", () => {
	const workflowText = readFileSync(join(__dirname, "..", ".github", "workflows", "bump-pins.yml"), "utf8");

	it("offers a dry_run input that passes --dry-run", () => {
		expect(workflowText).toContain("dry_run:");
		expect(workflowText).toContain("default: false");
		expect(workflowText).toContain("inputs.dry_run");
		expect(workflowText).toContain("--dry-run");
	});

	it("checks a dispatch target against the newest release", () => {
		expect(workflowText).toContain("check-release-target.sh");
		expect(workflowText).toContain("inputs.target");
	});
});
