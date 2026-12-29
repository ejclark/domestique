#!/usr/bin/env node
/**
 * How soon the lifting page and its 3D lifter are there on a slow phone: this page against the page as it was at a commit, in turns on one machine,
 * since machines differ by more than any change does. Ask for it several times at once and compare inside each machine.
 *   node tools/look/ask.mjs run tools/rehearse/light-start.mjs --against <commit> [--rounds 5]
 * With --files the last visit also says what came over the line and when, and when the page stood still.
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { cpus, tmpdir } from 'node:os';
import { join } from 'node:path';
import { visit } from '../lifter3d/phone.mjs';

const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i < 0 ? d : process.argv[i + 1]; };
const here = process.cwd(), roots = { now: here }, against = arg('against', ''), rounds = Number(arg('rounds', 5));
if (/^[0-9a-f]{7,40}$/.test(against)) {
  const dir = mkdtempSync(join(tmpdir(), 'against-')), git = (...a) => execFileSync('git', a, { cwd: here, maxBuffer: 1 << 30 });
  try { git('cat-file', '-e', `${against}^{commit}`); } catch { git('fetch', '-q', '--depth=1', 'origin', against); }
  execFileSync('tar', ['-x', '-C', dir], { input: git('archive', against, 'strength.html', 'src', ':(glob)*.css'), maxBuffer: 1 << 30 });
  roots.against = dir;
}
const names = Object.keys(roots), got = Object.fromEntries(names.map((n) => [n, []]));
await visit({ net: 'slow', day: '', change: true, root: here }); // the machine warms up
for (let i = 0; i < rounds; i++) for (const n of i % 2 ? [...names].reverse() : names) {
  const r = await visit({ net: 'slow', day: '', change: true, root: roots[n] });
  got[n].push(r); console.log(JSON.stringify({ n, page: r.page, there: r.there, afterTap: r.afterTap, solidFrom: r.solidFrom, solidIn: r.solidIn, loadMs: r.loadMs, longest: r.longest, kb: r.kb, files: r.files }));
}
if (process.argv.includes('--files')) {
  process.env.FILES = '1';
  const r = await visit({ net: 'slow', day: '', change: true, root: here });
  console.log(`stands ${r.there}, page ${r.page}, tap ${r.tap}`);
  for (const [f, from, to, kb] of r.all) console.log(`file ${Math.round(from)} ${Math.round(to)} ${kb} ${f}`);
  for (const [at, ms] of r.still) console.log(`still ${Math.round(at)} ${Math.round(ms)}`);
}
const mean = (a) => Math.round(a.reduce((x, y) => x + y, 0) / a.length);
console.log(JSON.stringify({ cpu: cpus()[0].model, ...Object.fromEntries(names.map((n) => [n, { page: mean(got[n].map((r) => r.page)), stands: mean(got[n].map((r) => r.there)), least: Math.min(...got[n].map((r) => r.there)), most: Math.max(...got[n].map((r) => r.there)) }])) }));
process.exit(0);
