/**
 * What does a change of gear cost the lifts? The same made-up lifters go through the same nine weeks with their gear as it was and with
 * it changed, by the rules here or by another commit's (--at main). A lift "carries on" when its slot is the lift it was the time before.
 *   node tools/season/gear.mts [--at main] [--n 60]
 */
import { copyAt, loadRules } from './rules.ts';
import { season } from './season.ts';
import { draw } from './lifter.ts';
import { PEOPLE } from './people.ts';

const arg = (k, or) => { const i = process.argv.indexOf(`--${k}`); return i < 0 ? or : process.argv[i + 1]; };
const at = arg('at', '');
const N = Number(arg('n', 30));
const R = await loadRules(at ? copyAt(at) : undefined);
if (R.programView === undefined) throw new Error('no rules');
const FIVES = [5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60];
const TENS = [10, 20, 30, 40, 50];
const lifting = [0, 1, 3, 4]; // the four days of the plan
const days = (from, to) => Array.from({ length: to - from }, (_, k) => from + k).filter((d) => lifting.includes(d % 7));
/** Real changes, told by day (0 = the first Monday). `today`: only that day. */
export const CHANGES = {
  'bench in use, one workout in four': [3, 14, 24, 35, 45, 56].map((day) => ({ day, today: true, kit: { bench: false } })),
  'a hotel week: bands and fixed pairs to 50': days(28, 35).map((day) => ({ day, today: true, kit: { dumbbells: false, lightdb: true, fixed: FIVES.slice(0, 10), ezbar: false, bench: true, legext: false, legcurl: false } })),
  'bench broken for three weeks': [{ day: 21, kit: { bench: false } }, { day: 42, kit: { bench: true } }],
  'no bench from week 4 on': [{ day: 21, kit: { bench: false } }],
  'no adjustable dumbbells, pairs in fives instead': [{ day: 21, kit: { dumbbells: false, dbWeights: FIVES, lightdb: true, fixed: FIVES } }],
  'pairs in tens instead': [{ day: 21, kit: { dumbbells: false, dbWeights: TENS, lightdb: true, fixed: [8, ...TENS] } }],
  'a pull-up bar in week 4': [{ day: 21, kit: { pullbar: true } }],
  'a pair of 60s in week 4': [{ day: 21, kit: { fixed: [8, 15, 60] } }],
  'leg attachment gone from week 4': [{ day: 21, kit: { legext: false, legcurl: false } }],
};
/** The version before knows adjustable dumbbells alone, so a rack of pairs is told to it the only way it can be: as settings. */
const forOld = (gear) => gear.map((g) => ({ ...g, kit: 'fixed' in g.kit && !('setGear' in R.StrengthStore.prototype) ? { ...g.kit, dumbbells: true, dbWeights: g.kit.dbWeights ?? [...R.SELECTTECH_552, 60], lightdb: true } : g.kit }));

const mean = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
const people = Array.from({ length: N }, (_, k) => draw(`gear-${k}`, { ...Object.values(PEOPLE)[k % 5] }));
const run = async (gear) => Promise.all(people.map((p) => season(R, { ...p, gear: forOld(gear) })));
/** Weights their gear can't set on that day, first guesses, sets that fell well short, and lifts that carried on. */
function read(seasons, gear) {
  let [slots, kept, unset, short, sets, guess, asks] = [0, 0, 0, 0, 0, 0, 0];
  for (const s of seasons) {
    const lastIn: Loose = {};
    for (const w of s.workouts) {
      if (!R.SPLITS[4].days.includes(w.dayId)) continue;
      let kit = { ...R.DEFAULT_KIT };
      for (const g of gear) if (g.today ? g.day === w.day : g.day <= w.day) kit = { ...kit, ...g.kit };
      const own = (ex) => (kit.dumbbells ? kit.dbWeights : []).concat(kit.lightdb ? kit.fixed ?? [8, 15] : []).length && ['each', 'one'].includes(R.EXERCISES[ex].load);
      for (const it of w.asked) {
        const key = `${w.dayId}|${it.slot}`;
        asks += 1;
        if (own(it.ex) && !(kit.dumbbells ? kit.dbWeights : []).concat(kit.lightdb ? kit.fixed ?? [8, 15] : []).includes(it.weight)) unset += 1;
        if (it.guess && w.week >= 3) guess += 1;
        if (lastIn[key]) { slots += 1; kept += lastIn[key] === it.ex; }
        lastIn[key] = it.ex;
      }
      for (const x of w.sets) { sets += 1; short += x.reps <= x.planLow - 3; }
    }
  }
  return { carry: (100 * kept) / slots, unset: unset / seasons.length, guess: guess / seasons.length, short: (100 * short) / sets };
}
const strength = (s) => s.truth.at(-1).strength;
const base = await run([]);
const b = read(base, []);
const pct = (x) => `${x.toFixed(1)}%`.padStart(7);
console.log(`${N} made-up lifters, ${at || 'the rules here'}\n${'change'.padEnd(50)} carry on | can't set | guesses | far short | strength at the end against no change (main lifts)`);
console.log(`${'nothing changes'.padEnd(50)} ${pct(b.carry)} | ${b.unset.toFixed(1).padStart(8)} | ${b.guess.toFixed(1).padStart(7)} | ${pct(b.short)} |`);
for (const [name, gear] of Object.entries(CHANGES)) {
  const all = await run(gear);
  const r = read(all, gear);
  const diff = mean(all.map((s, k) => mean(Object.entries(strength(s)).filter(([ex]) => R.EXERCISES[ex].load !== 'body').map(([ex, v]) => 100 * (v / strength(base[k])[ex] - 1)))));
  const worst = Object.keys(strength(all[0])).map((ex) => [ex, mean(all.map((s, k) => 100 * (strength(s)[ex] / strength(base[k])[ex] - 1)))]).sort((x, y) => x[1] - y[1])[0];
  console.log(`${name.padEnd(50)} ${pct(r.carry)} | ${r.unset.toFixed(1).padStart(8)} | ${r.guess.toFixed(1).padStart(7)} | ${pct(r.short)} | ${diff.toFixed(1)}%, worst ${worst[0]} ${worst[1].toFixed(1)}%`);
}
