#!/usr/bin/env node
/**
 * Does the 3D lifter stand sooner in this commit than in another, as a slow phone gets both? Built by the release's own script and opened in turns on one machine, about 20 s a visit:
 *   node tools/look/ask.mts run tools/lifter3d/two.mts <the other commit, whole> [4]
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { released, visit } from './phone.mts';

const [other, times = '4'] = process.argv.slice(2), was = join(mkdtempSync(join(tmpdir(), 'was-')), 'repo');
execFileSync('git', ['fetch', '--depth', '1', 'origin', other]); execFileSync('git', ['worktree', 'add', '--detach', was, other]);
const roots = { was: released(was), now: released() }, all: Record<string, number[]> = { was: [], now: [] };
for (let i = 0; i < +times; i++) for (const k of i % 2 ? ['now', 'was'] : ['was', 'now']) {
  const r = await visit({ root: roots[k], day: '', change: true }); all[k].push(r.there ?? NaN);
  console.log(k, JSON.stringify({ page: r.page, tap: r.tap, there: r.there, longest: r.longest, kb: r.kb }));
}
for (const k in all) console.log(k, 'mean', Math.round(all[k].reduce((a, b) => a + b, 0) / all[k].length), all[k].join(' '));
process.exit(0);
