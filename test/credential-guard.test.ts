import { execFileSync, spawnSync } from "node:child_process";
import {
	existsSync,
	lstatSync,
	mkdirSync,
	mkdtempSync,
	realpathSync,
	rmSync,
	symlinkSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterAll, describe, expect, it } from "vitest";

const scripts = resolve(import.meta.dirname, "../scripts");
const guard = join(scripts, "check-git-credentials.sh");
const hook = join(scripts, "pre-push");
const installer = join(scripts, "install-hooks.sh");

// Shaped like a personal access token, worthless: the guard only ever matches
// the pattern, so a fixture cannot leak a usable secret into the repository.
const token = `ghp_${"A".repeat(36)}`;

const workspaces: string[] = [];

/** A throwaway workspace holding one repo, always outside this repository. */
function workspace(withToken: boolean): { root: string; repo: string } {
	const root = mkdtempSync(join(tmpdir(), "credential-guard-"));
	workspaces.push(root);
	const repo = join(root, "repo");
	execFileSync("git", ["init", "-q", repo], { stdio: "ignore" });
	if (withToken) {
		execFileSync(
			"git",
			[
				"-C",
				repo,
				"remote",
				"add",
				"origin",
				// Joined, not interpolated: a literal credentials-in-URL string in a
				// tracked file is exactly what the content scan has to flag, and this
				// fixture would otherwise make the guard fail on its own repository.
				["https://", token, "@github.com/owner/repo.git"].join(""),
			],
			{ stdio: "ignore" },
		);
	}
	return { root, repo };
}

afterAll(() => {
	for (const root of workspaces) {
		rmSync(root, { recursive: true, force: true });
	}
});

