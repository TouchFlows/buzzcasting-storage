#!/usr/bin/env node
/**
 * bump-guard-pins.mjs - move every caller's pinned workflows onto a release commit.
 *
 * A caller pins the shared scan, the guard and the watchdog to one commit, and
 * `scripts/check-guard-pin.sh` fails that caller when the commit is not the
 * newest release tag. The bump used to be done by hand in every repository, so
 * a release was not really done until twelve repositories were edited: after
 * v4.2.4 was tagged the fleet still pinned v4.2.3, and moving it took a manual
 * rebase in each checkout that had one.
 *
 * This reads each caller's workflows from its default branch, rewrites every
 * `uses:`/`guard-ref` pair to one commit, and commits the result as a single
 * commit per repository. A repository already at that commit is reported and
 * left alone, so the job is safe to re-run.
 *
 * Before it writes, it refuses a target that is not the newest vX.Y.Z release
 * commit, with scripts/check-release-target.sh; the tag's commit must also
 * carry a package.json whose version is the tag. A run with PIN_ORIGIN set
 * skips that check: the hook points at a fake server, which cannot write to
 * GitHub.
 *
 * Usage:
 *   node scripts/bump-guard-pins.mjs --target <40-hex-release-commit> [--dry-run]
 *
 * Requires PIN_TOKEN with Contents: read and write and Workflows: read and
 * write on every repository listed in CALLER_REPOS, because the commit touches
 * files under .github/workflows/. A missing token is not an error: the job
 * prints a warning and exits 0 so a release is not turned red by a deployment
 * gap.
 *
 * Exit codes:
 *   0  every caller is at the target (bumped now, already there, or skipped)
 *   1  at least one caller could not be read, parsed or written
 *   2  the invocation is unusable (no target, or one that is not the newest release)
 */

import { execFileSync } from "node:child_process";
import { join } from "node:path";
import process from "node:process";
import { pathToFileURL } from "node:url";

const EXIT_OK = 0;
const EXIT_FAILED = 1;
const EXIT_UNUSABLE = 2;

const OWNER = "TouchFlows";
const DEFAULT_BRANCH = "main";
const WORKFLOW_DIR = ".github/workflows";

// Every repository that runs the shared scan. `backup` is a second checkout of
// buzzcasting-app, and the backoffice checkout is the same remote as
// buzzcasting-backoffice, so neither appears twice.
export const CALLER_REPOS = [
	"buzzcasting-admo",
	"aramco",
	"buzzcasting-axa",
	"buzzcasting-axagroup",
	"buzzcasting-backoffice",
	"buzzcasting-bayer",
	"buzzcasting-monitor",
	"buzzcasting-chanel",
	"buzzcasting-cplus",
	"ksa-moh",
	"buzzcasting-app",
	"buzzcasting-utils",
];

// secret-scan.yml is required; the other two are checked when the repository
// carries them, so a repo that has not adopted the watchdog still bumps.
export const PINNED_WORKFLOWS = ["secret-scan.yml", "guard-pin.yml", "scheduled-run-watch.yml"];

/**
 * The commit message every caller gets, in the style the manual bumps used.
 *
 * @param {string} target 40-character release commit
 * @returns {string} the message for the bump commit
 */
export function commitMessage(target) {
	return `ci: bump the shared secret-scan pin to ${target.slice(0, 7)}`;
}

