#!/usr/bin/env node
/**
 * Is Your progress fair? Made-up seasons whose truth is known, shown to the page's own rules at the end of every week. Two mistakes
 * are counted: telling somebody who got stronger that they stalled or are not on track, and telling somebody who stopped coming that they are.
 * The seasons are kept in a file, so a change of the page's rules is judged in a second, on the same lifters as before.
 *
 *   node tools/season/fair.mjs                   # this copy of the page
 *   node tools/season/fair.mjs --at <commit>     # the page as another commit has it
 *   node tools/season/fair.mjs --fresh [--many 1000] [--from 5000] [--odd]   # new seasons, by today's plan: two a second a core
 *                                                # --odd: every number of the body somewhere between its low and high end, another for each lifter
 *   node tools/season/fair.mjs --write           # keeps new seasons in the file: after a change of the plan or the weights
 *
 * What it can't show: that anyone real gets stronger, or is like these lifters.
 */
import { fork } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gunzipSync, gzipSync } from 'node:zlib';
import { chance } from './chance.js';
import { draw } from './lifter.js';
import { NUMBERS } from './numbers.js';
import { REPO, copyAt, loadRules } from './rules.js';
import { season } from './season.js';

const FILE = fileURLToPath(new URL('./kept-seasons.json.gz', import.meta.url));
/** Who is in it, as traits on top of the usual mix, and how many beside each hundred of the mix. */
export const GROUPS = {
  mixed: { set: {}, share: 1, says: 'the usual mix' },
  flat: { set: { gain: 0 }, share: 0.3, says: 'comes and never gets stronger' },
  stops: { set: { stops: 28 }, share: 0.3, says: 'comes, and stops getting stronger after four weeks' },
  quits: { set: { away: 90, awayFrom: 14 }, share: 0.3, says: 'stops coming after two weeks' },
  drifts: { set: { away: 90, awayFrom: 35 }, share: 0.3, says: 'stops coming after five weeks' },
  half: { set: { misses: 'half' }, share: 0.3, says: 'comes two days of four' },
};
/** Stronger by this much and "stalled" is wrong; every main lift by this much and "not on track" is (checks.js has the same two). */
const [STRONGER, ALL_STRONGER] = [1.08, 1.05];
/** This many workouts or fewer in two weeks of eight planned, and "on track" is wrong. */
const IDLE = 4;

export const day0 = (line) => { const [y, m, d] = line.from.split('-').map(Number); return (n, h) => new Date(y, m - 1, d + n, h).getTime(); };
const short = (v) => Math.round(v * 1000) / 1000;

/** What the page needs of a season, and what was true: small enough to keep. Times go as days and hours, so any time zone reads the same season. */
export function keep(s, group) {
  const at0 = new Date(`${s.line.from}T00:00`);
  const when = (t) => { const d = new Date(t); return [Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - at0) / 86400000), d.getHours()]; };
  return { group, main: s.main, did: s.workouts.filter((w) => w.dayId !== 'bonus').map((w) => w.day),
    truth: s.truth.map((t) => s.main.map((ex) => short(t.strength[ex] / s.truth[0].strength[ex]))), ends: s.truth.map((t) => t.day),
    rows: s.rows.map((r) => [...when(r.at), r.dayId, r.setsDone, r.setsPlanned, r.items.filter((it) => s.main.includes(it.slot ?? it.ex) && r.log).map((it) => [it.ex, it.slot ?? it.ex, it.low, it.high, Number(Boolean(it.light)), Number(Boolean(it.tempo)),
      r.log.filter((l) => l.kind === 'work' && l.ex === it.ex).map((l) => [l.weight, l.reps, l.rir])])]) };
}
/** Back to rows as the page reads them. @param {object} k a kept season @param {(day: number, hour: number) => number} at */
export function rowsOf(k, at) {
  return k.rows.map(([day, hour, dayId, setsDone, setsPlanned, items]) => ({ at: at(day, hour), dayId, setsDone, setsPlanned, coached: true,
    items: items.map(([ex, slot, low, high, light, tempo]) => ({ ex, slot, low, high, ...(light && { light: true }), ...(tempo && { tempo: true }) })),
    log: items.flatMap(([ex, , , , , , sets]) => sets.map(([weight, reps, rir], n) => ({ kind: 'work', ex, set: n + 1, weight, reps, rir }))) }));
}

/** One kept season, read by a version of the page at the end of each week and the day after the last. */
export function read(R, k) {
  const at = day0(R.LINE);
  const rows = rowsOf(k, at);
  const page = (day, hour) => { const now = at(day, hour); const so = rows.filter((r) => r.at <= now); return R.progressView({ rows: so, sessions: so, days: 4, body: { tape: [], energy: [] }, now, line: R.LINE }); };
  const weeks = k.ends.map((day, w) => {
    const v = page(day, 21);
    const strong = k.truth[w];
    return { title: v.verdict.title, tone: v.verdict.tone, idle: w > 0 && new Set(k.did.filter((d) => d > day - 14 && d <= day)).size <= IDLE,
      stuck: v.lifts.stuck, wrongStall: v.lifts.lifts.some((l) => l.state === 'stuck' && strong[k.main.indexOf(l.slot)] >= STRONGER),
      wrongOff: v.verdict.title === 'Not on track' && v.workouts.state !== 'no' && strong.every((x) => x >= ALL_STRONGER) };
  });
  const after = page(k.ends.at(-1) + 1, 9);
  return { group: k.group, weeks, reached: after.workouts.state === 'yes', strong: k.truth.at(-1).every((x) => x >= ALL_STRONGER), after: after.verdict.title };
}

