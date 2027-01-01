#!/usr/bin/env node
/**
 * Is the code getting easier to change? One row a release, by kind, never one score, in a small file the cockpit can draw.
 * It works a row out from git for every release that has none yet, so nobody feeds it and a lost file comes back by itself.
 *
 *   node tools/coach/health.mts <file.json> [--from <first release>] [--at origin/main]
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { complaints } from '../types/check.mjs';
import { all, away, crossed, laid, LINE, paired, pile } from './ratchet.mjs';

const git = (...a          ) => execFileSync('git', a, { encoding: 'utf8', maxBuffer: 256e6 }).trim();
const [file, ...argv] = process.argv.slice(2), flag = (n        , or = '') => (argv.includes(n) ? argv[argv.indexOf(n) + 1] : or);

/** Coach reads no JavaScript, so what the switch itself moved can't be told. */
const wasTyped = (sha        ) => git('ls-tree', '--name-only', sha, 'tsconfig.json') !== '' || null;
/** What stands in the files at one release, and what that release moved. */
async function row(sha        , before        ) {
  const [dir, old] = [laid(sha), laid(before)];
  try {
    const [found, was] = await Promise.all([all(dir, true), all(old, false)]);
    const types                         = {};
    for (const { file } of await complaints(dir)) { const p = file.split('/'), k = p[0] === 'src' && p.length > 2 ? `src/${p[1]}` : p.length > 1 ? p[0] : 'the pages'; types[k] = (types[k] ?? 0) + 1; }
    const kinds                         = {};
    for (const f of found) { const k = f.rule_id.split('.').pop() ; kinds[k] = (kinds[k] ?? 0) + 1; }
    const hard = (mine         ) => { // the app, and apart from it the tools and tests
      const n = found.filter((f) => f.rule_id.endsWith('cognitive_complexity') && f.path.startsWith('src/') === mine).map((f) => Number(/=(\d+)/.exec(f.evidence ?? '')?.[1] ?? 0));
      return { from15: n.length, over30: n.filter((s) => s > LINE).length, hardest: Math.max(0, ...n) };
    };
    const moved = pile(paired(was, found));
    return {
      release: sha.slice(0, 8), at: git('show', '-s', '--format=%cI', sha),
      hardToFollow: { app: hard(true), toolsAndTests: hard(false) },
      thisRelease: wasTyped(before) && { harder: moved.knots.filter((k) => k.now > k.was && k.was).length, newlyHard: moved.knots.filter((k) => !k.was).length, easier: moved.knots.filter((k) => k.now < k.was).length },
      foldersCrossed: existsSync(join(dir, 'tools/coach/layers.json')) ? crossed(found).length : null, findings: kinds, typeErrors: types,
    };
  } finally { away(dir); away(old); }
}

const rows                                    = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : [];
const from = flag('--from') || rows.at(-1)?.release;
if (!from) throw new Error('say which release to start from: --from <sha>');
const known = new Set(rows.map((r) => r.release)), todo = [git('rev-parse', from), ...git('rev-list', '--first-parent', '--reverse', `${from}..${flag('--at', 'origin/main')}`).split('\n').filter(Boolean)];
for (const sha of todo) {
  if (known.has(sha.slice(0, 8))) continue;
  rows.push(await row(sha, `${sha}^`));
  writeFileSync(file, `[\n${rows.map((r) => JSON.stringify(r)).join(',\n')}\n]\n`);
}
