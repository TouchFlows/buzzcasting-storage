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
 * sibling, then re-run.
 *
 * Only buzzcasting-utils is public; the other four are private, so they are
 * compared only when a COPIES_TOKEN secret exists. Without that secret they are
 * not compared, and the run says so in a warning instead of pretending they
 * matched. Being partly unchecked rather than wholly unusable is a trade for a
 * job that must stay green without the secret, and the warning names each repo
 * every run until it exists.
 *
 * With the token every sibling is read through the contents API, and not from
 * raw.githubusercontent.com: raw's CDN went on serving utils' previous copy for
 * five minutes, so a drift job that had already seen the wave land reported the
 * same single drift for ten passes and took 5m42s to go green. The API's answer
 * is cached for a minute at most, which the poll interval covers. Without a token
 * utils still comes from raw, as before, because an anonymous contents read is
 * allowed 60 requests an hour and a wait run reads four files per pass -- enough
 * to turn a green job at a shared address into a rate-limit failure. GITHUB_TOKEN
 * is deliberately not passed: it answers 404 for every sibling, including the
 * public one, and would turn a clear rate-limit answer into a 404.
 *
 * Usage:
 *   node scripts/check-copies-in-sync.mjs [--wait seconds]
 *
 * --wait re-checks until a wave has landed or the seconds run out, so a push to
 * main does not need a manual re-run: its first pass is expected to differ. A
 * wait run re-reads every copy on its next pass, so a copy that differs is not
 * retried inside a pass -- the retry is for a one-shot run, whose answer is
 * final -- and the poll interval alone decides how soon the wave is noticed. It
 * starts at 5s and backs off to 30s: a wave usually lands inside a minute, and
 * past that the contents API's own minute-long cache makes a faster poll
 * pointless.
 *
 * A sibling that errors is retried, because a reset connection or a 5xx from the
 * CDN says nothing about the bytes; only the last attempt decides. A green run
 * always states how many of the five were actually compared, so a repo left
 * unchecked is visible in the passing line and not only in an annotation.
 *
 * Exit codes:
 *   0  every sibling that was read matches this repo's copies (a private repo
 *      without COPIES_TOKEN is reported as not compared, not as a match)
 *   1  at least one sibling has drifted
 *   2  a sibling that should have been readable could not be read
 *
 * CHECK_COPIES_SIBLINGS_DIR points at a local directory of sibling checkouts
 * (<dir>/<repo>/scripts/...) instead of fetching them, which is how the drift
 * path is tested without the network. CHECK_COPIES_ORIGIN replaces
 * https://api.github.com and https://raw.githubusercontent.com, which is how the
 * retry path is tested against a server that fails on purpose.
 */

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

import { scriptDigest, SHARED_FILES } from "./check-pnpm-pin.mjs";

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

// The workflow in each repo that runs the copy check. A copy nobody compares is
// a copy that drifts unseen, so a repo whose workflow stops running it fails
// here too -- deleting the step would otherwise make that repo's CI green
// forever.
const COPY_WORKFLOW = {
	"buzzcasting-utils": ".github/workflows/main.yml",
	"buzzcasting-sncf": ".github/workflows/age-gate.yml",
	"buzzcasting-axa": ".github/workflows/age-gate.yml",
	"buzzcasting-axagroup": ".github/workflows/age-gate.yml",
	"buzzcasting-app": ".github/workflows/test.yml",
};

const COPY_STEP = "check-pnpm-pin.mjs --copies";

// The repos an anonymous read cannot reach. Only utils is public.
const PRIVATE_REPOS = new Set([
	"buzzcasting-sncf",
	"buzzcasting-axa",
	"buzzcasting-axagroup",
	"buzzcasting-app",
]);

/**
 * How each sibling can be read with the credentials available.
 *
 * Exported so the token-vs-anonymous split is tested without the network.
 *
 * @param {boolean} hasToken whether COPIES_TOKEN is available
 * @returns {{ repo: string, source: "public" | "token" | "skipped" }[]} one entry
 *   per sibling: anonymous read, API read with the token, or not compared
 */
export function siblingSources(hasToken) {
	return SIBLING_REPOS.map((repo) => {
		if (!PRIVATE_REPOS.has(repo)) {
			return { repo, source: "public" };
		}
		return { repo, source: hasToken ? "token" : "skipped" };
	});
}

