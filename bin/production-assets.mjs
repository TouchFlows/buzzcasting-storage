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
 * Usage: `buzzcasting-production-assets` in a tenant repo after `stencil build` (cwd = repo root).
 * Exit: 0 ready to publish, 1 something would 404 once deployed.
 */
import { readdirSync, readFileSync, realpathSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const WWW = 'www'
const DIST = 'dist'
const DEV = 'http://localhost:3333/build/buzzcasting-app.'
const PROD = '/storage/buzzcasting/buzzcasting-app.'

/** Anything that would ship a dead or local-only reference to the app bundle. */
export const FORBIDDEN = [
	'localhost:3333/build/buzzcasting-app',
	'cdn.buzzcasting.net/components/buzzcasting',
	'cdn.buzzcasting.net/buzzcasting/app',
	'cdn.buzzcasting.net/components/app/test/',
	'cdn.buzzcasting.net/components/common/test/',
	'cdn.buzzcasting.net/components/presentation/test/',
	'cdn.buzzcasting.net/components/animate.css',
]

function htmlFiles(dir, out = []) {
	for (const entry of readdirSync(dir)) {
		const path = join(dir, entry)
		if (statSync(path).isDirectory()) htmlFiles(path, out)
		else if (entry.endsWith('.html')) out.push(path)
	}
	return out
}

/**
 * The directory the deploy publishes: `dist/<slug>/<slug>.esm.js`.
 *
 * Exactly one directory under `dist/` may hold an entry named after itself. Zero means the
 * lazy-loader output target changed shape and every embedded widget would 404; more than one is
 * ambiguous, so neither is published silently.
 */
export function findPublishableBundle(distDir = DIST) {
	let dirs = []
	try {
		dirs = readdirSync(distDir).filter((entry) => statSync(join(distDir, entry)).isDirectory())
	} catch {
		return { bundles: [], dirs: [] }
	}

	const bundles = dirs.filter((dir) => {
		try {
			return statSync(join(distDir, dir, `${dir}.esm.js`)).isFile()
		} catch {
			return false
		}
	})

	return { bundles, dirs }
}

/**
 * Run the postbuild over a repository.
 *
 * Never throws for an ordinary "this build is not publishable" outcome: it reports and returns a
 * non-zero exit code, so a failing build reads as a build failure rather than a crash.
 */
export function productionAssets({ cwd = process.cwd(), log = console.log, error = console.error } = {}) {
	let failures = 0

	let files = []
	try {
		files = htmlFiles(join(cwd, WWW))
	} catch {
		files = []
	}

	if (files.length === 0) {
		error(`production-assets: no HTML under ${WWW}/ - run stencil build first`)
		return { exitCode: 1, rewritten: 0, files: 0 }
	}

	let rewritten = 0
	for (const file of files) {
		const before = readFileSync(file, 'utf8')
		const after = before.split(DEV).join(PROD)
		if (after !== before) {
			writeFileSync(file, after)
			rewritten++
		}

		for (const bad of FORBIDDEN) {
			if (after.includes(bad)) {
				error(`production-assets: ${file} still references ${bad}`)
				failures++
			}
		}
	}

	const { bundles, dirs } = findPublishableBundle(join(cwd, DIST))
	if (bundles.length !== 1) {
		error(
			`production-assets: expected exactly one ${DIST}/<slug>/<slug>.esm.js, found ${bundles.length}` +
				(dirs.length ? ` (directories: ${dirs.join(', ')})` : ` (no ${DIST}/ - run stencil build first)`),
		)
		failures++
	} else {
		log(
			`production-assets: publishable bundle ${DIST}/${bundles[0]}/${bundles[0]}.esm.js -> /storage/customers/${bundles[0]}/`,
		)
	}

	log(`production-assets: ${rewritten}/${files.length} file(s) rewritten to ${PROD}...`)

	return { exitCode: failures === 0 ? 0 : 1, rewritten, files: files.length }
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
	if (process.argv[1] === undefined) return false
	try {
		return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))
	} catch {
		return false
	}
}

if (invokedDirectly()) {
	process.exit(productionAssets().exitCode)
}
