#!/usr/bin/env node
/**
 * Prepares a StencilJS tenant build for deploy, and refuses one that cannot be served.
 *
 * Every tenant repository (axa, axagroup, chanel, admo, bayer, cplus, sncf) needs the same two
 * things after `stencil build`, and used to carry its own copy of this script to get them. The
 * copies drift: a pattern retired from the CDN in one repo keeps shipping from another. So the
 * check lives here, in the package they all already depend on, and their `postbuild` is a bin
 * call.
 *
 * 1. Rewrite `www/index.html`. The pages are developed against a second Stencil dev server, so
 *    `src/index.html` loads `http://localhost:3333/build/buzzcasting-app.esm.js` - the convention
 *    every tenant shares. A built `www/` keeps that URL verbatim, so shipping it as-is means every
 *    device asks a host that only exists on a developer's machine. Stencil has no conditional HTML
 *    and rewriting the source would break `npm start`, so the rewrite happens on the output: dev
 *    keeps working, production gets the per-tenant storage path the presentation blade uses.
 *
 * 2. Refuse a page that still points at a dead app bundle - the dev URL, the retired
 *    `cdn.buzzcasting.net/components/...` packages, the dead animate.css path. Scoped to the app
 *    bundle on purpose: a page may legitimately point somewhere else on localhost.
 *
 * 3. Refuse a build the deploy cannot publish. touchflows-deploy publishes the project and
 *    symlinks `current/dist/<slug>` at `storage/app/public/customers/<slug>`; the presentation
 *    blade then requests `/storage/customers/<slug>/<slug>.esm.js`, with <slug> taken from the
 *    tenant host (`axa`, `axagroup`). Stencil's `dist` target already names the entry after the
 *    namespace, so nothing is renamed on the way out - the one thing the build must get right is
 *    that `dist/<slug>/<slug>.esm.js` exists.
 *
 * Tenants built with only a `www` output target (ksa-moh, aramco) have no `dist/<slug>` to check,
 * so they pass `--www <slug>`: the same page rewrite and dead-reference guard, then the bundle
 * check asserts `www/build/<slug>.esm.js` exists and that no page loads another tenant's
 * `/build/<other>.esm.js`. That one is not hypothetical: ksa-moh's page named
 * `/build/axagroup.esm.js` while its own build wrote `/build/ksa-moh.esm.js`, so the widget 404s
 * on a correctly built site.
 *
 * Usage: `buzzcasting-production-assets` in a tenant repo after `stencil build` (cwd = repo root),
 * or `buzzcasting-production-assets --www <slug>` in a www-only tenant.
 * Exit: 0 ready to publish, 1 something would 404 once deployed.
 */
