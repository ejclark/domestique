#!/usr/bin/env node
/**
 * Nine weeks of the four-day lifting plan in a minute: made-up lifters go through the app's real rules on a made-up clock,
 * Monday Dec 28 to the end of February, and every fault is counted. It can show that a rule breaks. It can't show that
 * anyone gains muscle, and it says nothing about injuries.
 *
 *   node tools/season/run.mts                      # 1,000 mixed lifters and 100 of each named one, on this copy of the app
 *   ... --at <commit or branch>                    # the rules as another commit has them
 *   ... --try twice                                # a change of rules from tries.ts, beside the rules as they are
 *   ... --shake                                    # each number of the made-up body at its low and high end: what flips?
 *   ... --one 17 [--as grinder]                    # one lifter's season, set by set
 *   ... --lifters 4000 --json out.json             # more of them; everything, for another tool
 */
import { fork } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { CHECKS, judge } from './checks.ts';
import { draw } from './lifter.ts';
import { NUMBERS } from './numbers.ts';
import { PEOPLE } from './people.ts';
import { REPO, copyAt, copyWith, loadRules } from './rules.ts';
import { season } from './season.ts';
import { TRIES } from './tries.ts';

/**
 * A list of lifters through one copy of the rules.
 * @param list asked: what those who do the reps on screen do, when the screen asks for something else
 */
export async function through(list: {seed: string|number, set?: Loose, change?: Loose, asked?: string, tag?: string}[], dir = REPO) {
  const R = await loadRules(dir);
  const out = [];
  for (const { seed, set, change, tag, asked } of list) {
    const who = draw(seed, set, change);
    if (asked && who.does === 'asked') who.does = asked;
    out.push({ tag, ...judge(await season(R, who), R) });
  }
  return out;
}

/** The same, over every core. */
export async function everyone(list, dir = REPO, workers = availableParallelism()) {
  if (list.length < 40) return through(list, dir);
  const parts = Array.from({ length: workers }, (_, k) => list.filter((_x, i) => i % workers === k));
  const done = await Promise.all(parts.map((part) => new Promise((ok, no) => {
    const p = fork(fileURLToPath(import.meta.url), ['--worker'], { serialization: 'advanced' });
    p.on('message', ok);
    p.on('exit', (code) => code && no(new Error(`a worker stopped with ${code}`)));
    p.send({ part, dir });
  })));
  return done.flat();
}

const mixed = (n, change?) => Array.from({ length: n }, (_, k) => ({ seed: k + 1, change, tag: 'mixed' }));
const named = (n, change?) => Object.entries(PEOPLE).flatMap(([tag, { says, ...set }]) => Array.from({ length: n }, (_, k) => ({ seed: `${tag}-${k + 1}`, set, change, tag })));
const mid = (list) => list.toSorted((a, b) => a - b)[Math.floor(list.length / 2)] ?? 0;
const pct = (x) => `${Math.round(x * 100)}%`;

/** Share of lifters each check caught, and how often each. */
export function tally(results) {
  return Object.fromEntries(CHECKS.map(({ id }) => {
    const hit = results.filter((r) => r.hits[id]);
    return [id, { share: hit.length / results.length, times: hit.reduce((a, r) => a + r.hits[id].length, 0) / Math.max(1, hit.length), seed: hit[0]?.seed ?? null }];
  }));
}
export const middle = (results) => Object.fromEntries(['workouts', 'upSaid', 'stronger', 'heavier', 'left', 'minutes'].map((k) => [k, mid(results.map((r) => r.facts[k]))]));

const pad = (s, n) => String(s).padEnd(n);
function print(name, all) {
  const mix = all.filter((r) => r.tag === 'mixed');
  const people = Object.keys(PEOPLE).filter((p) => all.some((r) => r.tag === p));
  console.log(`\n${name}: ${mix.length} mixed lifters${people.length ? `, ${all.length - mix.length} named` : ''}. Made up, every one.`);
  if (mix.length) {
    const t = tally(mix);
    console.log('\nFault, and the share of mixed lifters it hits');
    for (const c of CHECKS) if (t[c.id].share) console.log(`  ${pad(pct(t[c.id].share), 5)} ${pad(c.id, 18)} ${c.says}${c.app ? '' : ' [leans on the made-up body]'}. ${t[c.id].times.toFixed(1)} times each; see --one ${t[c.id].seed}`);
    console.log(`  none: ${CHECKS.filter((c) => !t[c.id].share).map((c) => c.id).join(', ') || '-'}`);
  }
  console.log(`\n${pad('The middle lifter', 20)}${['workouts', 'lifts "up"', 'stronger', 'heavier', 'reps left', 'longest'].map((h) => pad(h, 11)).join('')}`);
  for (const p of [...(mix.length ? ['mixed'] : []), ...people]) {
    const m = middle(all.filter((r) => r.tag === p));
    console.log(`${pad(p, 20)}${[m.workouts, `${m.upSaid} of 10`, pct(m.stronger), pct(m.heavier), m.left.toFixed(1), `${m.minutes} min`].map((v) => pad(v, 11)).join('')}`);
  }
}

