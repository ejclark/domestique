/**
 * What nine pretend weeks of the plan found (hunt.md S1 to S12, Dec 24), and the open last set the owner settled that night:
 * "the natural organic point to get that feedback". Each is the lifter's question. Numbers are made up.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { gym } from '../strength/buddy-gym.ts';
import { DEFAULT_KIT as kit } from '../../src/strength/library.ts';
import { dayPlan, goEasy } from '../../src/strength/build-up.ts';
import { RepCount } from '../../src/strength/count.ts';
import { hardAreas } from '../../src/strength/limits.ts';
import { buildSteps } from '../../src/strength/planner.ts';
import { liftUpdates, nextForWorkout, nextTime } from '../../src/strength/progression.ts';
import { summarize } from '../../src/strength/summary.ts';
import { finishLine, nextText, rirText, targetText } from '../../src/strength/words.ts';
import { EXERCISES } from '../../src/strength/library.ts';
import { nextUp } from '../../src/strength/week-plan.ts';

const DAY = 86400000;
const NOW = new Date(2030, 0, 21, 7).getTime(); // a Monday
const bench = { ex: 'db-bench', sets: 3, low: 8, high: 12, reps: 10, weight: 30, assume: true, rir: [1, 2] };
const did = (...reps) => reps.map((r, k) => ({ kind: 'work', ex: 'db-bench', reps: r, weight: 30, rir: null, aim: [1, 2], ...(k === reps.length - 1 && { open: true }) }));
const lifted = (id, days, exs = []) => ({ id: NOW - days * DAY, dayId: id, at: NOW - days * DAY, setsDone: 12, setsPlanned: 12, lifts: exs.map((ex) => ({ ex, done: 3 })) });
const state = (more = {}) => ({ days: 4, planAt: NOW - 21 * DAY, startAt: NOW - 90 * DAY, now: NOW, kit, sessions: [lifted('u4a', 7, ['db-bench']), lifted('l4a', 6)], lifts: { 'db-bench': { weight: 30, reps: 10, guess: false } }, usual: { at: 1, weights: { 'db-bench': 30 } }, ease: false, ...more });
const opened = (s, id = 'u4a') => buildSteps(dayPlan(id, s), { kit }).filter((x) => x.open).map((x) => `${x.ex} ${x.set}/${x.of}`);

test('Q: "It was too easy and I never said a word. Does it notice?" The last set says it: as many as I can, two past the top is a step up', () => {
  assert.deepEqual([nextTime(bench, did(10, 10, 14), kit).action, nextTime(bench, did(10, 10, 14), kit).weight], ['up', 35]);
  assert.equal(nextTime(bench, did(10, 10, 13), kit).action, 'hold');
  assert.deepEqual([nextTime(bench, did(10, 10, 13), kit).weight, nextTime(bench, did(10, 10, 13), kit).reps], [30, 11]);
  assert.equal(nextTime(bench, did(10, 7, 14), kit).action, 'hold', 'a set that missed the range still holds it');
  const hard = did(10, 10, 14).map((r, k) => (k === 2 ? { ...r, rir: 1 } : r));
  assert.equal(nextTime({ ...bench, assume: false, rir: undefined }, hard, kit).action, 'up', 'ending it with one left is the plan, not a warning');
  assert.deepEqual(hardAreas([...hard, { ...hard[2], ex: 'incline-press' }]), []);
});

test('Q: Which sets are open? The last of each lift I know, and only there', () => {
  const s = state();
  const last = dayPlan('u4a', s).items.find((it) => it.ex === 'db-bench').sets;
  assert.deepEqual(opened(s), [`db-bench ${last}/${last}`], 'the others are still new to me');
  assert.deepEqual(opened(state({ sessions: [lifted('u4a', 20, ['db-bench'])] })), [], 'the first one back after two weeks away');
  assert.deepEqual(buildSteps(goEasy(dayPlan('u4a', s)), { kit }).filter((x) => x.open), [], 'nor on a day I go easy');
  const step = buildSteps(dayPlan('u4a', s), { kit }).find((x) => x.open);
  assert.match(targetText(step), /^\d+\+ reps × 30 lb each hand$/);
  assert.equal(rirText(step), 'As many as you can. Leave 1 or 2');
});

test('Q: Does it ask only there, once, and take my number, or the count on the screen?', async () => {
  const workout = { name: 'S', items: [{ ...bench, sets: 2, open: true }] };
  const go = async (words, n = null) => {
    const g = gym({ workout, room: true, key: null });
    g.session.countOf = () => n;
    await g.wait(16);
    await g.say('coach ready');
    await g.wait(45);
    await g.say('coach done');
    await g.wait(110);
    assert.match(g.all(), /Last set\. As many as you can, leave 1 or 2\. Then say how many\./);
    const at = g.now();
    await g.wait(40);
    for (const w of words) { await g.say(w); await g.wait(w === 'coach done' && words[1]?.startsWith('coach') ? 3 : 11); }
    return { reps: g.session.log.at(-1).reps, asked: g.since(at).filter((l) => /How many did you get/.test(l)).length };
  };
  assert.deepEqual(await go(['coach done fourteen']), { reps: 14, asked: 0 });
  assert.deepEqual(await go(['coach done', 'coach fourteen']), { reps: 14, asked: 0 });
  assert.deepEqual(await go(['coach done'], 15), { reps: 15, asked: 1 }, 'asked once; not answered, the count on the screen stands');
  assert.deepEqual(await go(['coach done', 'thirteen'], 15), { reps: 13, asked: 1 }, 'mine wins over it');
  assert.deepEqual(await go(['coach done', 'fourteen']), { reps: 14, asked: 1 }, 'no count on, nothing said: it asks, once');
  assert.deepEqual(await go(['coach done'], 6), { reps: 10, asked: 1 }, 'a count short of the plan means nothing by itself');
});

test('Q: Does the count on the screen go on past the number?', () => {
  const c = new RepCount({ ex: 'db-bench', reps: 10, open: true }, { now: 0, lead: 0 });
  const t = 12.4 * c.rep * 1000;
  assert.deepEqual([c.view(t).state, c.view(t).n], ['follow', 12]);
  assert.equal(c.sofar(t), 10, 'less the time to put it down and say so');
  assert.equal(new RepCount({ ex: 'db-bench', reps: 10 }, { now: 0, lead: 0 }).view(t).state, 'finished');
});

test('Q: I missed the range on every set and said nothing. Is it as heavy next time?', () => {
  const n = nextTime(bench, did(6, 5, 5), kit);
  assert.deepEqual([n.weight, n.reps, n.why], [25, 8, 'missed']);
  assert.equal(nextText(n, EXERCISES['db-bench']), 'Lighter next time: 30 lb each hand → 25 lb each hand, aim for 8 reps');
  assert.equal(nextTime(bench, did(8, 7, 6), kit).weight, 30, 'one set in the range: it stays');
  const sum = summarize({ name: 'S', items: [bench] }, did(6, 5, 5), kit, { startedAt: 0, endedAt: 60000, setsPlanned: 3 });
  assert.equal(finishLine(sum), '3 sets in 1 minute. 1 lift lighter next time.');
});

test('Q: "Easy", every set, for weeks. Does saying so move the weight? And one good set before I left?', () => {
  const easy = did(9, 9, 9).map((r) => ({ ...r, open: false, rir: 4 }));
  assert.equal(nextTime(bench, easy, kit).action, 'up', 'not only while the weight is a guess');
  assert.equal(nextForWorkout({ items: [bench] }, did(12), kit)[0].action, 'hold', 'one set of three earns nothing');
});

test('Q: Saturday I did Monday\'s workout. Is it offered again on Sunday?', () => {
  const sunday = new Date(2030, 0, 27, 9).getTime();
  const at = (n) => new Date(2030, 0, 21 + n, 7).getTime();
  const sessions = ['u4a', 'l4a', null, 'u4b', 'l4b', 'u4a'].map((id, n) => id && { dayId: id, at: at(n), setsDone: 12, setsPlanned: 12 }).filter(Boolean);
  const next = nextUp({ days: 4, sessions, planAt: at(0), now: sunday });
  assert.notEqual(next.id, 'u4a');
});

test('Q: One step on a curl is a sixth heavier. Do I go up on one good day, and is one rep short a failure?', () => {
  const curl = { ex: 'curl', low: 10, high: 15, reps: 15, sets: 2, weight: 15 };
  const did = (reps, weight) => reps.map((n) => ({ reps: n, weight, rir: null }));
  const once = nextTime(curl, did([15, 15], 15), kit);
  assert.deepEqual([once.action, once.weight, once.why], ['hold', 15, 'again']);
  assert.match(nextText(once, EXERCISES.curl), /once more and it goes up/);
  const kept = liftUpdates({ items: [curl] }, [{ ex: 'curl', ...once }], {}).curl;
  assert.equal(kept.last, 'again');
  assert.deepEqual([nextTime({ ...curl, ...kept }, did([15, 15], 15), kit)].map((n) => [n.action, n.weight]), [['up', 17.5]]);
  assert.equal(nextTime({ ...curl, last: 'again' }, did([15, 13], 15), kit).why, 'short', 'not twice running: it starts over');
  const heavier = { ...curl, weight: 17.5, reps: 10, last: 'up' };
  assert.deepEqual([nextTime(heavier, did([8, 7], 17.5), kit)].map((n) => [n.weight, n.why]), [[17.5, 'near']], 'two short on a new weight: a second go');
  assert.equal(nextTime({ ...heavier, last: 'hold' }, did([8, 7], 17.5), kit).weight, 15, 'and only one');
  assert.equal(nextTime(heavier, did([6, 5], 17.5), kit).weight, 15);
  const bench = { ex: 'db-bench', low: 8, high: 12, reps: 12, sets: 3, weight: 20 };
  assert.equal(nextTime(bench, did([12, 12, 12], 20), kit).action, 'up', 'the big lifts go up as before');
});

test('Q: "It went up, I got nine of ten, the coach took a step off for the rest. Did I lose the raise?" No: a new weight is judged by its own sets', () => {
  const bench = { ex: 'db-bench', low: 8, high: 12, reps: 8, sets: 4, weight: 25, last: 'up' };
  const did = (...sets) => sets.map(([weight, reps, rir = null]) => ({ weight, reps, rir }));
  const next = (sets, item = bench) => nextTime(item, did(...sets), kit);
  const short = next([[25, 7], [22.5, 10], [22.5, 9], [22.5, 9]]);
  assert.deepEqual([short.action, short.weight, short.reps, short.why], ['hold', 25, 8, 'near'], 'one short, then the step off: a second go at it');
  assert.match(nextText(short, EXERCISES['db-bench']), /^Back to 25 lb/, 'and it says so: 22.5 was the last thing in their hands');
  assert.equal(next([[25, 9], [25, 7], [22.5, 9], [22.5, 9]]).weight, 25, 'made it, then a set fell short: still theirs');
  assert.equal(next([[25, 5], [22.5, 9], [22.5, 9], [22.5, 9]]).weight, 22.5, 'three short is too heavy: it comes down');
  assert.equal(next([[25, 7], [22.5, 10], [22.5, 9], [22.5, 9]], { ...bench, last: 'hold' }).weight, 22.5, 'one second go, not two');
  assert.equal(next([[25, 9], [22.5, 9], [22.5, 9], [22.5, 9]]).weight, 22.5, 'made it and still took a lighter pair: their call stands');
  assert.equal(next([[25, 7]], { ...bench, sets: 4 }).weight, 25, 'left after one set: nothing comes down');
});

test('Q: "My shoulder hurt, so I went lighter. Will it send me back up?" Not after pain, a hard or easy day, a swap, or a weight that was too much as well', () => {
  const it = { ex: 'db-bench', low: 8, high: 12, reps: 8, sets: 4, weight: 25, last: 'up' };
  const log = (rows, more = {}) => rows.map(([weight, reps, rir = null], k) => ({ kind: 'work', ex: 'db-bench', weight, reps, rir, ...(!k && more) }));
  const next = (rows, more?, item = {}, day = {}) => nextForWorkout({ ...day, items: [{ ...it, ...item }] }, log(rows, more), kit)[0].weight;
  const good = [[25, 7], [22.5, 9], [22.5, 9], [22.5, 9]];
  assert.equal(next(good), 25, 'the plain case');
  assert.equal(next(good, { cut: 'pain' }), 22.5, 'pain');
  assert.equal(next(good, { unsure: true }), 22.5, 'a count nobody confirmed');
  assert.equal(next([[25, 7, 0], [22.5, 8, 0], [22.5, 8, 0], [22.5, 8, 0]]), 22.5, 'chest pushed to the end twice');
  assert.equal(next(good, {}, {}, { easy: true }), 22.5, 'go easy today');
  assert.equal(next(good.slice(0, 2), {}, { asked: 4, sets: 2 }), 22.5, 'swapped partway');
  assert.equal(next([[25, 7], [15, 12], [15, 12], [15, 12]]), 15, 'they went a lot lighter: theirs');
  assert.equal(next([[25, 7], [22.5, 6], [20, 8], [20, 8]]), 20, 'too heavy one step down as well');
});

test('Q: "I got all my reps with nothing left, and I say so. Am I stuck here for weeks?" It waits once, then goes up', () => {
  const it = { ex: 'db-bench', low: 8, high: 12, reps: 12, sets: 3, weight: 30, last: 'hold' };
  const log = (rirs, reps = [12, 12, 12]) => reps.map((n, k) => ({ kind: 'work', ex: 'db-bench', weight: 30, reps: n, rir: rirs[k] ?? null }));
  const go = (rows, last) => { const w = { items: [{ ...it, last }] }; const [n] = nextForWorkout(w, rows, kit); return { ...n, kept: liftUpdates(w, [n], {})['db-bench'].last }; };
  const zero = log([null, null, 0]);
  const once = go(zero, 'hold');
  assert.deepEqual([once.action, once.weight, once.kept], ['hold', 30, 'held']);
  assert.match(nextText(once, EXERCISES['db-bench']), /once more and it goes up/);
  assert.deepEqual([go(zero, 'held').action, go(zero, 'held').weight], ['up', 35]);
  const all = log([0, 0, 0]); // chest pushed to the end three times: held once as well
  assert.deepEqual([go(all, 'hold').kept, go(all, 'held').action], ['held', 'up']);
  const short = go(log([0, 0, 0], [12, 11, 10]), 'held');
  assert.deepEqual([short.action, short.kept], ['hold', 'hold'], 'the reps come first: short of them, it stays and starts over');
  assert.equal(go(log([null, null, 0], [10, 10, 18]), 'held').action, 'up', 'far past the top on the last set counts too');
});

test('Q: "I got stuck under them on the last rep. Does it send me heavier?" Never off a set that ended stuck or in pain, however many reps it had', () => {
  const it = { ex: 'db-bench', low: 8, high: 12, reps: 12, sets: 3, weight: 40 };
  for (const cut of ['stuck', 'pain']) for (const last of ['hold', 'held', 'up', undefined]) for (const rir of [0, null]) {
    const rows = [12, 12, 14].map((reps, k) => ({ kind: 'work', ex: 'db-bench', weight: 40, reps, rir: k === 2 ? rir : null, ...(k === 2 && { cut }) }));
    const [n] = nextForWorkout({ items: [{ ...it, last }] }, rows, kit);
    assert.deepEqual([n.action, n.weight], ['hold', 40], `${cut}, ${last}, ${rir}`);
    assert.doesNotMatch(nextText(n, EXERCISES['db-bench']), /goes up/);
  }
});

test('Q: "I took the 50s for once, not my 40s." The wait at 40 says nothing about 50, and what it says of today is true', () => {
  const it = { ex: 'db-bench', low: 8, high: 12, reps: 12, sets: 3, weight: 40, last: 'held' };
  const next = (weight, rirs, item = it) => nextForWorkout({ items: [item] }, rirs.map((rir) => ({ kind: 'work', ex: 'db-bench', weight, reps: 12, rir })), kit)[0];
  assert.deepEqual([next(50, [1, 0, 0]).action, next(50, [1, 0, 0]).weight], ['hold', 50]);
  assert.doesNotMatch(nextText(next(40, [2, 2, 1], { ...it, last: 'hold' }), EXERCISES['db-bench']), /nothing left/);
});

test('Q: I waited at 17.5 and took 20 by myself today. Does the wait at 17.5 send me up from 20? No: a big step is waited for at its own weight', () => {
  const at = (last) => nextTime({ ex: 'curl', sets: 2, low: 8, high: 12, reps: 12, weight: 17.5, last }, [[17.5, 12], [20, 13]].map(([weight, reps]) => ({ kind: 'work', ex: 'curl', reps, weight, rir: 2 })), kit);
  assert.deepEqual([at('held').weight, at('held').weight], [at('hold').weight, 20]);
});