import { readdirSync, readFileSync, realpathSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const WWW = "www";
const DIST = "dist";
const DEV = "http://localhost:3333/build/buzzcasting-app.";
const PROD = "/storage/buzzcasting/buzzcasting-app.";

/** Anything that would ship a dead or local-only reference to the app bundle. */
export const FORBIDDEN = [
	"localhost:3333/build/buzzcasting-app",
	"cdn.buzzcasting.net/components/buzzcasting",
	"cdn.buzzcasting.net/buzzcasting/app",
	"cdn.buzzcasting.net/components/app/test/",
	"cdn.buzzcasting.net/components/common/test/",
	"cdn.buzzcasting.net/components/presentation/test/",
	"cdn.buzzcasting.net/components/animate.css",
];

function isFile(path) {
	try {
		return statSync(path).isFile();
	} catch {
		return false;
	}
}

function htmlFiles(dir, out = []) {
	for (const entry of readdirSync(dir)) {
		const path = join(dir, entry);
		if (statSync(path).isDirectory()) {
			htmlFiles(path, out);
		} else if (entry.endsWith(".html")) {
			out.push(path);
		}
	}
	return out;
}

/**
 * The directory the deploy publishes: `dist/<slug>/<slug>.esm.js`.
 *
 * Exactly one directory under `dist/` may hold an entry named after itself. Zero means the
 * lazy-loader output target changed shape and every embedded widget would 404; more than one is
 * ambiguous, so neither is published silently.
 */
export function findPublishableBundle(distDir = DIST) {
	let dirs = [];
	try {
		dirs = readdirSync(distDir).filter((entry) => statSync(join(distDir, entry)).isDirectory());
	} catch {
		return { bundles: [], dirs: [] };
	}

	const bundles = dirs.filter((dir) => {
		try {
			return statSync(join(distDir, dir, `${dir}.esm.js`)).isFile();
		} catch {
			return false;
		}
	});

	return { bundles, dirs };
}

/**
 * Run the postbuild over a repository.
 *
 * Never throws for an ordinary "this build is not publishable" outcome: it reports and returns a
 * non-zero exit code, so a failing build reads as a build failure rather than a crash.
 */
export function productionAssets({
	cwd = process.cwd(),
	log = console.log,
	error = console.error,
	bundle = "dist",
	slug,
} = {}) {
	let failures = 0;

	if (bundle === "www" && !slug) {
		error("production-assets: --www needs the tenant slug, e.g. `buzzcasting-production-assets --www ksa-moh`");
		return { exitCode: 1, rewritten: 0, files: 0 };
	}

	let files = [];
	try {
		files = htmlFiles(join(cwd, WWW));
	} catch {
		files = [];
	}

	if (files.length === 0) {
		error(`production-assets: no HTML under ${WWW}/ - run stencil build first`);
		return { exitCode: 1, rewritten: 0, files: 0 };
	}

	let rewritten = 0;
	for (const file of files) {
		const before = readFileSync(file, "utf8");
		const after = before.split(DEV).join(PROD);
		if (after !== before) {
			writeFileSync(file, after);
			rewritten++;
		}

		for (const bad of FORBIDDEN) {
			if (after.includes(bad)) {
				error(`production-assets: ${file} still references ${bad}`);
				failures++;
			}
		}
	}

	if (bundle === "www") {
		const entry = `${slug}.esm.js`;
		const expected = join(cwd, WWW, "build", entry);

		if (!isFile(expected)) {
			error(`production-assets: expected ${WWW}/build/${entry} - run stencil build first`);
			failures++;
		} else {
			log(`production-assets: publishable bundle ${WWW}/build/${entry}`);
		}

		// Stencil injects its own loader for the tenant entry, but a page may also name the
		// bundle by hand. A page that loads another tenant's file finds nothing under this
		// www/build/ and the widget never boots, so any other name is a deploy failure.
		for (const file of files) {
			for (const [, ref] of readFileSync(file, "utf8").matchAll(/\/build\/([\w.-]+\.esm\.js)/g)) {
				if (ref !== entry) {
					error(`production-assets: ${file} loads /build/${ref}, not this tenant's /build/${entry}`);
					failures++;
				}
			}
		}
	} else {
		const { bundles, dirs } = findPublishableBundle(join(cwd, DIST));
		if (bundles.length !== 1) {
			error(
				`production-assets: expected exactly one ${DIST}/<slug>/<slug>.esm.js, found ${bundles.length}${
					dirs.length ? ` (directories: ${dirs.join(", ")})` : ` (no ${DIST}/ - run stencil build first)`}`,
			);
			failures++;
		} else {
			log(
				`production-assets: publishable bundle ${DIST}/${bundles[0]}/${bundles[0]}.esm.js -> /storage/customers/${bundles[0]}/`,
			);
		}
	}

	log(`production-assets: ${rewritten}/${files.length} file(s) rewritten to ${PROD}...`);

	return { exitCode: failures === 0 ? 0 : 1, rewritten, files: files.length };
}

/**
 * Was this file run, or just imported for its tests?
 *
 * `node_modules/.bin` shims (and pnpm's store links) reach the script through a symlink, so the
 * argv path and `import.meta.url` differ textually while naming the same file. Comparing them
 * directly made the bin a silent no-op when a tenant's `postbuild` called it - a guard that
 * passes without checking anything, which is worse than one that fails.
 */
function invokedDirectly() {
	if (process.argv[1] === undefined) {
		return false;
	}
	try {
		return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
	} catch {
		return false;
	}
}

if (invokedDirectly()) {
	const args = process.argv.slice(2);
	const bundle = args[0] === "--www" ? "www" : "dist";
	process.exit(productionAssets({ bundle, slug: bundle === "www" ? args[1] : undefined }).exitCode);
}