/** Each number of the body at both its ends: which faults come or go? */
async function shake(n, dir) {
  const base = tally(await everyone(mixed(n), dir));
  const rows = [];
  for (const [k, { low, high }] of Object.entries(NUMBERS)) for (const [end, v] of [['low', low], ['high', high]]) {
    const t = tally(await everyone(mixed(n, { [k]: v }), dir));
    rows.push({ number: k, end, value: v, shares: Object.fromEntries(CHECKS.map((c) => [c.id, t[c.id].share])) });
  }
  console.log(`\nEvery number of the made-up body, low and high, ${n} lifters each. Fault: share as it is, then the lowest and highest any one number makes it`);
  for (const c of CHECKS) {
    const sorted = rows.toSorted((a, b) => a.shares[c.id] - b.shares[c.id]);
    const [lo, hi] = [sorted[0], sorted.at(-1)];
    if (hi.shares[c.id]) console.log(`  ${pad(c.id, 18)} ${pad(pct(base[c.id].share), 5)} ${pad(`${pct(lo.shares[c.id])} (${lo.number} ${lo.value})`, 26)} ${pct(hi.shares[c.id])} (${hi.number} ${hi.value})`);
  }
  return { base, rows };
}

async function one(seed, as, dir) {
  const { says, ...set } = PEOPLE[as] ?? {};
  const R = await loadRules(dir);
  const s = await season(R, draw(as ? `${as}-${seed}` : Number(seed), as ? set : {}));
  const { noise, n, change, ...who } = s.who;
  console.log(JSON.stringify(who), '\nweight x reps (left | said)');
  for (const w of s.workouts) {
    console.log(`\nWeek ${w.week + 1}, ${R.WEEKDAYS[w.day % 7]} ${w.dayId}, said ${w.says} min, took ${w.minutes}`);
    for (const it of w.asked) console.log(`  ${pad(it.ex, 20)} asked ${it.sets} x ${it.reps} at ${it.weight}${it.guess ? ' (guess)' : ''}: ${w.sets.filter((x) => x.ex === it.ex).map((x) => `${x.weight}x${x.reps} (${x.spare}|${x.says ?? '-'})`).join('  ')}`);
  }
  console.log('\n', s.after.verdict, '\n', JSON.stringify(judge(s, R).hits));
}

if (process.argv.includes('--worker')) {
  process.once('message', async ({ part, dir }) => { process.send(await through(part, dir), () => process.exit(0)); });
} else if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const opt = (k) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : undefined);
  const dir = opt('--at') ? copyAt(opt('--at')) : opt('--dir') ?? REPO;
  const n = Number(opt('--lifters') ?? 1000);
  const people = Number(opt('--people') ?? 100);
  const list = [...mixed(n), ...named(people)];
  if (opt('--one')) await one(opt('--one'), opt('--as'), dir);
  else if (process.argv.includes('--shake')) {
    const r = await shake(Number(opt('--lifters') ?? 200), dir);
    if (opt('--json')) writeFileSync(opt('--json'), JSON.stringify(r));
  } else {
    const now = await everyone(list, dir);
    print(opt('--at') ?? 'The rules as they are', now);
    const out = { now };
    for (const name of (opt('--try') ?? '').split(',').filter(Boolean)) {
      const tries = name.split('+').map((x) => TRIES[x] ?? (() => { throw new Error(`no try called ${x}: ${Object.keys(TRIES).join(', ')}`); })());
      const asked = tries.find((x) => x.does)?.does;
      out[name] = await everyone(list.map((x) => ({ ...x, asked })), copyWith(tries.flatMap((x) => x.edits), dir));
      print(`With "${name}"`, out[name]);
    }
    if (opt('--json')) writeFileSync(opt('--json'), JSON.stringify(out));
  }
}
