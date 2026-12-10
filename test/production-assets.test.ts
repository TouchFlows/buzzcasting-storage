import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

// The bin is plain ESM so it runs from a published package without a build step.
// @ts-expect-error - no type declarations for the bin script
import { findPublishableBundle, FORBIDDEN, productionAssets } from "../bin/production-assets.mjs";

const roots: string[] = [];

/** A repo checkout with the two directories the postbuild reads. */
function makeRepo({ html, bundle = true }: { html: string; bundle?: boolean }) {
	const root = mkdtempSync(join(tmpdir(), "production-assets-"));
	roots.push(root);
	mkdirSync(join(root, "www"), { recursive: true });
	writeFileSync(join(root, "www", "index.html"), html);
	mkdirSync(join(root, "dist", "esm"), { recursive: true });
	if (bundle) {
		mkdirSync(join(root, "dist", "axa"), { recursive: true });
		writeFileSync(join(root, "dist", "axa", "axa.esm.js"), "export{}");
		writeFileSync(join(root, "dist", "axa", "p-abc123.entry.js"), "export{}");
	}
	return root;
}

/** A www-only tenant (ksa-moh, aramco): no dist target, bundle under www/build/. */
function makeWwwRepo({ html, bundle = true }: { html: string; bundle?: boolean }) {
	const root = mkdtempSync(join(tmpdir(), "production-assets-www-"));
	roots.push(root);
	mkdirSync(join(root, "www", "build"), { recursive: true });
	writeFileSync(join(root, "www", "index.html"), html);
	if (bundle) {
		writeFileSync(join(root, "www", "build", "ksa-moh.esm.js"), "export{}");
	}
	return root;
}

function run(root: string) {
	const log = vi.fn();
	const error = vi.fn();
	const result = productionAssets({ cwd: root, log, error });
	return { ...result, logged: log.mock.calls.flat().join("\n"), errors: error.mock.calls.flat().join("\n") };
}

function runWww(root: string, slug: string | undefined) {
	const log = vi.fn();
	const error = vi.fn();
	const result = productionAssets({ cwd: root, log, error, bundle: "www", slug });
	return { ...result, logged: log.mock.calls.flat().join("\n"), errors: error.mock.calls.flat().join("\n") };
}

afterEach(() => {
	for (const root of roots.splice(0)) {
		rmSync(root, { recursive: true, force: true });
	}
});

