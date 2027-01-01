#!/usr/bin/env node
/**
 * The browser run on the app as it goes out: built and bundled by the release's own script, never the source files. The gate runs this (ADR 0131); by hand, on GitHub:
 *   node tools/look/ask.mts run tools/e2e/as-released.mts [--part 1/4] [--only "a whole lift"]
 * From page to page it goes by a link, never by the address: there GitHub's Chrome may never answer (run.mts go). And files may be kept for ten minutes, as Pages says.
 * Our own scripts lie beside the bundle under their old names, as a phone never sees them, because some scenarios read the saved rides through them.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { served } from '../ts/js.mjs';
import { filesIn } from '../weight/slim.mjs';

const repo = fileURLToPath(new URL('../..', import.meta.url)), site = join(mkdtempSync(join(tmpdir(), 'as-released-')), 'site');
const built = spawnSync('bash', [join(repo, '.github/workflows/build-site.sh'), repo, site, 'a5'.repeat(20)], { encoding: 'utf8' });
if (built.status || /NOT bundled/.test(built.stderr)) { console.error(built.stderr); process.exit(1); }
for (const f of filesIn(join(repo, 'src'))) { const at = join(site, relative(repo, f)).replace(/ts$/, 'js'); if (/\.[jt]s$/.test(f) && !f.endsWith('.d.js') && !existsSync(at)) writeFileSync(at, served(f)); }
process.exit(spawnSync(process.execPath, [join(repo, 'tools/e2e/run.mjs'), '--require', '--root', site, ...process.argv.slice(2)], { stdio: 'inherit', env: { ...process.env, AS_RELEASED: '1' } }).status ?? 1);
