import { execFileSync, spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { describe, expect, it } from "vitest";

const script = join(__dirname, "..", "scripts", "push-release-tag.sh");
const hook = join(__dirname, "..", "scripts", "pre-push");

// A throwaway repository with a bare `origin`, so the script's push and its
// `ls-remote` readback run against a real remote rather than a stub.
function repository(version = "1.0.0") {
	const root = mkdtempSync(join(tmpdir(), "release-tag-"));
	const remote = join(root, "remote.git");
	const work = join(root, "work");
	execFileSync("git", ["init", "--bare", "-q", remote]);
	execFileSync("git", ["init", "-q", "-b", "main", work]);
	const git = (...args: string[]) =>
		execFileSync(
			"git",
			["-c", "user.name=Test", "-c", "user.email=test@example.com", "-c", "commit.gpgsign=false", ...args],
			{ cwd: work, encoding: "utf8" },
		);
	git("remote", "add", "origin", remote);
	writeFileSync(join(work, "package.json"), `${JSON.stringify({ name: "release-tag-test", version })}\n`);
	git("add", "package.json");
	git("commit", "-q", "-m", "chore(release): v1.0.0");
	return { work, remote, git };
}

function run(cwd: string) {
	return spawnSync("bash", [script], { cwd, encoding: "utf8" });
}

function remoteTag(work: string, tag: string) {
	return execFileSync("git", ["ls-remote", "origin", `refs/tags/${tag}`, `refs/tags/${tag}^{}`], {
		cwd: work,
		encoding: "utf8",
	});
}

// changelogen's --release creates a GitHub release when it finds a token. If the
// tag is not on the remote yet, GitHub creates it from the default branch - a
// lightweight tag at the pre-release commit. That is the stray v4.2.2/v4.2.3
// tag that failed release.yml, so the release path must keep it off GitHub.
describe("release script", () => {
	const root = join(__dirname, "..");
	const scripts = (
		JSON.parse(readFileSync(join(root, "package.json"), "utf8")) as {
			scripts: Record<string, string>;
		}
	).scripts;

	it("keeps changelogen away from GitHub releases", () => {
		expect(scripts.release).toContain("changelogen --release --no-github");
		expect(scripts.release).toContain("push-release-tag.sh");
	});

	it("does not release from the changelog preview script", () => {
		expect(scripts.changelog).toBe("changelogen");
	});

	it("has release.yml refuse a tag that is not annotated", () => {
		const workflow = readFileSync(join(root, ".github", "workflows", "release.yml"), "utf8");
		expect(workflow).toContain("Verify the pushed tag is annotated");
		expect(workflow).toContain("\"$kind\" != \"tag\"");
	});
});

describe("push release tag", () => {
	it("pushes the branch and the annotated tag, then verifies the peeled commit", () => {
		const repo = repository();
		repo.git("tag", "-a", "v1.0.0", "-m", "v1.0.0");

		const result = run(repo.work);

		expect(result.status).toBe(0);
		expect(result.stdout).toContain("peels to");
		const head = repo.git("rev-parse", "HEAD").trim();
		const refs = remoteTag(repo.work, "v1.0.0");
		expect(refs).toContain(`refs/tags/v1.0.0^{}`);
		expect(refs).toMatch(new RegExp(`${head}\\s+refs/tags/v1.0.0\\^\\{\\}$`, "m"));
		// Pushing the tag and reading it back costs a round trip; the Windows
		// runner needs ~14 s for it and the 5 s default made this the leg's only
		// red.
	}, 30_000);

	// The regression: a lightweight tag is what the first 4.2.2 push left on the
	// remote, and the script must refuse it instead of reporting success.
	it("refuses a lightweight tag", () => {
		const repo = repository();
		repo.git("tag", "v1.0.0");

		const result = run(repo.work);

		expect(result.status).toBe(2);
		expect(result.stderr).toContain("no annotated tag v1.0.0");
	});

	it("refuses a tag that points away from the release commit", () => {
		const repo = repository();
		repo.git("tag", "-a", "v1.0.0", "-m", "v1.0.0");
		writeFileSync(join(repo.work, "README.md"), "docs\n");
		repo.git("add", "README.md");
		repo.git("commit", "-q", "-m", "docs: touch");

		const result = run(repo.work);

		expect(result.status).toBe(2);
		expect(result.stderr).toContain("points at");
	});

	// guard-pin resolves the newest vX.Y.Z tag, so a stray higher tag would make
	// every caller read stale against a commit that was never released.
	it("refuses when a newer release tag is already on the remote", () => {
		const repo = repository();
		repo.git("tag", "-a", "v1.0.0", "-m", "v1.0.0");
		repo.git("tag", "v1.0.1");
		repo.git("push", "-q", "origin", "refs/tags/v1.0.1");
		repo.git("tag", "-d", "v1.0.1");

		const result = run(repo.work);

		expect(result.status).toBe(2);
		expect(result.stderr).toContain("the newest release tag on origin is v1.0.1");
	});

	it("does not overwrite a tag that already exists elsewhere on the remote", () => {
		const repo = repository();
		repo.git("tag", "-a", "v1.0.0", "-m", "v1.0.0");
		expect(run(repo.work).status).toBe(0);
		const tagged = repo.git("rev-parse", "HEAD").trim();

		writeFileSync(join(repo.work, "README.md"), "more docs\n");
		repo.git("add", "README.md");
		repo.git("commit", "-q", "-m", "docs: another touch");
		// Local tag rebuilt at the new HEAD while the remote still has the old one.
		repo.git("tag", "-f", "-a", "v1.0.0", "-m", "v1.0.0");

		const result = run(repo.work);

		expect(result.status).toBe(2);
		expect(result.stderr).toContain("already has v1.0.0");
		expect(remoteTag(repo.work, "v1.0.0")).toContain(tagged);
	});

	// `fail` inside `$( )` only leaves the subshell, so a remote that cannot be
	// read used to arrive as an empty value and be reported as "already has
	// v1.0.0 at <nothing>" - a refusal about the wrong thing. The helper reports
	// through `refuse` and the caller exits, so the message names the real fault.
	it("names a failed remote read instead of reporting the tag as already pushed", () => {
		const repo = repository();
		repo.git("tag", "-a", "v1.0.0", "-m", "v1.0.0");
		repo.git("remote", "set-url", "origin", join(repo.work, "missing-remote.git"));

		const result = run(repo.work);

		expect(result.status).toBe(2);
		expect(result.stderr).toContain("cannot read refs from origin");
		expect(result.stderr).not.toContain("already has");
	});

	// A tag can already be on the remote while the branch is not at its commit -
	// a concurrent push moves $branch after the tag landed. The tag readback alone
	// would call that a successful release.
	it("refuses when the branch is not at the release commit after the push", () => {
		const repo = repository();
		repo.git("commit", "-q", "--allow-empty", "-m", "chore: a commit ahead");
		const ahead = repo.git("rev-parse", "HEAD").trim();
		repo.git("reset", "-q", "--hard", "HEAD~1");
		repo.git("tag", "-a", "v1.0.0", "-m", "v1.0.0");
		expect(run(repo.work).status).toBe(0);
		// The tag is at HEAD, so the next run only verifies; move the branch away.
		repo.git("push", "-q", "-f", "origin", `${ahead}:refs/heads/main`);

		const result = run(repo.work);

		expect(result.status).toBe(2);
		expect(result.stderr).toContain(`${ahead.slice(0, 7)}`);
		expect(result.stderr).toContain("after the push");
	});
});

// The pre-push hook sees every ref a push would create, so it is the one place
// that can stop a lightweight vX.Y.Z tag before it lands - whichever command
// produced it.
describe("pre-push release tag guard", () => {
	function runHook(repo: string, lines: string) {
		const dir = mkdtempSync(join(tmpdir(), "pre-push-stub-"));
		writeFileSync(join(dir, "check-git-credentials.sh"), "#!/usr/bin/env bash\nexit 0\n");
		const copied = join(dir, "pre-push");
		copyFileSync(hook, copied);
		// Run the hook itself: `git hook run` does not pass the ref lines on
		// stdin, and stdin is exactly what this check reads.
		return spawnSync("bash", [copied], {
			cwd: repo,
			encoding: "utf8",
			input: lines,
		});
	}

	const zeros = "0".repeat(40);

	it("blocks a lightweight release tag", () => {
		const repo = repository();
		const sha = repo.git("rev-parse", "HEAD").trim();

		const result = runHook(repo.work, `refs/tags/v1.0.0 ${sha} refs/tags/v1.0.0 ${zeros}\n`);

		expect(result.status).toBe(1);
		expect(result.stderr).toContain("would be a commit ref, not an annotated tag");
	});

	it("allows an annotated release tag and ignores branch refs", () => {
		const repo = repository();
		repo.git("tag", "-a", "v1.0.0", "-m", "v1.0.0");
		const tagSha = repo.git("rev-parse", "refs/tags/v1.0.0").trim();
		const head = repo.git("rev-parse", "HEAD").trim();

		const result = runHook(
			repo.work,
			`refs/heads/main ${head} refs/heads/main ${zeros}\nrefs/tags/v1.0.0 ${tagSha} refs/tags/v1.0.0 ${zeros}\n`,
		);

		expect(result.status).toBe(0);
	});

	it("allows deleting a release tag", () => {
		const repo = repository();

		const result = runHook(repo.work, `(delete) ${zeros} refs/tags/v1.0.0 ${zeros}\n`);

		expect(result.status).toBe(0);
	});
});

// A dispatch takes any commit, so the fan-out must refuse one that is not the
// newest release; only a tag push proves the commit is the one that shipped.
describe("check release target", () => {
	const targetScript = join(__dirname, "..", "scripts", "check-release-target.sh");

	function checkTarget(remote: string, targetSha: string, cwd: string, env?: NodeJS.ProcessEnv) {
		return spawnSync("bash", [targetScript, targetSha, remote], { cwd, env, encoding: "utf8" });
	}

	// Delete one loose object from the clone, as a partial clone would miss it. No
	// `force`: an object that is not loose must fail the test, not vanish quietly.
	function removeObject(work: string, sha: string) {
		rmSync(join(work, ".git", "objects", sha.slice(0, 2), sha.slice(2)));
	}

	it("passes for the newest annotated release commit", () => {
		const repo = repository();
		repo.git("tag", "-a", "v1.0.0", "-m", "v1.0.0");
		repo.git("push", "-q", "origin", "refs/tags/v1.0.0");
		const head = repo.git("rev-parse", "HEAD").trim();

		const result = checkTarget(repo.remote, head, repo.work);

		expect(result.status).toBe(0);
		expect(result.stdout).toContain("is v1.0.0");
	});

	it("refuses a commit that is not the newest release", () => {
		const repo = repository();
		repo.git("tag", "-a", "v1.0.0", "-m", "v1.0.0");
		repo.git("push", "-q", "origin", "refs/tags/v1.0.0");
		const released = repo.git("rev-parse", "HEAD").trim();
		repo.git("commit", "-q", "--allow-empty", "-m", "chore: after the release");
		const other = repo.git("rev-parse", "HEAD").trim();

		const result = checkTarget(repo.remote, other, repo.work);

		expect(result.status).toBe(1);
		expect(result.stderr).toContain("is not the newest release");
		expect(result.stderr).toContain(`v1.0.0 is ${released.slice(0, 7)}`);
	});

	// Lexical order would pick v1.9.0 over v1.10.0 and refuse the real release.
	it("uses version order to pick the newest tag", () => {
		const repo = repository("1.10.0");
		repo.git("tag", "-a", "v1.9.0", "-m", "v1.9.0");
		repo.git("push", "-q", "origin", "refs/tags/v1.9.0");
		repo.git("commit", "-q", "--allow-empty", "-m", "feat: one more");
		repo.git("tag", "-a", "v1.10.0", "-m", "v1.10.0");
		repo.git("push", "-q", "origin", "refs/tags/v1.10.0");
		const newest = repo.git("rev-parse", "HEAD").trim();

		const result = checkTarget(repo.remote, newest, repo.work);

		expect(result.status).toBe(0);
		expect(result.stdout).toContain("is v1.10.0");
	});

	it("accepts a lightweight newest tag", () => {
		const repo = repository();
		repo.git("tag", "v1.0.0");
		repo.git("push", "-q", "origin", "refs/tags/v1.0.0");
		const head = repo.git("rev-parse", "HEAD").trim();

		expect(checkTarget(repo.remote, head, repo.work).status).toBe(0);
	});

	it("fails when the remote has no vX.Y.Z tag", () => {
		const repo = repository();
		const head = repo.git("rev-parse", "HEAD").trim();

		const result = checkTarget(repo.remote, head, repo.work);

		expect(result.status).toBe(2);
		expect(result.stderr).toContain("has no vX.Y.Z release tag");
	});

	it("rejects a target that is not a commit", () => {
		const repo = repository();

		const result = checkTarget(repo.remote, "main", repo.work);

		expect(result.status).toBe(2);
		expect(result.stderr).toContain("not a 40-character commit");
	});

	it("accepts an upper case target", () => {
		const repo = repository();
		repo.git("tag", "-a", "v1.0.0", "-m", "v1.0.0");
		repo.git("push", "-q", "origin", "refs/tags/v1.0.0");
		const head = repo.git("rev-parse", "HEAD").trim();

		expect(checkTarget(repo.remote, head.toUpperCase(), repo.work).status).toBe(0);
	});

	// A prerelease is not a release; it must not satisfy the newest-release check.
	it("refuses when only a prerelease tag exists", () => {
		const repo = repository();
		repo.git("tag", "-a", "v2.0.0-beta.1", "-m", "v2.0.0-beta.1");
		repo.git("push", "-q", "origin", "refs/tags/v2.0.0-beta.1");
		const head = repo.git("rev-parse", "HEAD").trim();

		const result = checkTarget(repo.remote, head, repo.work);

		expect(result.status).toBe(2);
		expect(result.stderr).toContain("has no vX.Y.Z release tag");
	});

	// A stray tag cannot be the release target: the tag's commit must have a
	// package.json whose version is the tag.
	it("refuses a tag whose commit does not match the tag version", () => {
		const repo = repository();
		// The repository's own package.json is pretty-printed, so the version must
		// be read from that shape and not only from one-line JSON.
		writeFileSync(
			join(repo.work, "package.json"),
			`${JSON.stringify({ name: "release-tag-test", version: "1.0.0" }, null, "\t")}\n`,
		);
		repo.git("commit", "-q", "-am", "pretty-print package.json");
		repo.git("tag", "v1.0.1");
		repo.git("push", "-q", "origin", "refs/tags/v1.0.1");
		const head = repo.git("rev-parse", "HEAD").trim();

		const result = checkTarget(repo.remote, head, repo.work);

		expect(result.status).toBe(1);
		expect(result.stderr).toContain("version-mismatch: ");
		expect(result.stderr).toContain("has package.json version '1.0.0', not 1.0.1");
		expect(result.stderr).not.toContain("no-package-json");
	});

	it("refuses a tag whose commit has no package.json", () => {
		const repo = repository();
		repo.git("rm", "-q", "package.json");
		repo.git("commit", "-q", "-m", "remove package.json");
		const head = repo.git("rev-parse", "HEAD").trim();
		repo.git("tag", "-a", "v1.0.0", "-m", "v1.0.0");
		repo.git("push", "-q", "origin", "refs/tags/v1.0.0");

		const result = checkTarget(repo.remote, head, repo.work);

		expect(result.status).toBe(1);
		expect(result.stderr).toContain("no-package-json: ");
		expect(result.stderr).not.toContain("version-mismatch");
	});

	// A partial clone can hold the commit but miss the package.json blob; that
	// is a missing object, not a missing file.
	it("names a missing package.json object", () => {
		const repo = repository();
		repo.git("tag", "-a", "v1.0.0", "-m", "v1.0.0");
		repo.git("push", "-q", "origin", "refs/tags/v1.0.0");
		const head = repo.git("rev-parse", "HEAD").trim();
		const blob = repo.git("rev-parse", `${head}:package.json`).trim();
		removeObject(repo.work, blob);
		const result = checkTarget(repo.remote, head, repo.work);
		expect(result.status).toBe(1);
		expect(result.stderr).toContain("package-json-missing: ");
		expect(result.stderr).toContain("has no package.json object");
		expect(result.stderr).not.toContain("no-package-json");
	});

	// A partial clone can hold the commit but miss the tree object; that is a
	// missing object, not a missing path.
	it("names a missing tree", () => {
		const repo = repository();
		repo.git("tag", "-a", "v1.0.0", "-m", "v1.0.0");
		repo.git("push", "-q", "origin", "refs/tags/v1.0.0");
		const head = repo.git("rev-parse", "HEAD").trim();
		const tree = repo.git("rev-parse", `${head}^{tree}`).trim();
		removeObject(repo.work, tree);
		const result = checkTarget(repo.remote, head, repo.work);
		expect(result.status).toBe(1);
		expect(result.stderr).toContain("package-json-missing: ");
		expect(result.stderr).toContain("has no package.json object");
		expect(result.stderr).not.toContain("no-package-json");
	});

	// An empty version is not a mismatch: the file has no version at all, and the
	// message must not report a version of ''.
	it("refuses a tag whose package.json has no version", () => {
		const repo = repository();
		writeFileSync(join(repo.work, "package.json"), `${JSON.stringify({ name: "release-tag-test" })}\n`);
		repo.git("commit", "-q", "-am", "remove the version");
		repo.git("tag", "-a", "v1.0.0", "-m", "v1.0.0");
		repo.git("push", "-q", "origin", "refs/tags/v1.0.0");
		const head = repo.git("rev-parse", "HEAD").trim();

		const result = checkTarget(repo.remote, head, repo.work);

		expect(result.status).toBe(1);
		expect(result.stderr).toContain("no-version: ");
		expect(result.stderr).toContain("has a package.json with no version");
		expect(result.stderr).not.toContain("version-mismatch");
	});

	// A stub git on PATH that refuses `fetch` and leaves a marker file when it is
	// asked, so a test can tell a skipped fetch from one that never ran.
	function stubGitEnv() {
		const realGit = execFileSync("bash", ["-c", "command -v git"], { encoding: "utf8" }).trim();
		const dir = mkdtempSync(join(tmpdir(), "git-stub-"));
		const log = join(dir, "fetch.log");
		writeFileSync(
			join(dir, "git"),
			[
				"#!/usr/bin/env bash",
				"if [ \"$1\" = fetch ]; then",
				"\ttouch \"$STUB_LOG\"",
				"\techo 'stub: no network' >&2",
				"\texit 1",
				"fi",
				"exec \"$REAL_GIT\" \"$@\"",
				"",
			].join("\n"),
			{ mode: 0o755 },
		);
		const env = {
			...process.env,
			PATH: `${dir}${delimiter}${process.env.PATH ?? ""}`,
			REAL_GIT: realGit,
			STUB_LOG: log,
		};
		return { env, log };
	}

	// A clone with no objects must fetch the tag, and a network fault there has
	// to name the fetch rather than the version.
	it("names a failed tag fetch", () => {
		const repo = repository();
		repo.git("tag", "-a", "v1.0.0", "-m", "v1.0.0");
		repo.git("push", "-q", "origin", "refs/tags/v1.0.0");
		const head = repo.git("rev-parse", "HEAD").trim();
		const empty = mkdtempSync(join(tmpdir(), "release-tag-empty-"));
		execFileSync("git", ["init", "-q", empty]);
		const { env } = stubGitEnv();

		const result = checkTarget(repo.remote, head, empty, env);

		expect(result.status).toBe(2);
		expect(result.stderr).toContain("fetch-failed: ");
		expect(result.stderr).toContain("cannot get tag v1.0.0 from");
		expect(result.stderr).not.toContain("version-mismatch");
	});

	// The commit is already here, so a broken network must not refuse the tag.
	it("does not fetch a tag whose commit is already in the clone", () => {
		const repo = repository();
		repo.git("tag", "-a", "v1.0.0", "-m", "v1.0.0");
		repo.git("push", "-q", "origin", "refs/tags/v1.0.0");
		const head = repo.git("rev-parse", "HEAD").trim();
		const { env, log } = stubGitEnv();

		const result = checkTarget(repo.remote, head, repo.work, env);

		expect(result.status).toBe(0);
		expect(result.stdout).toContain("is v1.0.0");
		expect(existsSync(log)).toBe(false);
	});
});