const share = (list, is) => (list.length ? list.filter(is).length / list.length : 0);
/** The shares that matter, 0 to 1. */
export function fairness(reads) {
  const of = (...g) => reads.filter((r) => g.includes(r.group));
  const mixed = of('mixed');
  return {
    wrongStalled: share(mixed, (r) => r.weeks.some((w) => w.wrongStall)),
    wrongOffTrack: share(mixed, (r) => r.weeks.some((w) => w.wrongOff)),
    wrongEnd: share(mixed.filter((r) => r.reached && r.strong), (r) => r.after === 'Not all the way'),
    praisedIdle: share(of('quits', 'drifts', 'half'), (r) => r.weeks.some((w) => w.idle && w.tone === 'yes')),
    stopsCaught: share(of('stops'), (r) => r.weeks.slice(-2).every((w) => w.title === 'Not on track')),
    stopsSeen: share(of('stops'), (r) => r.weeks.at(-1).stuck > 0),
    flatOnTrackAt6: share(of('flat'), (r) => r.weeks[5].title === 'On track'),
    flatCaught: share(of('flat'), (r) => r.weeks.at(-1).title === 'Not on track'),
  };
}
const SAYS = {
  wrongStalled: 'got 8% stronger on a lift and was told it stalled, at the end of any week',
  wrongOffTrack: 'did the workouts, every main lift 5% stronger, and was told "Not on track"',
  wrongEnd: 'reached the goal, every main lift 5% stronger, and was told "Not all the way"',
  praisedIdle: 'came to half the workouts or fewer for two weeks and was told "on track"',
  stopsCaught: '(good when high) stopped getting stronger after week 4 and hears "Not on track" in weeks 8 and 9',
  stopsSeen: '(good when high) the same lifter sees at least one stalled lift in week 9',
  flatOnTrackAt6: 'never got stronger and hears "On track", lifts and all, in week 6',
  flatCaught: '(good when high) never got stronger and hears "Not on track" in week 9',
};

/** @returns {object[]} the kept seasons */
export const kept = () => JSON.parse(gunzipSync(readFileSync(FILE)));
const odd = (seed) => { const c = chance(`odd-${seed}`); return Object.fromEntries(Object.entries(NUMBERS).map(([k, { low, high }]) => [k, low + (high - low) * c.of(k)])); };
const list = (many, from, strange) => Object.entries(GROUPS).flatMap(([group, { share: part }]) => Array.from({ length: Math.round(many * part) }, (_, i) => ({ group, seed: from + i + 1, strange })));
async function live(jobs) {
  const R = await loadRules();
  const out = [];
  for (const { group, seed, strange } of jobs) out.push(keep({ ...(await season(R, draw(seed, GROUPS[group].set, strange ? odd(seed) : {}))), line: R.LINE }, group));
  return out;
}
/** New seasons by the plan of this copy, over every core. */
async function fresh(many, from, strange) {
  const jobs = list(many, from, strange);
  const n = availableParallelism();
  const done = await Promise.all(Array.from({ length: n }, (_, k) => new Promise((ok, no) => {
    const p = fork(fileURLToPath(import.meta.url), ['--worker']);
    p.on('message', ok);
    p.on('exit', (code) => code && no(new Error(`a worker stopped with ${code}`)));
    p.send(jobs.filter((_x, i) => i % n === k));
  })));
  return done.flat();
}

if (process.argv.includes('--worker')) {
  process.once('message', async (jobs) => { const out = await live(jobs); process.send(out, () => process.exit(0)); });
} else if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const opt = (k, d) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : d);
  const write = process.argv.includes('--write');
  const seasons = write || process.argv.includes('--fresh') ? await fresh(Number(opt('--many', 200)), Number(opt('--from', 5000)), process.argv.includes('--odd')) : kept();
  if (write) writeFileSync(FILE, gzipSync(JSON.stringify(seasons), { level: 9 }));
  const R = await loadRules(opt('--at') ? copyAt(opt('--at')) : REPO);
  const f = fairness(seasons.map((k) => read(R, k)));
  if (process.argv.includes('--json')) console.log(JSON.stringify(f));
  else { console.log(`${seasons.length} made-up lifters. Of 100:`); for (const [k, v] of Object.entries(f)) console.log(`  ${String(Math.round(100 * v)).padStart(3)}  ${SAYS[k]}`); }
}