describe("productionAssets", () => {
	it("points the built page at the deployed app bundle and reports what it published", () => {
		const root = makeRepo({
			html: "<script type=\"module\" src=\"http://localhost:3333/build/buzzcasting-app.esm.js\"></script>",
		});

		const result = run(root);

		expect(result.exitCode).toBe(0);
		expect(readFileSync(join(root, "www", "index.html"), "utf8")).toContain(
			"src=\"/storage/buzzcasting/buzzcasting-app.esm.js\"",
		);
		expect(result.logged).toContain("dist/axa/axa.esm.js -> /storage/customers/axa/");
	});

	it("is idempotent: a second run rewrites nothing", () => {
		const root = makeRepo({
			html: "<link rel=\"stylesheet\" href=\"http://localhost:3333/build/buzzcasting-app.css\">",
		});

		expect(run(root).rewritten).toBe(1);
		const second = run(root);
		expect(second.rewritten).toBe(0);
		expect(second.exitCode).toBe(0);
	});

	it("leaves an unrelated localhost URL alone", () => {
		const root = makeRepo({ html: "<a href=\"http://localhost:4000/other\">local</a>" });

		const result = run(root);

		expect(result.exitCode).toBe(0);
		expect(readFileSync(join(root, "www", "index.html"), "utf8")).toContain("http://localhost:4000/other");
	});

	it.each(FORBIDDEN)("fails when the page would ship %s", (pattern: string) => {
		const root = makeRepo({ html: `<script src="${pattern.includes("://") ? pattern : `https://${pattern}`}"></script>` });

		const result = run(root);

		expect(result.exitCode).toBe(1);
		expect(result.errors).toContain("still references");
	});

	it("fails when the deploy would have nothing to publish", () => {
		const root = makeRepo({ html: "<html></html>", bundle: false });

		const result = run(root);

		expect(result.exitCode).toBe(1);
		expect(result.errors).toContain("expected exactly one dist/<slug>/<slug>.esm.js, found 0");
	});

	it("www mode passes when the built page loads its own tenant bundle", () => {
		const root = makeWwwRepo({ html: "<script type=\"module\" src=\"/build/ksa-moh.esm.js\"></script>" });

		const result = runWww(root, "ksa-moh");

		expect(result.exitCode).toBe(0);
		expect(result.logged).toContain("publishable bundle www/build/ksa-moh.esm.js");
	});

	it("www mode still rewrites the dev app URL", () => {
		const root = makeWwwRepo({
			html: "<script type=\"module\" src=\"http://localhost:3333/build/buzzcasting-app.esm.js\"></script>",
		});

		expect(runWww(root, "ksa-moh").rewritten).toBe(1);
	});

	it("www mode fails when the page loads another tenant's bundle", () => {
		const root = makeWwwRepo({ html: "<script type=\"module\" src=\"/build/axagroup.esm.js\"></script>" });

		const result = runWww(root, "ksa-moh");

		expect(result.exitCode).toBe(1);
		expect(result.errors).toContain("loads /build/axagroup.esm.js");
	});

	it("www mode fails when the tenant bundle was not built", () => {
		const root = makeWwwRepo({ html: "<html></html>", bundle: false });

		const result = runWww(root, "ksa-moh");

		expect(result.exitCode).toBe(1);
		expect(result.errors).toContain("expected www/build/ksa-moh.esm.js");
	});

	it("www mode refuses to guess the tenant slug", () => {
		const root = makeWwwRepo({ html: "<html></html>" });

		const result = runWww(root, undefined);

		expect(result.exitCode).toBe(1);
		expect(result.errors).toContain("--www needs the tenant slug");
	});

	it("fails when the page is missing, rather than passing an empty scan", () => {
		const root = makeRepo({ html: "<html></html>" });
		rmSync(join(root, "www"), { recursive: true, force: true });

		const result = run(root);

		expect(result.exitCode).toBe(1);
		expect(result.errors).toContain("no HTML under www/");
	});
});

describe("findPublishableBundle", () => {
	it("finds the directory whose entry is named after it", () => {
		const root = makeRepo({ html: "<html></html>" });

		const { bundles } = findPublishableBundle(join(root, "dist"));

		expect(bundles).toEqual(["axa"]);
	});

	it("returns nothing when dist/ is absent", () => {
		expect(findPublishableBundle(join(tmpdir(), "does-not-exist-production-assets"))).toEqual({
			bundles: [],
			dirs: [],
		});
	});
});

describe("the bin, run the way a tenant's postbuild runs it", () => {
	const bin = join(import.meta.dirname, "..", "bin", "production-assets.mjs");

	it("reports and exits non-zero from a real process", () => {
		const root = makeRepo({ html: "<html></html>", bundle: false });

		const run1 = spawnSync(process.execPath, [bin], { cwd: root, encoding: "utf8" });

		expect(run1.status).toBe(1);
		expect(run1.stderr).toContain("expected exactly one dist/<slug>/<slug>.esm.js");
	});

	it("takes www mode and the tenant slug from argv", () => {
		const root = makeWwwRepo({ html: "<script type=\"module\" src=\"/build/ksa-moh.esm.js\"></script>" });

		const run1 = spawnSync(process.execPath, [bin, "--www", "ksa-moh"], { cwd: root, encoding: "utf8" });

		expect(run1.status).toBe(0);
		expect(run1.stdout).toContain("publishable bundle www/build/ksa-moh.esm.js");
	});

	it("still runs when reached through a symlink, as node_modules/.bin does", () => {
		const root = makeRepo({ html: "<html></html>" });
		const link = join(root, "bin-link.mjs");
		symlinkSync(bin, link);

		const run1 = spawnSync(process.execPath, [link], { cwd: root, encoding: "utf8" });

		expect(run1.status).toBe(0);
		expect(run1.stdout).toContain("publishable bundle dist/axa/axa.esm.js");
	});
});