// The guard and the hook are bash scripts. On the Windows runner they cannot
// run at all, so the tests are skipped there rather than passing vacuously.
describe.skipIf(process.platform === "win32")("credential guard", () => {
	it("exits 1 and redacts a token found in .git/config", () => {
		const { root } = workspace(true);

		const result = spawnSync("bash", [guard, root], { encoding: "utf8" });

		expect(result.status).toBe(1);
		expect(result.stderr).toContain("credential in");
		expect(result.stderr).toContain("<redacted>");
		// The point of the guard is to report a leak without repeating it.
		expect(result.stderr).not.toContain(token);
	});

	// The shape grep only knows GitHub prefixes. Provider keys have their own
	// formats, which is what the gitleaks layer over the index snapshot is for.
	it("exits 1 for a Stripe and an AWS key committed into a tracked file", () => {
		const { root, repo } = workspace(false);
		// Fragments, not literals: a real-looking key in this file would make the
		// guard fail on its own repository, which is the point of the scan.
		const stripe = ["sk_live_", "51H8xQ2eZv", "KYlo2C9mNpQ", "rStUvWx"].join("");
		const aws = ["AKIA", "Z7Q2LM4X", "N8PT3RVC"].join("");
		writeFileSync(
			join(repo, "secrets.env"),
			`STRIPE_KEY=${stripe}\nAWS_KEY=${aws}\n`,
		);
		execFileSync("git", ["-C", repo, "add", "secrets.env"], { stdio: "ignore" });

		const result = spawnSync("bash", [guard, root], { encoding: "utf8" });
		const output = `${result.stdout}${result.stderr}`;

		expect(result.status).toBe(1);
		expect(output).toContain("secrets.env");
		expect(output).toContain("stripe-live-secret");
		expect(output).toContain("aws-access-key-id");
		expect(output).not.toContain(stripe);
		expect(output).not.toContain(aws);
	});

	// CI has none of the pusher's machine: no .git/config, no hook, and
	// --no-verify skips what the hook would have done. It scans the commits the
	// push publishes instead, so the range has to be exactly that range.
	it("scans only the commits in --range", () => {
		const { root, repo } = workspace(false);
		const commit = (message: string) => {
			execFileSync("git", ["-C", repo, "add", "-A"], { stdio: "ignore" });
			execFileSync(
				"git",
				["-C", repo, "-c", "user.email=t@e.com", "-c", "user.name=t", "commit", "-q", "-m", message],
				{ stdio: "ignore" },
			);
			return execFileSync("git", ["-C", repo, "rev-parse", "HEAD"], {
				encoding: "utf8",
			}).trim();
		};

		writeFileSync(join(repo, "app.js"), "var name = 'app';\n");
		const clean = commit("clean");
		writeFileSync(
			join(repo, "app.js"),
			// Interpolated rather than written out: a literal 36-character token in
			// this repository is itself a finding, and the guard correctly says so.
			`var token = '${token}';`,
		);
		const leaking = commit("leak");
		writeFileSync(join(repo, "app.js"), "var token = process.env.TOKEN;");
		commit("remove");

		// The range that contains the token reports it, named by commit.
		const inRange = spawnSync("bash", [guard, "--range", `${clean}..${leaking}`, root, repo], {
			encoding: "utf8",
		});
		expect(inRange.status).toBe(1);
		expect(inRange.stderr).toContain(`credential in commits ${clean}..${leaking} of`);
		expect(inRange.stderr).toContain("app.js:1");

		// A later push that does not republish the token stays green, or every push
		// after the fix would fail for a credential no longer in the range.
		const after = spawnSync("bash", [guard, "--range", `${leaking}..HEAD`, root, repo], {
			encoding: "utf8",
		});
		expect(after.status).toBe(0);
	});

	it("rejects a bad --range combination and an unknown range", () => {
		// No token in .git/config: the --all/repository check runs first otherwise,
		// and this test is about the --range guardrail.
		const { root, repo } = workspace(false);

		const combined = spawnSync("bash", [guard, "--range", "a..b", "--all", root, repo], {
			encoding: "utf8",
		});
		expect(combined.status).toBe(2);
		expect(combined.stderr).toContain("--range cannot be combined with --all");

		const missing = spawnSync("bash", [guard, "--range", "nosuchref..HEAD", root, repo], {
			encoding: "utf8",
		});
		expect(missing.status).toBe(2);
		expect(missing.stderr).toContain("is not a commit range");
	});

	// A pattern can legitimately cover a file that only ever existed in history.
	// Judging that against the index calls it stale and teaches people to ignore
	// the warning, which defeats it.
	it("judges allowlist staleness against history in history mode", () => {
		const { root, repo } = workspace(false);
		const commitAll = (message: string) => {
			execFileSync("git", ["-C", repo, "add", "-A"], { stdio: "ignore" });
			execFileSync(
				"git",
				["-C", repo, "-c", "user.email=t@e.com", "-c", "user.name=t", "commit", "-q", "-m", message],
				{ stdio: "ignore" },
			);
		};

		mkdirSync(join(repo, "old"), { recursive: true });
		writeFileSync(join(repo, "old/vendor.js"), "var version = 1;\n");
		commitAll("add vendored bundle");
		execFileSync("git", ["-C", repo, "rm", "-q", "-r", "old"], { stdio: "ignore" });
		commitAll("drop vendored bundle");
		writeFileSync(
			join(repo, ".gitleaks-allowlist.toml"),
			"[allowlist]\npaths = ['''^old/''']\n",
		);

		// Index mode: nothing tracked under old/, so the warning is correct there.
		const index = spawnSync("bash", [guard, root, repo], { encoding: "utf8" });
		expect(index.stderr).toContain("matches no tracked file");

		// History mode: the file exists in a commit, so the exemption is live.
		const history = spawnSync("bash", [guard, "--history", root, repo], {
			encoding: "utf8",
		});
		expect(history.stderr).not.toContain("matches no");
	});

	// One sweep, every repository, each keeping its own allowlist. Without --all a
	// full audit is a shell loop, and that is how a repository gets skipped.
	it("sweeps every repository's history with --history --all", () => {
		const { root, repo } = workspace(false);
		const stripe = ["sk_live_", "51H8xQ2eZv", "KYlo2C9mNpQ", "rStUvWx"].join("");
		const commitAll = (dir: string) => {
			execFileSync("git", ["-C", dir, "add", "-A"], { stdio: "ignore" });
			execFileSync(
				"git",
				[
					"-C",
					dir,
					"-c",
					"user.email=test@example.com",
					"-c",
					"user.name=test",
					"commit",
					"-q",
					"-m",
					"add vendored file",
				],
				{ stdio: "ignore" },
			);
		};

		// Repo one: the key is in an allowlisted vendor path.
		mkdirSync(join(repo, "vendor"), { recursive: true });
		writeFileSync(join(repo, "vendor/leak.js"), `var key = "${stripe}";\n`);
		commitAll(repo);
		writeFileSync(
			join(repo, ".gitleaks-allowlist.toml"),
			"[allowlist]\npaths = ['''^vendor/''']\n",
		);

		// Repo two: same key, no exemption.
		const other = join(root, "other");
		execFileSync("git", ["init", "-q", other], { stdio: "ignore" });
		writeFileSync(join(other, "leak.js"), `var key = "${stripe}";\n`);
		commitAll(other);

		const result = spawnSync("bash", [guard, "--history", "--all", root], {
			encoding: "utf8",
		});

		expect(result.status).toBe(1);
		expect(`${result.stdout}${result.stderr}`).toContain("2 of 2 repositories content-scanned");
		// History findings are reported per repository, with paths relative to it,
		// so the header is what identifies which repository leaked.
		expect(result.stderr).toContain(other);
		expect(result.stderr).toContain("leak.js:1");
		// The allowlisted repository contributes no header and no finding.
		expect(result.stderr).not.toContain("vendor/leak.js");
		expect(result.stderr).not.toContain(`${repo}:`);
	});

	// The summary has to say what it looked at: "clean (21 repositories checked)"
	// after scanning one repository's content reads as full coverage.
	it("reports only the repositories it content-scanned", () => {
		const { root, repo } = workspace(false);
		const other = join(root, "other");
		execFileSync("git", ["init", "-q", other], { stdio: "ignore" });
		writeFileSync(join(repo, "keep.txt"), "nothing secret here\n");
		execFileSync("git", ["-C", repo, "add", "-A"], { stdio: "ignore" });

		const scoped = spawnSync("bash", [guard, root, repo], { encoding: "utf8" });
		expect(scoped.status).toBe(0);
		expect(scoped.stdout).toContain("1 of 2 repositories content-scanned");

		const full = spawnSync("bash", [guard, root], { encoding: "utf8" });
		expect(full.status).toBe(0);
		expect(full.stdout).toContain("clean (2 repositories checked)");
	});

	// History mode reads the same merged config, so a repository's allowlist has to
	// apply there too - otherwise a commit that was triaged as noise comes back on
	// every audit, and people stop reading the output.
	it("applies the repository allowlist to a history scan", () => {
		const { root, repo } = workspace(false);
		const stripe = ["sk_live_", "51H8xQ2eZv", "KYlo2C9mNpQ", "rStUvWx"].join("");
		mkdirSync(join(repo, "public/vendor"), { recursive: true });
		writeFileSync(join(repo, "public/vendor/legacy.js"), `var key = "${stripe}";\n`);
		execFileSync("git", ["-C", repo, "add", "-A"], { stdio: "ignore" });
		execFileSync(
			"git",
			[
				"-C",
				repo,
				"-c",
				"user.email=test@example.com",
				"-c",
				"user.name=test",
				"commit",
				"-q",
				"-m",
				"add vendored file",
			],
			{ stdio: "ignore" },
		);
		const history = () => spawnSync("bash", [guard, "--history", root, repo], { encoding: "utf8" });

		const caught = history();
		expect(caught.status).toBe(1);
		expect(caught.stderr).toContain("legacy.js");
		expect(caught.stderr).toContain("stripe-live-secret");
		expect(caught.stderr).not.toContain(stripe);

		writeFileSync(
			join(repo, ".gitleaks-allowlist.toml"),
			"[allowlist]\npaths = ['''^public/vendor/''']\n",
		);
		expect(history().status).toBe(0);
	});

	// A fingerprint allowlist pins a rule and a line, so upgrading the vendored
	// file moves the line and the finding silently returns. A path allowlist has
	// to keep working when the file shifts underneath it.
	it("keeps a repository path allowlist across a line shift", () => {
		const { root, repo } = workspace(false);
		const stripe = ["sk_live_", "51H8xQ2eZv", "KYlo2C9mNpQ", "rStUvWx"].join("");
		const allowlist = "[allowlist]\npaths = ['''^public/vendor/''']\n";
		const vendor = join(repo, "public/vendor/bundle.js");
		mkdirSync(join(repo, "public/vendor"), { recursive: true });
		writeFileSync(vendor, `var key = "${stripe}";\n`);

		const scan = () => {
			execFileSync("git", ["-C", repo, "add", "-A"], { stdio: "ignore" });
			return spawnSync("bash", [guard, root], { encoding: "utf8" });
		};

		// Without the allowlist the key is caught, so the exemption does real work.
		expect(scan().status).toBe(1);

		writeFileSync(join(repo, ".gitleaks-allowlist.toml"), allowlist);
		expect(scan().status).toBe(0);

		// Same file, finding 27 lines further down: a fingerprint would miss it.
		writeFileSync(vendor, `${"\n".repeat(27)}var key = "${stripe}";\n`);
		expect(scan().status).toBe(0);
	});

	// An exemption for a path that no longer exists protects nothing while looking
	// active, so it has to be visible. It warns rather than blocking: the scan
	// still runs, and a pattern may arrive before the file it covers.
	it("warns when an allowlist pattern matches no tracked file", () => {
		const { root, repo } = workspace(false);
		mkdirSync(join(repo, "assets/kept"), { recursive: true });
		writeFileSync(join(repo, "assets/kept/keep.txt"), "nothing secret here\n");
		execFileSync("git", ["-C", repo, "add", "-A"], { stdio: "ignore" });
		const run = () => {
			execFileSync("git", ["-C", repo, "add", "-A"], { stdio: "ignore" });
			return spawnSync("bash", [guard, root], { encoding: "utf8" });
		};

		writeFileSync(
			join(repo, ".gitleaks-allowlist.toml"),
			"[allowlist]\npaths = ['''^assets/removed/''']\n",
		);
		const stale = run();
		expect(stale.status).toBe(0);
		expect(stale.stderr).toContain("matches no tracked file");
		expect(stale.stderr).toContain("^assets/removed/");

		writeFileSync(
			join(repo, ".gitleaks-allowlist.toml"),
			"[allowlist]\npaths = ['''^assets/kept/''']\n",
		);
		const live = run();
		expect(live.status).toBe(0);
		expect(live.stderr).not.toContain("matches no tracked file");
	});

	// The same warning has to appear where python3 is absent or older than 3.11,
	// otherwise a stale exemption lingers on exactly the machine missing tomllib.
	it("warns about a stale allowlist without python3 or tomllib", () => {
		const { root, repo } = workspace(false);
		writeFileSync(join(repo, "keep.txt"), "nothing secret here\n");
		execFileSync("git", ["-C", repo, "add", "-A"], { stdio: "ignore" });
		// Two quote styles, so the fallback parser is exercised on both.
		writeFileSync(
			join(repo, ".gitleaks-allowlist.toml"),
			"[allowlist]\npaths = ['''^assets/removed/''', \"^also/gone/\"]\n",
		);

		const result = spawnSync("bash", [guard, root], {
			encoding: "utf8",
			env: { ...process.env, CHECK_CREDENTIALS_NO_PYTHON: "1" },
		});

		expect(result.status).toBe(0);
		expect(result.stderr).toContain("^assets/removed/");
		expect(result.stderr).toContain("^also/gone/");
		expect(result.stderr).toContain("matches no tracked file");
	});

	// Stopping the parse at the first "]" truncated patterns like [^/]+, and a
	// multi-line list lost everything after the first bracketed entry - silently,
	// so a stale exemption could sit there unreported.
	it("reads bracketed patterns and multi-line lists in the bash fallback", () => {
		const { root, repo } = workspace(false);
		mkdirSync(join(repo, "public/vendor"), { recursive: true });
		writeFileSync(join(repo, "public/vendor/app.js"), "nothing secret here\n");
		execFileSync("git", ["-C", repo, "add", "-A"], { stdio: "ignore" });
		writeFileSync(
			join(repo, ".gitleaks-allowlist.toml"),
			[
				"[allowlist]",
				"paths = [",
				"  '''^public/vendor/[^/]+\\.js$''',",
				"  '''^assets/[a-z]+/''',",
				"]",
				"",
			].join("\n"),
		);

		const result = spawnSync("bash", [guard, root], {
			encoding: "utf8",
			env: { ...process.env, CHECK_CREDENTIALS_NO_PYTHON: "1" },
		});

		expect(result.status).toBe(0);
		// The live pattern has brackets of its own and must be read whole: a
		// truncated one would not match and would be reported as stale.
		expect(result.stderr).not.toContain("^public/vendor/");
		// The stale entry sits on a later line of the same array.
		expect(result.stderr).toContain("^assets/[a-z]+/");
		expect(result.stderr).toContain("matches no tracked file");
	});

	// The fallback is covered above; the tomllib path needs the same guarantees or
	// the two readers drift and only one of them gets exercised. Skipped where
	// tomllib is missing, since there the guard correctly falls back.
	it.skipIf(
		spawnSync("python3", ["-c", "import tomllib"]).status !== 0,
	)("reads bracketed patterns and multi-line lists through tomllib", () => {
		const { root, repo } = workspace(false);
		mkdirSync(join(repo, "public/vendor"), { recursive: true });
		writeFileSync(join(repo, "public/vendor/app.js"), "nothing secret here\n");
		execFileSync("git", ["-C", repo, "add", "-A"], { stdio: "ignore" });
		writeFileSync(
			join(repo, ".gitleaks-allowlist.toml"),
			[
				"[allowlist]",
				"paths = [",
				"  '''^public/vendor/[^/]+\\.js$''',",
				"  '''^assets/[a-z]+/''',",
				"]",
				"",
			].join("\n"),
		);

		const env = { ...process.env };
		delete env.CHECK_CREDENTIALS_NO_PYTHON;
		const result = spawnSync("bash", [guard, root], { encoding: "utf8", env });

		expect(result.status).toBe(0);
		expect(result.stderr).not.toContain("^public/vendor/");
		expect(result.stderr).toContain("^assets/[a-z]+/");
	});

	// A token in .git/config never leaves the machine; one committed into a file
	// is published with the next push, and no review will see it in a diff.
	it("exits 1 and redacts a token committed into a tracked file", () => {
		const { root, repo } = workspace(false);
		writeFileSync(join(repo, "config.ts"), `const key = "${token}";\n`);
		execFileSync("git", ["-C", repo, "add", "config.ts"], { stdio: "ignore" });

		const result = spawnSync("bash", [guard, root], { encoding: "utf8" });

		expect(result.status).toBe(1);
		expect(result.stderr).toContain("tracked files");
		expect(result.stderr).toContain("config.ts");
		expect(result.stderr).toContain("<redacted>");
		expect(result.stderr).not.toContain(token);
	});

	it("exits 0 when no credential is configured", () => {
		const { root } = workspace(false);

		const result = spawnSync("bash", [guard, root], { encoding: "utf8" });

		expect(result.status).toBe(0);
		expect(result.stdout).toContain("clean");
	});

	// A linked worktree has a `.git` file, so a workspace walk cannot see it and
	// the repository being pushed is silently skipped: a clean report for content
	// nobody looked at. The push publishes the worktree's index, so that is what
	// has to be scanned.
	it("scans a checkout the workspace walk cannot see", () => {
		const { root, repo } = workspace(false);
		writeFileSync(join(repo, "app.js"), "var name = 'app';\n");
		execFileSync("git", ["-C", repo, "add", "-A"], { stdio: "ignore" });
		execFileSync(
			"git",
			["-C", repo, "-c", "user.email=t@e.com", "-c", "user.name=t", "commit", "-q", "-m", "base"],
			{ stdio: "ignore" },
		);

		const worktree = join(root, "wt");
		execFileSync("git", ["-C", repo, "worktree", "add", "-q", "-b", "wt", worktree], {
			stdio: "ignore",
		});
		writeFileSync(join(worktree, "leak.js"), `var token = '${token}';\n`);
		execFileSync("git", ["-C", worktree, "add", "-A"], { stdio: "ignore" });

		const result = spawnSync("bash", [guard, root, worktree], { encoding: "utf8" });

		expect(result.status).toBe(1);
		expect(result.stderr).toContain("credential in tracked files");
		expect(result.stderr).not.toContain(token);
	});

	// The same blind spot, but with no other repository under the root: the walk
	// matches nothing, so the run used to exit 2 ("no .git/config found") without
	// scanning anything - and the hook now blocks on that, which is right but
	// unhelpful when the repository was there all along.
	it("scans a worktree whose root holds no other repository", () => {
		const { repo } = workspace(false);
		writeFileSync(join(repo, "app.js"), "var name = 'app';\n");
		execFileSync("git", ["-C", repo, "add", "-A"], { stdio: "ignore" });
		execFileSync(
			"git",
			["-C", repo, "-c", "user.email=t@e.com", "-c", "user.name=t", "commit", "-q", "-m", "base"],
			{ stdio: "ignore" },
		);

		const lone = mkdtempSync(join(tmpdir(), "lone-root-"));
		const worktree = join(lone, "wt");
		execFileSync("git", ["-C", repo, "worktree", "add", "-q", "-b", "lone", worktree], {
			stdio: "ignore",
		});
		writeFileSync(join(worktree, "leak.js"), `var token = '${token}';\n`);
		execFileSync("git", ["-C", worktree, "add", "-A"], { stdio: "ignore" });

		const result = spawnSync("bash", [guard, lone, worktree], { encoding: "utf8" });

		expect(result.status).toBe(1);
		expect(result.stderr).toContain("credential in tracked files");
		expect(result.stderr).not.toContain("no .git/config found");
	});

	// "I cannot scan" used to mean "nothing to see": any unexpected exit code let
	// the push through. It has to block, or the hook is advisory exactly where it
	// matters most.
	it("blocks when the checker cannot run", () => {
		const { repo } = workspace(false);
		const dir = mkdtempSync(join(tmpdir(), "pre-push-stub-"));
		writeFileSync(join(dir, "check-git-credentials.sh"), "#!/usr/bin/env bash\nexit 2\n");
		execFileSync("cp", [hook, join(dir, "pre-push")], { stdio: "ignore" });
		symlinkSync(join(dir, "pre-push"), join(repo, ".git", "hooks", "pre-push"));

		const result = spawnSync("git", ["-C", repo, "hook", "run", "pre-push"], {
			encoding: "utf8",
		});

		expect(result.status).toBe(1);
		expect(result.stderr).toContain("push blocked");
		expect(result.stderr).toContain("could not run");
	});

	it("blocks the push from the pre-push hook", () => {
		const { repo } = workspace(true);
		symlinkSync(hook, join(repo, ".git", "hooks", "pre-push"));

		const result = spawnSync("git", ["-C", repo, "hook", "run", "pre-push"], {
			encoding: "utf8",
		});

		expect(result.status).toBe(1);
		expect(result.stderr).toContain("pre-push: push blocked");
		expect(result.stderr).not.toContain(token);
	});
});

