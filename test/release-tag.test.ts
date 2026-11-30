import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const script = join(__dirname, "..", "scripts", "push-release-tag.sh");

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
	});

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
});