function rawUrl(repo, file) {
	const origin = process.env.CHECK_COPIES_ORIGIN || "https://raw.githubusercontent.com";
	return `${origin}/${OWNER}/${repo}/main/${file}`;
}

function apiUrl(repo, file) {
	const origin = process.env.CHECK_COPIES_ORIGIN || "https://api.github.com";
	return `${origin}/repos/${OWNER}/${repo}/contents/${file}?ref=main`;
}

async function fetchText(url, token) {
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

/**
 * A sibling's copy, from a local checkout when one is given.
 *
 * @param {{ repo: string, source: "public" | "token" | "skipped" }} sibling
 * @param {string} repoPath path inside the repo, as listed in SHARED_FILES
 * @param {string | undefined} token COPIES_TOKEN, when there is one
 * @returns {Promise<string>} the file's text
 */
async function readSibling(sibling, repoPath, token) {
	const dir = process.env.CHECK_COPIES_SIBLINGS_DIR;
	if (dir) {
		const local = path.join(dir, sibling.repo, repoPath);
		if (!existsSync(local)) {
			throw new Error(`no ${repoPath} in ${local}`);
		}
		return readFileSync(local, "utf8");
	}
	// The contents API whenever there is a token: raw's CDN keeps serving a
	// previous copy for minutes, which is the lag this check exists to wait out.
	// Without a token the public repo falls back to raw, whose CDN makes no
	// request count, since the anonymous contents budget is 60 an hour.
	const viaApi = sibling.source !== "public" || Boolean(token);
	return viaApi ? fetchText(apiUrl(sibling.repo, repoPath), token) : fetchText(rawUrl(sibling.repo, repoPath));
}

// A local checkout has nothing to retry against, and a wait run re-reads every
// file on its next pass anyway, so both read once; only a one-shot run's answer
// is final enough for a retry inside the pass to be worth its sleeps.
function attemptsFor(retry) {
	return process.env.CHECK_COPIES_SIBLINGS_DIR || !retry ? 1 : 3;
}

// An error says nothing about the bytes -- a reset connection or a 5xx can pass
// on the next attempt -- so one failed read must not fail the job on the first
// try.
async function readWithRetries(sibling, repoPath, token, retry = true) {
	const attempts = attemptsFor(retry);
	let text = null;
	let lastError = null;
	for (let attempt = 1; attempt <= attempts; attempt += 1) {
		try {
			text = await readSibling(sibling, repoPath, token);
			lastError = null;
		} catch (error) {
			text = null;
			lastError = error;
		}
		if (text !== null) {
			break;
		}
		if (attempt < attempts) {
			await new Promise((resolve) => setTimeout(resolve, 250));
		}
	}
	return { text, lastError };
}

/**
 * One copy of one shared file, read and classified against the canonical bytes.
 *
 * @param {{ repo: string }} sibling
 * @param {string} file path inside the repo, as listed in SHARED_FILES
 * @param {string} canonical this repo's digest for the file
 * @param {string | undefined} token COPIES_TOKEN, when there is one
 * @param {boolean} retry whether a read is worth retrying inside the pass
 * @returns {Promise<{ drifted?: object, unreadable?: object }>} the problem, if any
 */
async function readCopy(sibling, file, canonical, token, retry) {
	let theirs = null;
	let lastError = null;
	// The contents API can serve an answer from just before a sibling push for a
	// minute, which would read as drift on the copy that just landed, so different
	// bytes get the longer wait. An error says nothing about the bytes at all -- a
	// reset connection or a 5xx can pass on the next attempt -- so it is retried
	// sooner rather than failing the job on the first one. A wait run is the
	// exception: its next pass reads the same file again anyway, so retrying a
	// difference here would only add a few seconds per file to every pass.
	const attempts = attemptsFor(retry);
	for (let attempt = 1; attempt <= attempts; attempt += 1) {
		try {
			theirs = scriptDigest(await readSibling(sibling, file, token));
			lastError = null;
		} catch (error) {
			theirs = null;
			lastError = error;
		}
		if (theirs !== null && theirs === canonical) {
			break;
		}
		if (attempt < attempts) {
			await new Promise((resolve) => setTimeout(resolve, lastError ? 250 : 2_000));
		}
	}
	if (theirs === null) {
		return { unreadable: { repo: sibling.repo, file, lastError } };
	}
	if (theirs !== canonical) {
		return { drifted: { repo: sibling.repo, file, theirs, mine: canonical } };
	}
	return {};
}

/**
 * The workflow that has to keep running the copy check in a sibling: a copy that
 * is never re-checked there is as good as missing.
 *
 * @param {{ repo: string }} sibling
 * @param {string | undefined} token COPIES_TOKEN, when there is one
 * @param {boolean} retry whether a read is worth retrying inside the pass
 * @returns {Promise<{ repo: string, workflow: string, reason: string } | null>} the problem, if any
 */
async function readWorkflow(sibling, token, retry) {
	const workflow = COPY_WORKFLOW[sibling.repo];
	const watched = await readWithRetries(sibling, workflow, token, retry);
	if (watched.text === null) {
		return { repo: sibling.repo, workflow, reason: `could not be read (${watched.lastError?.message ?? "no response"})` };
	}
	if (!watched.text.includes(COPY_STEP)) {
		return { repo: sibling.repo, workflow, reason: `does not run ${COPY_STEP}` };
	}
	return null;
}

async function compare({ retry = true } = {}) {
	const repoDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
	const mine = new Map();
	for (const file of SHARED_FILES) {
		mine.set(file, scriptDigest(readFileSync(path.join(repoDir, file), "utf8")));
	}

	const token = process.env.COPIES_TOKEN || undefined;
	// a local checkout of every sibling needs no credentials, including app
	const plan = siblingSources(Boolean(token) || Boolean(process.env.CHECK_COPIES_SIBLINGS_DIR));
	const unverified = plan.filter((sibling) => sibling.source === "skipped").map((sibling) => sibling.repo);

	// Twenty reads, one after another, made a pass cost about five seconds -- and
	// the poll interval was added on top of that. They are independent requests to
	// the same API, so they now go together and a pass costs one read's latency.
	const results = await Promise.all(
		plan
			.filter((sibling) => sibling.source !== "skipped")
			.map(async (sibling) => {
				const [copies, unwatched] = await Promise.all([
					Promise.all(SHARED_FILES.map((file) => readCopy(sibling, file, mine.get(file), token, retry))),
					readWorkflow(sibling, token, retry),
				]);
				return { copies, unwatched };
			}),
	);

	const drifted = [];
	const unreadable = [];
	const unwatched = [];
	for (const result of results) {
		for (const copy of result.copies) {
			if (copy.drifted) {
				drifted.push(copy.drifted);
			}
			if (copy.unreadable) {
				unreadable.push(copy.unreadable);
			}
		}
		if (result.unwatched) {
			unwatched.push(result.unwatched);
		}
	}

	return { plan, unverified, drifted, unreadable, unwatched };
}

/**
 * Print the outcome and exit with its code.
 *
 * @param {{ plan: { repo: string, source: string }[], unverified: string[], drifted: { repo: string, file: string, theirs: string, mine: string }[], unreadable: { repo: string, file: string, lastError: Error | null }[], unwatched: { repo: string, workflow: string, reason: string }[] }} state
 *   the pass to report
 */
function report({ plan, unverified, drifted, unreadable, unwatched }) {
	if (unverified.length > 0) {
		for (const repo of unverified) {
			console.log(`::warning::${OWNER}/${repo} was not compared: it is private and COPIES_TOKEN is not set`);
		}
		console.log(`check-copies-in-sync: ${unverified.join(", ")} not compared (needs COPIES_TOKEN with contents: read)`);
	}

	if (unreadable.length > 0) {
		for (const { repo, file, lastError } of unreadable) {
			console.error(`check-copies-in-sync: could not read ${OWNER}/${repo} ${file} (${lastError?.message ?? "no response"})`);
		}
		console.error("a sibling that could not be read was not compared, so the check fails");
		process.exit(EXIT_UNUSABLE);
	}

	// The count goes in the passing line, not only in an annotation: a run that
	// compared one of five is not the same green as one that compared all five.
	const compared = plan.length - unverified.length;
	const tally = `${compared} of ${plan.length} siblings compared`;
	if (drifted.length === 0 && unwatched.length === 0) {
		const tail = unverified.length === 0 ? "" : `; not compared: ${unverified.join(", ")}`;
		console.log(`check-copies-in-sync: ok (${tally}, all match${tail})`);
		process.exit(EXIT_OK);
	}

	for (const { repo, workflow, reason } of unwatched) {
		console.error(`check-copies-in-sync: ${OWNER}/${repo}: ${workflow} ${reason}`);
	}
	if (drifted.length === 0) {
		console.error(`check-copies-in-sync: ${unwatched.length} ${unwatched.length === 1 ? "repo no longer checks" : "repos no longer check"} its copies (${tally})`);
		console.error("without that step a drifted copy stays green in that repo's CI");
		process.exit(EXIT_MISMATCH);
	}

	const driftLabel = drifted.length === 1
		? "1 copy is not the one this repo runs"
		: `${drifted.length} copies are not the ones this repo runs`;
	console.error(`check-copies-in-sync: ${driftLabel} (${tally})`);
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
	console.error("In each repo above, run `node scripts/check-pnpm-pin.mjs --sync` and push");
	console.error("it; a sibling can only take bytes that are already on main here.");
	process.exit(EXIT_MISMATCH);
}

/**
 * Whether a pass still has something to answer for.
 *
 * @param {{ drifted: unknown[], unreadable: unknown[], unwatched: unknown[] }} state
 * @returns {boolean} true while a sibling differs or could not be read
 */
function problems({ drifted, unreadable, unwatched }) {
	return drifted.length > 0 || unreadable.length > 0 || unwatched.length > 0;
}

// On a push to main the copies can only be updated once this commit exists, so
// the first pass is expected to differ and the run used to stay red until
// somebody re-ran it by hand. --wait N re-checks until every compared sibling
// matches or N seconds pass; a pull request cannot be satisfied before the
// merge, so it runs without the wait and fails with the order to follow.
const POLL_START_MS = 5_000;
const POLL_MAX_MS = 30_000;

/**
 * How long to wait before the next pass of a wait run.
 *
 * Exported so the backoff is tested without spending the time it describes.
 * `CHECK_COPIES_POLL_MS` still pins a single interval, which is how the wait
 * tests keep a 600s check down to fractions of a second.
 *
 * @param {number} pass how many passes have already run
 * @param {number} [override] CHECK_COPIES_POLL_MS, when it is set
 * @returns {number} milliseconds until the next pass
 */
export function pollDelayMs(pass, override) {
	if (override !== undefined) {
		return override;
	}
	// 5s for three passes, then 10s, 20s and the 30s ceiling: a wave that lands
	// in its first half-minute is noticed within a few seconds of landing, and a
	// run that lasts the full 600s stays around 700 reads, well inside a token's
	// 5000 an hour.
	return Math.min(POLL_MAX_MS, POLL_START_MS * 2 ** Math.floor(pass / 3));
}

async function main() {
	const waitIndex = process.argv.indexOf("--wait");
	const waitSeconds = waitIndex === -1 ? 0 : Number(process.argv[waitIndex + 1]);
	const waiting = Number.isFinite(waitSeconds) && waitSeconds > 0;
	const pollOverride = process.env.CHECK_COPIES_POLL_MS === undefined ? undefined : Number(process.env.CHECK_COPIES_POLL_MS);
	// Every pass of a wait run is followed by another one, so a copy that differs
	// now is expected and gets re-read regardless; retrying it would spend 4s per
	// file inside the pass and make the poll interval the shorter of the two.
	let state = await compare({ retry: !waiting });
	const deadline = Date.now() + (Number.isFinite(waitSeconds) ? waitSeconds : 0) * 1_000;
	for (let pass = 0; problems(state) && Date.now() < deadline; pass += 1) {
		const delay = pollDelayMs(pass, pollOverride);
		console.log(
			`check-copies-in-sync: waiting for the wave (${state.drifted.length} drifted, ${state.unreadable.length} unreadable, ${state.unwatched.length} unwatched); checking again in ${Math.round(delay / 1_000)}s`,
		);
		await new Promise((resolve) => setTimeout(resolve, delay));
		state = await compare({ retry: !waiting });
	}
	report(state);
}

// Importing this file (the unit test) must not run the check.
const invokedDirectly = /check-copies-in-sync\.mjs$/.test(process.argv[1] ?? "");

if (invokedDirectly) {
	await main();
}