// A stale `core.hooksPath` disables .git/hooks outright, so the installer has to
// clear it before the symlink it drops there means anything at all.
describe.skipIf(process.platform === "win32")("install-hooks", () => {
	it("clears a stale core.hooksPath so .git/hooks is live again", () => {
		const { root, repo } = workspace(false);
		execFileSync("git", ["-C", repo, "config", "core.hooksPath", ".husky/_"], {
			stdio: "ignore",
		});

		const result = spawnSync("bash", [installer, root], { encoding: "utf8" });

		expect(result.status).toBe(0);
		expect(result.stdout).toContain("cleared stale core.hooksPath");
		const stillSet = spawnSync(
			"git",
			["-C", repo, "config", "--get", "core.hooksPath"],
			{ encoding: "utf8" },
		);
		expect(stillSet.status).not.toBe(0);
	});

	it("links the hook into the repository", () => {
		const { root, repo } = workspace(false);

		const result = spawnSync("bash", [installer, root], { encoding: "utf8" });

		expect(result.status).toBe(0);
		const installed = join(repo, ".git", "hooks", "pre-push");
		expect(lstatSync(installed).isSymbolicLink()).toBe(true);
		expect(realpathSync(installed)).toBe(realpathSync(hook));
	});

	// A repository that really runs husky owns core.hooksPath. Clearing it would
	// break their hooks, and linking .git/hooks would look installed while doing
	// nothing, so the installer must skip loudly and leave the value alone.
	it("skips a husky-owned hooksPath instead of linking a hook that would not run", () => {
		const { root, repo } = workspace(false);
		const plain = join(root, "plain");
		execFileSync("git", ["init", "-q", plain], { stdio: "ignore" });
		writeFileSync(
			join(repo, "package.json"),
			JSON.stringify({ devDependencies: { husky: "^9.0.0" } }),
		);
		execFileSync("git", ["-C", repo, "config", "core.hooksPath", ".husky/_"], {
			stdio: "ignore",
		});

		const result = spawnSync("bash", [installer, root], { encoding: "utf8" });

		expect(result.status).toBe(0);
		expect(result.stderr).toContain("SKIP");
		expect(result.stderr).toContain("husky");
		// The value is untouched, so husky's own hooks keep running.
		const kept = spawnSync(
			"git",
			["-C", repo, "config", "--get", "core.hooksPath"],
			{ encoding: "utf8" },
		);
		expect(kept.status).toBe(0);
		expect(kept.stdout.trim()).toBe(".husky/_");
		// Nothing is dropped into a directory git is not reading.
		expect(existsSync(join(repo, ".git", "hooks", "pre-push"))).toBe(false);
		// The skip is targeted: the sibling repository is still linked.
		expect(
			lstatSync(join(plain, ".git", "hooks", "pre-push")).isSymbolicLink(),
		).toBe(true);
	});
});
