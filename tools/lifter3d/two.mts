#!/usr/bin/env node
/** Scratch: does he stand sooner in this commit than in another, as a phone gets both? node tools/lifter3d/two.mts <other commit> [times] */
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
const src = await visit({ day: '', change: true }); console.log('source', src.there, 'drew', src.drew);
process.exit(0);
