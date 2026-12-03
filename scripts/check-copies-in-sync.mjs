#!/usr/bin/env node
/**
 * check-copies-in-sync.mjs - fail while a sibling repo still carries stale copies.
 *
 * The three shared scripts are byte-identical in every pnpm repo, and each
 * repo's own `--copies` compares its copy against buzzcasting-storage@main. That
 * only fires when the sibling itself is pushed, so a canonical change used to
 * land here and sit one-sided elsewhere for days, until someone unrelated opened
 * a PR in that repo and inherited the red run.
 *
 * This runs in storage's CI on changes to the shared files and fails while any
 * sibling still has different bytes, so the drift is caught on the change that
 * causes it. The dependency is one-way: a sibling can only copy bytes that are
 * already on main here, so the order is merge, then copy and push in each
 * sibling, then re-run. That is why the pull_request run is a notice rather than
 * a gate that can be satisfied before merging.
 *
 * A job's own GITHUB_TOKEN is scoped to its repo: against a sibling it answers
 * 404, and anonymously the contents API hits the rate limit. The job therefore
 * passes a COPIES_TOKEN secret with contents: read on the five sibling repos,
 * buzzcasting-app included because it is private. A sibling that cannot be read
 * fails the check, for the same reason `--copies` refuses to count an unfetched
 * copy as a matching one.
 *
 * Usage:
 *   node scripts/check-copies-in-sync.mjs
 *
 * Exit codes:
 *   0  every sibling's copies match this repo's
 *   1  at least one sibling has drifted
 *   2  a sibling could not be read, so it was not compared
 *
 * CHECK_COPIES_SIBLINGS_DIR points at a local directory of sibling checkouts
 * (<dir>/<repo>/scripts/...) instead of fetching them, which is how the drift
 * path is tested without the network.
 */

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

import { scriptDigest } from "./check-pnpm-pin.mjs";

const EXIT_OK = 0;
const EXIT_MISMATCH = 1;
const EXIT_UNUSABLE = 2;

const OWNER = "TouchFlows";

// Every repo that carries the shared scripts. `backup` is a second checkout of
// buzzcasting-app with the same remote, so app covers it.
const SIBLING_REPOS = [
	"buzzcasting-utils",
	"buzzcasting-sncf",
	"buzzcasting-axa",
	"buzzcasting-axagroup",
	"buzzcasting-app",
];

// Kept in step with SHARED_FILES in check-pnpm-pin.mjs: adding a shared file
// means adding it here too, or the new file is never compared across repos.
const SHARED_FILES = [
	"scripts/check-pnpm-pin.mjs",
	"scripts/check-age-gate.mjs",
	"scripts/check-age-gate.unit.mjs",
];

/**
 * The text of a sibling's copy, either from a local checkout or from GitHub.
 *
 * @param {string} repo sibling repository name
 * @param {string} file path inside the repo, as listed in SHARED_FILES
 * @returns {Promise<string>} the file's text
 */
async function readSibling(repo, file) {
	const dir = process.env.CHECK_COPIES_SIBLINGS_DIR;
	if (dir) {
		const local = path.join(dir, repo, file);
		if (!existsSync(local)) {
			throw new Error(`no ${file} in ${local}`);
		}
		return readFileSync(local, "utf8");
	}
	return fetchSibling(`https://api.github.com/repos/${OWNER}/${repo}/contents/${file}?ref=main`);
}

// COPIES_TOKEN first: the job's own token is scoped to this repo. An unset
// secret arrives as an empty string, so find the first non-empty one rather
// than ?? , which would send an empty bearer token. The contents API is used
// rather than raw.githubusercontent because right after a sibling push the CDN
// can still serve the previous main, which would read as drift on the copy that
// just landed.
async function fetchSibling(url) {
	const token = [process.env.COPIES_TOKEN, process.env.GITHUB_TOKEN, process.env.GH_TOKEN].find(Boolean);
	const response = await fetch(url, {
		signal: AbortSignal.timeout(10_000),
		headers: {
			"accept": "application/vnd.github.raw",
			"user-agent": "check-copies-in-sync",
			...(token ? { authorization: `Bearer ${token}` } : {}),
		},
	});
	if (!response.ok) {
		throw new Error(`${response.status} ${response.statusText}`);
	}
	return response.text();
}

async function main() {
	const repoDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
	const mine = new Map();
	for (const file of SHARED_FILES) {
		mine.set(file, scriptDigest(readFileSync(path.join(repoDir, file), "utf8")));
	}

	const drifted = [];
	const unreadable = [];
	for (const repo of SIBLING_REPOS) {
		for (const file of SHARED_FILES) {
			let theirs = null;
			let lastError = null;
			for (let attempt = 1; attempt <= 3; attempt += 1) {
				try {
					theirs = scriptDigest(await readSibling(repo, file));
					lastError = null;
				} catch (error) {
					theirs = null;
					lastError = error;
				}
				if (theirs !== null && theirs === mine.get(file)) {
					break;
				}
				// A dropped connection is worth another attempt; a reply of 404 for
				// the private repo is not, and three tries would only slow the failure.
				if (!lastError || attempt === 3) {
					break;
				}
				await new Promise((resolve) => setTimeout(resolve, 250));
			}
			if (theirs === null) {
				unreadable.push({ repo, file, lastError });
			} else if (theirs !== mine.get(file)) {
				drifted.push({ repo, file, theirs, mine: mine.get(file) });
			}
		}
	}

	if (unreadable.length > 0) {
		for (const { repo, file, lastError } of unreadable) {
			console.error(`check-copies-in-sync: could not read ${OWNER}/${repo} ${file} (${lastError?.message ?? "no response"})`);
		}
		console.error("a sibling that could not be read was not compared, so the check fails");
		console.error("the job needs COPIES_TOKEN with contents: read on all five sibling repos:");
		console.error("a 404 means the token cannot see that repo, 403 means the anonymous rate limit");
		process.exit(EXIT_UNUSABLE);
	}

	if (drifted.length === 0) {
		console.log(`check-copies-in-sync: ok (${SIBLING_REPOS.length} siblings match)`);
		process.exit(EXIT_OK);
	}

	console.error(`check-copies-in-sync: ${drifted.length} ${drifted.length === 1 ? "copy is" : "copies are"} not the ones this repo runs`);
	const byRepo = new Map();
	for (const { repo, file, theirs, mine: canonical } of drifted) {
		if (!byRepo.has(repo)) {
			byRepo.set(repo, []);
		}
		byRepo.get(repo).push(`  ${file}  sibling ${theirs.slice(0, 12)}  here ${canonical.slice(0, 12)}`);
	}
	for (const [repo, lines] of byRepo) {
		console.error(`${OWNER}/${repo}`);
		for (const line of lines) {
			console.error(line);
		}
	}
	console.error("");
	console.error("Copy this repo's version of each file into the repos above and push");
	console.error("them; a sibling can only take bytes that are already on main here.");
	process.exit(EXIT_MISMATCH);
}

await main();