function escapeRegExp(text) {
	return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Rewrite every pinned reference in one workflow to the target commit.
 *
 * @param {string} text the workflow file's contents
 * @param {string} workflow the file's own workflow name, e.g. secret-scan.yml
 * @param {string} target the 40-character release commit
 * @returns {{ text: string, changed: boolean } | { error: string }} rewritten
 *   text, or why the file is not a pin this script can move
 */
export function pinTarget(text, workflow, target) {
	const uses = new RegExp(`(${escapeRegExp(workflow)}@)([0-9a-f]{40})`, "g");
	if (!uses.test(text)) {
		return { error: `no ${workflow}@<commit> pin` };
	}
	const guard = /^([ \t]*guard-ref:[ \t]*)([0-9a-f]{40})([ \t]*)$/gm;
	if (!guard.test(text)) {
		return { error: "no guard-ref" };
	}
	const next = text.replace(uses, `$1${target}`).replace(guard, `$1${target}$3`);
	return { text: next, changed: next !== text };
}

function apiUrl(origin, repo, path) {
	return `${origin}/repos/${OWNER}/${repo}${path}`;
}

function headers(token, accept) {
	return {
		"accept": accept,
		"user-agent": "bump-guard-pins",
		"x-github-api-version": "2022-11-28",
		"authorization": `Bearer ${token}`,
	};
}

async function readWorkflow(client, repo, path) {
	const branch = client.branch ?? DEFAULT_BRANCH;
	const response = await client.fetch(
		apiUrl(client.origin, repo, `/contents/${path}?ref=${encodeURIComponent(branch)}`),
		{ headers: headers(client.token, "application/vnd.github.raw"), signal: AbortSignal.timeout(15_000) },
	);
	if (response.status === 404) {
		return null;
	}
	if (!response.ok) {
		throw new Error(`GET ${path}: ${response.status} ${response.statusText}`);
	}
	return response.text();
}

async function requestJson(client, repo, path, init = {}) {
	const response = await client.fetch(apiUrl(client.origin, repo, path), {
		...init,
		headers: { ...headers(client.token, "application/vnd.github+json"), "content-type": "application/json", ...(init.headers ?? {}) },
		signal: AbortSignal.timeout(15_000),
	});
	if (!response.ok) {
		throw new Error(`${init.method ?? "GET"} ${path}: ${response.status} ${response.statusText}`);
	}
	return response.json();
}

async function writeWorkflows(client, repo, files, message) {
	const branch = client.branch ?? DEFAULT_BRANCH;
	const ref = await requestJson(client, repo, `/git/ref/heads/${branch}`);
	const head = ref.object.sha;
	const base = await requestJson(client, repo, `/git/commits/${head}`);
	const tree = await requestJson(client, repo, "/git/trees", {
		method: "POST",
		body: JSON.stringify({
			base_tree: base.tree.sha,
			tree: files.map((file) => ({ path: file.path, mode: "100644", type: "blob", content: file.text })),
		}),
	});
	const commit = await requestJson(client, repo, "/git/commits", {
		method: "POST",
		body: JSON.stringify({ message, tree: tree.sha, parents: [head] }),
	});
	await requestJson(client, repo, `/git/refs/heads/${branch}`, {
		method: "PATCH",
		body: JSON.stringify({ sha: commit.sha, force: false }),
	});
	return commit.sha;
}

/**
 * Move one repository's pinned workflows to the target commit.
 *
 * @param {string} repo GitHub repository name under TouchFlows
 * @param {string} target 40-character release commit
 * @param {{ origin: string, token: string, branch?: string, dryRun?: boolean, fetch: typeof fetch }} client
 * @returns {Promise<{ repo: string, status?: string, commit?: string, files?: string[], skipped?: string[], error?: string }>}
 *   what happened to that repository
 */
export async function bumpRepo(repo, target, client) {
	const skipped = [];
	const changed = [];
	for (const workflow of PINNED_WORKFLOWS) {
		const path = `${WORKFLOW_DIR}/${workflow}`;
		const text = await readWorkflow(client, repo, path);
		if (text === null) {
			if (workflow === "secret-scan.yml") {
				return { repo, error: `${path} is missing or unreadable` };
			}
			skipped.push(workflow);
			continue;
		}
		const result = pinTarget(text, workflow, target);
		if (result.error) {
			return { repo, error: `${path}: ${result.error}` };
		}
		if (result.changed) {
			changed.push({ path, text: result.text });
		}
	}
	if (changed.length === 0) {
		return { repo, status: "current", skipped };
	}
	const files = changed.map((file) => file.path);
	if (client.dryRun) {
		return { repo, status: "would bump", files, skipped };
	}
	const commit = await writeWorkflows(client, repo, changed, commitMessage(target));
	return { repo, status: "bumped", commit, files, skipped };
}

function parseArgs(argv) {
	let target = null;
	let dryRun = false;
	for (let index = 0; index < argv.length; index += 1) {
		const arg = argv[index];
		if (arg === "--target") {
			target = argv[index + 1] ?? null;
			index += 1;
		} else if (arg === "--dry-run") {
			dryRun = true;
		} else {
			throw new Error(`unknown argument ${arg}`);
		}
	}
	return { target, dryRun };
}

async function main() {
	let args;
	try {
		args = parseArgs(process.argv.slice(2));
	} catch (error) {
		console.error(`bump-guard-pins: ${error.message}`);
		process.exit(EXIT_UNUSABLE);
	}
	if (!args.target || !/^[0-9a-f]{40}$/.test(args.target)) {
		console.error("bump-guard-pins: --target <40-character release commit> is required");
		process.exit(EXIT_UNUSABLE);
	}
	const token = process.env.PIN_TOKEN;
	if (!token) {
		console.error("::warning::bump-guard-pins: PIN_TOKEN is not set; skipping the pin fan-out");
		process.exit(EXIT_OK);
	}
	// A local run writes to GitHub, so it takes the same newest-release rule as
	// the dispatch. PIN_ORIGIN is the fake-server hook, which cannot write.
	if (!process.env.PIN_ORIGIN) {
		try {
			execFileSync("bash", [join(import.meta.dirname, "check-release-target.sh"), args.target], {
				stdio: ["ignore", "inherit", "inherit"],
			});
		} catch {
			console.error("bump-guard-pins: refusing a target that is not the newest release commit");
			process.exit(EXIT_UNUSABLE);
		}
	}
	const client = {
		origin: process.env.PIN_ORIGIN || "https://api.github.com",
		token,
		branch: DEFAULT_BRANCH,
		dryRun: args.dryRun,
		fetch: globalThis.fetch,
	};

	const failed = [];
	for (const repo of CALLER_REPOS) {
		try {
			const result = await bumpRepo(repo, args.target, client);
			if (result.error) {
				failed.push(result);
				console.error(`bump-guard-pins: ${OWNER}/${repo}: ${result.error}`);
				continue;
			}
			const skipped = result.skipped?.length ? `; skipped ${result.skipped.join(", ")}` : "";
			const files = result.files ? ` (${result.files.join(", ")})` : "";
			console.log(`bump-guard-pins: ${OWNER}/${repo}: ${result.status}${files}${skipped}`);
		} catch (error) {
			failed.push({ repo, error: error?.message ?? String(error) });
			console.error(`bump-guard-pins: ${OWNER}/${repo}: ${error?.message ?? error}`);
		}
	}

	if (failed.length > 0) {
		console.error(`bump-guard-pins: ${failed.length} of ${CALLER_REPOS.length} repositories could not be bumped`);
		process.exit(EXIT_FAILED);
	}
	console.log(`bump-guard-pins: ${CALLER_REPOS.length} repositories at ${args.target.slice(0, 7)}`);
	process.exit(EXIT_OK);
}

// Only run as a command; importing the helpers from a test must do nothing.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
	main();
}
