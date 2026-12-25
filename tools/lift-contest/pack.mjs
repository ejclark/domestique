#!/usr/bin/env node
/**
 * What a fresh reader gets of one entry: strips of up to three pictures, each 504 px wide (the laptop's screen from two
 * metres), and beside each strip what was said and done up to its last picture. Nothing in it names the entry or a phase.
 *
 *   node tools/lift-contest/pack.mjs <shots: voice/ phone/ getting/ seasoned/> <out>
 */
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [shots, out] = process.argv.slice(2);
/** Strip, run, pictures, width of each. run on: the strips of the whole workout follow each other. */
const STRIPS = [
  ['01', 'voice', ['01a', '01b', '01c']], ['01b', 'voice', ['02a', '02b', '02c']], ['02', 'voice', ['03a', '03b', '03c']], ['03', 'voice', ['04a', '04b', '04c']],
  ['04', 'voice', ['05a', '05b', '05c']], ['05', 'voice', ['06a', '06b', '06c']], ['06', 'voice', ['07a', '07b', '07c']], ['07', 'voice', ['08a', '08b', '08c']],
  ['07b', 'voice', ['09a', '09b', '09c']], ['08', 'voice', ['10a', '10b', '10c']], ['09', 'voice', ['11a', '11b', '11c']], ['10', 'voice', ['12a', '12b', '12c']],
  ['11', 'voice', ['13a', '13b', '13c']], ['12', 'phone', ['01b', '03c', '05b'], 260], ['13', 'getting', ['01b', '03c', '05b']], ['14', 'seasoned', ['01b', '03c', '05b']], ['14b', 'seasoned', ['08c']],
];
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const walks = {};
const walk = (run) => (walks[run] ??= JSON.parse(readFileSync(join(shots, run, 'walk.json'), 'utf8')));
/** Everything said and done, in order: [seconds, line]. */
const lines = (run) => [
  ...walk(run).says.map((x) => [x.from / 1000, `The coach says: "${x.text}"`]),
  ...walk(run).did.map((x) => [x.t, `The lifter ${x.what}`]),
].sort((a, b) => a[0] - b[0]);

if (existsSync(out)) for (const [n] of STRIPS) for (const e of ['png', 'txt']) rmSync(join(out, `${n}.${e}`), { force: true });
mkdirSync(join(out, 'full'), { recursive: true });
let end = 0;
for (const [name, run, pics, w = 504] of STRIPS) {
  if (!existsSync(join(shots, run, 'walk.json'))) continue;
  const { frames } = walk(run);
  const have = pics.filter((p) => frames[p] && existsSync(join(shots, run, `${p}.png`)));
  if (!have.length) continue;
  const args = have.flatMap((p, k) => {
    copyFileSync(join(shots, run, `${p}.png`), join(out, 'full', `${name}-${'ABC'[k]}.png`));
    return ['(', join(shots, run, `${p}.png`), '-filter', 'Lanczos', '-resize', `${w}x`, '-background', '#888888', '-fill', 'black', '-pointsize', '18', '-gravity', 'north', '-splice', '0x26', '-annotate', '+0+3', `${'ABC'[k]}   ${mmss(frames[p].t)}`, ')'];
  });
  execFileSync('convert', [...args, '-bordercolor', '#888888', '-border', '3x3', '-gravity', 'north', '+append', join(out, `${name}.png`)]);
  const at = have.map((p) => frames[p].t);
  const follows = run === 'voice';
  const from = follows ? end : 0;
  const mine = lines(run).filter(([t]) => (follows ? t >= from && t <= at.at(-1) : at.some((a) => t <= a && t > a - 10)));
  if (follows) end = at.at(-1) + 1e-6;
  const rel = (t) => { const d = Math.round(t - at[0]); return d === 0 ? 'at A' : d < 0 ? `${-d} s before A` : `${d} s after A`; };
  writeFileSync(join(out, `${name}.txt`), [
    `Pictures: ${have.map((p, k) => `${'ABC'[k]} at ${mmss(frames[p].t)}`).join(', ')} into the workout.`,
    follows ? 'Said and done since the pictures before these:' : 'Said and done in the ten seconds before each picture:',
    ...(mine.length ? mine.map(([t, x]) => `- ${rel(t)}: ${x}`) : ['- nothing']), ''].join('\n'));
}
console.log(out);
