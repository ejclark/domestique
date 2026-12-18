#!/usr/bin/env node
/**
 * Command line for the replay harness: ride a simulated rider (or a saved
 * ride log) through the coach and print what it said and how it scored.
 *
 *   node tools/replay/run.mjs --persona fader --plan vo2
 *   node tools/replay/run.mjs --all --plan vo2 --quick
 *   node tools/replay/run.mjs --all --opts '{"cueGapMs":30000}'   # A/B against defaults
 *   node tools/replay/run.mjs --log ride.json --mode hr
 *
 * Flags: --persona, --all, --plan (steady|vo2|threshold), --mode (power|hr),
 * --quick, --opts JSON, --log file, --seconds, --seed, --json.
 */
import { readFileSync } from 'node:fs';
import { replay } from './replay.mjs';
import { PERSONAS } from './riders.mjs';

/** Parse "--key value" and bare "--flag" pairs. */
function args(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i].replace(/^--/, '');
    const v = argv[i + 1];
    if (v === undefined || v.startsWith('--')) out[k] = true;
    else (out[k] = v), i++;
  }
  return out;
}

const mmss = (ms) => `${String(Math.floor(ms / 60000)).padStart(2, '0')}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;

/** One persona's scores as a table row. */
const row = (name, s) =>
  [name.padEnd(8), s.perMin, s.busiestMinute, `${s.talkPct}%`, s.dropped, `${s.inBandPct}%`, s.nudges, s.nudgesWorkedPct ?? '-', `${s.silentOutSec}s`].map(String).map((c) => c.padStart(7)).join(' ');

const HEAD = ['rider', 'lines/m', 'busiest', 'talk', 'dropped', 'inBand', 'nudges', 'worked%', 'silent'].map((c) => c.padStart(7)).join(' ');

const a = args(process.argv.slice(2));
const base = {
  plan: a.plan ?? 'vo2',
  mode: a.mode ?? 'power',
  quick: Boolean(a.quick),
  seconds: a.seconds ? Number(a.seconds) : undefined,
  seed: a.seed ? Number(a.seed) : 7,
};
const opts = a.opts ? JSON.parse(a.opts) : null;

if (a.all) {
  console.log(`plan ${base.plan}, ${base.mode}${base.quick ? ', quick' : ''}\n${HEAD}`);
  for (const name of Object.keys(PERSONAS)) {
    const s = replay({ ...base, persona: name }).score;
    console.log(row(name, s));
    if (opts) console.log(row('  +opts', replay({ ...base, persona: name, opts }).score));
  }
  process.exit(0);
}

const log = a.log ? JSON.parse(readFileSync(a.log, 'utf8')) : undefined;
const r = replay({ ...base, persona: a.persona ?? 'steady', log, opts: opts ?? {} });
if (a.json) {
  console.log(JSON.stringify(r, null, 2));
} else {
  for (const l of r.lines) console.log(`${mmss(l.t)} ${l.spoken ? ' ' : 'x'} ${l.kind.padEnd(6)} ${l.text}`);
  console.log(`\n${HEAD}\n${row(log ? 'log' : a.persona ?? 'steady', r.score)}`);
  console.log('spoken by kind:', JSON.stringify(r.score.byKind), `chimes: ${r.chimes.length}`);
}
