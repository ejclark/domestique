#!/usr/bin/env node
/**
 * Command line for the replay harness: ride a simulated rider (or a saved
 * ride log) through the coach and print what it said and how it scored.
 *
 *   node tools/replay/run.mts --persona fader --plan vo2
 *   node tools/replay/run.mts --all --plan vo2 --quick
 *   node tools/replay/run.mts --all --opts '{"cueGapMs":30000}'   # A/B against defaults
 *   node tools/replay/run.mts --log ride.json --mode hr
 *
 * Flags: --persona, --all, --plan (steady|vo2|threshold), --mode (power|hr),
 * --quick, --opts JSON, --log file, --seconds, --seed, --json, --md (with
 * --all: one markdown row for the whole plan, for docs/voice-scores.md).
 */
import { readFileSync } from 'node:fs';
import { replay } from './replay.mjs';
import { PERSONAS } from './riders.mjs';

/** Parse "--key value" and bare "--flag" pairs. */
function args(argv) {
  const out        = {};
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
  [name.padEnd(8), s.perMin, s.busiestMinute, `${s.talkPct}%`, s.dropped, `${s.inBandPct}%`, `${s.inBandSettledPct ?? '-'}%`, s.nudges, s.nudgesWorkedPct ?? '-', `${s.silentOutSec}s`, s.contradictions].map(String).map((c) => c.padStart(7)).join(' ');

const HEAD = ['rider', 'lines/m', 'busiest', 'talk', 'dropped', 'inBand', 'settled', 'nudges', 'worked%', 'silent', 'contra'].map((c) => c.padStart(7)).join(' ');

const a = args(process.argv.slice(2));
const base = {
  plan: a.plan ?? 'vo2',
  mode: a.mode ?? 'power',
  quick: Boolean(a.quick),
  seconds: a.seconds ? Number(a.seconds) : undefined,
  seed: a.seed ? Number(a.seed) : 7,
};
const opts = a.opts ? JSON.parse(a.opts) : null;

if (a.all && a.md) {
  // pooled over every persona: nudges worked out of all nudges, mean talk and lines a minute
  const rs = Object.keys(PERSONAS).map((name) => replay({ ...base, persona: name }).score);
  const sum = (k) => rs.reduce((t, s) => t + s[k], 0);
  const worked = rs.reduce((t, s) => t + (s.nudges ? (s.nudgesWorkedPct / 100) * s.nudges : 0), 0);
  const cells = [
    base.plan, base.mode, sum('nudges'), sum('nudges') ? `${Math.round((worked / sum('nudges')) * 100)}%` : '-',
    `${(sum('talkPct') / rs.length).toFixed(1)}%`, (sum('perMin') / rs.length).toFixed(2), Math.max(...rs.map((s) => s.busiestMinute)),
    `${Math.round(sum('inBandPct') / rs.length)}%`, sum('droppedUrgent'), sum('contradictions'),
  ];
  console.log(`| ${cells.join(' | ')} |`);
  for (const [i, s] of rs.entries()) for (const c of s.contradicting) console.error(`${Object.keys(PERSONAS)[i]} ${mmss(c.t)} ${c.why}: ${c.text}`);
  process.exit(0);
}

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
