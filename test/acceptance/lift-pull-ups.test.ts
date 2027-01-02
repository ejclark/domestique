// Pull-ups: a bar he says he has, a lift with no weight, one more rep as it gets easy, and slow lowers when they run out. Made-up lifter.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_KIT, EXERCISES } from '../../src/strength/library.ts';
import { DAYS, JOINS, SPLITS, resolveDay, weeklySets } from '../../src/strength/program.ts';
import { buildSteps } from '../../src/strength/planner.ts';
import { planMin } from '../../src/strength/pace.ts';
import { liftUpdates, nextForWorkout, nextTime } from '../../src/strength/progression.ts';
import { nextText, targetText, setLine } from '../../src/strength/words.ts';
import { comingAim } from '../../src/strength/next-load.ts';
import { backupOf } from '../../src/strength/swap.ts';
import { parseHeard } from '../../src/strength/heard.ts';
import { Session } from '../../src/strength/session.ts';
import { gearIn } from '../../src/strength/gear-words.ts';
import { changed, pieceOf } from '../../src/strength/kit.ts';
import { FITS } from '../../src/home/sets-fit.ts';
import { countWords } from '../../src/strength/live-ui.ts';
import { gym } from '../strength/buddy-gym.ts';

const KIT = { ...DEFAULT_KIT, pullbar: true };
const day = (id, kit = KIT, more = {}) => resolveDay(id, { kit, ...more });
const ids = (w) => w.items.map((it) => it.ex);
const sets = (...reps) => reps.map((r) => ({ kind: 'work', ex: 'pull-up', reps: r, weight: 0, rir: null }));
const item = (more = {}) => ({ ex: 'pull-up', sets: 4, low: 3, high: 10, reps: 3, weight: 0, ...more });

test('Q: nothing changes until I say the bar is there', () => {
  assert.equal(DEFAULT_KIT.pullbar, false);
  for (const id of Object.keys(DAYS)) assert.deepEqual(ids(day(id, DEFAULT_KIT)), ids(resolveDay(id, { kit: { ...DEFAULT_KIT, pullbar: undefined } })), id);
  assert.deepEqual(ids(day('u4a', DEFAULT_KIT)), ['db-bench', 'row', 'close-press', 'hammer-curl', 'lateral-raise']);
});

test('Q: where are my pull-ups? First on both upper days, four sets of 3; on the incline day in place of the row', () => {
  for (const id of ['u4a', 'u4b']) { const [first] = day(id).items; assert.deepEqual([first.ex, first.sets, first.reps, first.weight], ['pull-up', 4, 3, 0], id); }
  assert.ok(ids(day('u4a')).includes('row'));
  assert.ok(!ids(day('u4b')).includes('cs-row'));
  for (const id of ['l4a', 'l4b']) assert.deepEqual(ids(day(id)), ids(day(id, DEFAULT_KIT)));
    assert.deepEqual(day('u4a').items.map((i) => [i.ex, i.sets]).slice(1), [['db-bench', 4], ['row', 4], ['close-press', 4], ['hammer-curl', 2], ['lateral-raise', 3]], 'fewer curls: the pull-ups work the same arms, and the day keeps its length');
  for (const [n, { days }] of Object.entries(SPLITS)) assert.ok(days.some((d) => ids(day(d)).includes('pull-up')), `${n} days a week has them too`);
  for (const j of JOINS) assert.ok(DAYS[j.day] && (!j.instead || DAYS[j.day].items.some((it) => it.ex === j.instead)), j.day);
});

test('Q: is it still a workout I can finish, and is my back worked enough?', () => {
  for (const id of ['u4a', 'u4b']) { const [paired, alone] = [true, false].map((superset) => planMin(buildSteps(day(id), { superset, kit: KIT }))); assert.ok(paired <= 60 && alone <= 75, `${id}: ${paired} to ${alone} min`); }
  const week = (kit) => weeklySets(SPLITS[4].days.map((d) => day(d, kit)));
  const [was, now] = [week(DEFAULT_KIT), week(KIT)];
  assert.deepEqual([was.back, now.back], [8, 12]); // 10 a week grows more (weekly-sets)
  assert.ok(now.biceps >= was.biceps && now.biceps <= 20);
});

test('Q: how do I warm up for it? One set with my feet on a chair, and the bench keeps its own two', () => {
  for (const superset of [true, false]) {
    const steps = buildSteps(day('u4a'), { kit: KIT, superset });
    const warm = steps.filter((s) => s.kind === 'warmup');
    assert.deepEqual(warm.map((s) => [s.ex, s.reps]), [['pull-up', 5], ['db-bench', 8], ['db-bench', 5]]);
    assert.ok(steps.findIndex((s) => s.ex === 'db-bench') > steps.findIndex((s) => s.ex === 'pull-up'));
    assert.match(setLine(warm[0]), /feet on a chair to help/);
    assert.equal(steps.find((s) => s.ex === 'db-bench' && s.kind === 'work').set, 1);
  }
});

test('Q: when do I do more? All four sets with room to spare, then one rep more', () => {
  assert.equal(nextTime(item(), sets(3, 3, 3, 3), KIT).reps, 4);
  const told = (...rir) => sets(3, 3, 3, 3).map((s, k) => ({ ...s, rir: rir[k] }));
  assert.equal(nextTime(item(), told(3, 3, 2, 1), KIT).reps, 4, 'the last one may go to one left');
  assert.equal(nextTime(item(), told(3, 2, 1, 1), KIT).reps, 3, 'too close: the same again');
  assert.equal(nextTime(item(), told(null, null, null, 0), KIT).reps, 3);
  assert.equal(nextTime(item({ reps: 5 }), sets(5, 5, 5, 4), KIT).reps, 5, 'one short: the same again');
  assert.equal(nextTime(item({ reps: 6 }), sets(6, 5, 4, 3), KIT).reps, 4, 'far short: one above the fewest');
  assert.equal(nextTime(item(), sets(3, 3), KIT).reps, 3, 'half the sets: no more yet');
  assert.equal(nextTime(item({ reps: 6 }), sets(3), KIT).reps, 6, 'one set and home: it says nothing'); assert.equal(nextTime(item({ reps: 6 }), sets(6, 3), KIT).reps, 4, 'half of them does');
  const [a, ...rest] = sets(5, 5, 5, 5); assert.deepEqual([{ unsure: true }, { cut: true }].map((x) => { const n = nextTime(item({ reps: 5 }), [{ ...a, ...x }, ...rest], KIT); return [n.action, n.reps]; }), [['hold', 5], ['hold', 5]]);
  for (const done of [sets(3, 3, 3, 3), sets(3, 2, 1, 1), sets(10, 10, 10, 10)]) { const n = nextTime(item({ reps: done[0].reps }), done, KIT); assert.deepEqual([n.weight, n.from], [0, 0], 'never a weight'); }
  assert.equal(nextTime(item({ reps: 10 }), sets(10, 10, 10, 10), KIT).stage, 'tempo');
  assert.equal(nextTime(item({ reps: 10, tempo: true }), sets(10, 10, 10, 10), KIT).stage, 'set');
  assert.match(nextText(nextTime(item(), sets(3, 3, 3, 3), KIT), EXERCISES['pull-up']), /^Up next time: 4 reps a set$/);
});

test('Q: and it is there next time, on both days', () => {
  const w = day('u4a'), log = sets(3, 3, 3, 3), next = nextForWorkout(w, log, KIT);
  const lifts = liftUpdates(w, next, {});
  assert.equal(day('u4b', KIT, { lifts }).items[0].reps, 4);
  assert.equal(day('u4b', KIT, { lifts }).items[0].weight, 0);
});

test('Q: my reps ran out. The sets left become slow lowers, and those are no pull-ups in the count', () => {
  const s = new Session(buildSteps(day('u4a'), { kit: KIT }));
  s.start(0); s.done(30_000); s.go(40_000); s.done(70_000); // the warm-up, then the first set
  const row = s.log.at(-1); assert.deepEqual([row.ex, row.kind], ['pull-up', 'work']);
  s.fix(s.log.length - 1, { reps: 2 }); 
  const left = s.steps.slice(s.i + 1).filter((x) => x.ex === 'pull-up' && x.kind === 'work');
  assert.equal(left.length, 3); assert.ok(left.every((x) => x.lower && x.own && x.reps === 3));
  assert.match(countWords(null, left[0])[0], /slow lowers/, 'said over the set as well');
  s.fix(s.log.length - 1, { reps: 3 }); assert.ok(s.steps.every((x) => !x.lower), 'I had miscounted: they are pull-ups again');
  s.lowerFrom('pull-up'); s.fix(s.log.length - 1, { reps: 3 }); assert.ok(s.steps.some((x) => x.lower), 'asked for in words, they stay');
  assert.match(targetText(left[0]), /up on a chair, 5 s down/);
  assert.equal(nextTime(item(), [{ ...sets(2)[0] }, ...sets(3, 3, 3).map((x) => ({ ...x, lower: true }))], KIT).reps, 3);
  assert.equal(nextTime(item({ reps: 5 }), [...sets(5, 5, 2), { ...sets(3)[0], lower: true }], KIT).reps, 3);
  assert.equal(comingAim(s, KIT, () => {})?.id === 'pull-up', false, 'no weight to set on it');
});

test('Q: which sets do slow lowers touch? Those of this lift still to come, and the one in front of me before I start; never the others', () => {
  const fresh = () => new Session(buildSteps(day('u4a'), { kit: KIT })), low = (s) => s.steps.flatMap((x, k) => (x.lower ? [`${x.ex} ${x.set}`] : []));
  const s = fresh(); s.lowerFrom('pull-up', { now: true }); assert.deepEqual(low(s), ['pull-up 1', 'pull-up 2', 'pull-up 3', 'pull-up 4']);
  const [only] = [{ ...day('u4a'), items: [day('u4a').items[0]] }], one = new Session(buildSteps(only, { kit: KIT }).filter((x) => x.kind === 'work')); one.lowerFrom('pull-up', { now: true }); assert.equal(low(one).length, 4, 'nothing begun: this one too');
  const b = new Session(buildSteps(only, { kit: KIT }).filter((x) => x.kind === 'work')); b.start(0); b.lowerFrom('pull-up', { now: true }); assert.deepEqual(low(b), ['pull-up 2', 'pull-up 3', 'pull-up 4'], 'in the middle of a set: the ones after it');
  b.done(30_000); b.go(40_000); b.done(70_000); b.fix(1, { reps: 1 }); assert.equal(b.steps[2].fell, undefined, 'fewer slow ones than planned is no new short set');
  b.fix(0, { reps: 3 }); assert.deepEqual(low(b).slice(-2), ['pull-up 3', 'pull-up 4']);
});

test('Q: I say "I got two" and nothing else. Does it notice?', async () => {
  const workout = { name: 'Day T', items: [{ ex: 'pull-up', sets: 4, low: 3, high: 10, reps: 3, weight: 0 }, { ex: 'row', sets: 2, low: 8, high: 12, reps: 10, weight: 20 }] };
  for (const lines of [['done', 'I got two'], ['done two reps'], ['I got two']]) {
    const g = gym({ key: null, workout }); await g.wait(20); await g.say('ready'); await g.wait(20); const from = g.now();
    for (const l of lines) { await g.say(l); await g.wait(6); }
    assert.equal(g.session.steps.filter((x) => x.lower).length, 3, lines.join()); assert.equal(g.since(from).filter((t) => /Slow lowers from here/.test(t)).length, 1, lines.join());
  }
});

test('Q: it asked whether I got them all, and I said how many. Is the question gone? On every lift', async () => {
  const g = gym({ key: null, workout: { name: 'Day T', items: [{ ex: 'row', sets: 3, low: 8, high: 12, reps: 10, weight: 20 }] } }); await g.wait(20); await g.say('ready'); await g.wait(9);
  await g.say('done'); await g.wait(3); assert.equal(g.b.openAsk()?.id, 'all'); await g.say('I got eight'); await g.wait(5); assert.notEqual(g.b.openAsk()?.id, 'all');
});

test('Q: can I just say it? The bar, and the slow lowers', () => {
  const bar = (t) => { const c = parseHeard(t); return c?.type === 'gear' ? changed(DEFAULT_KIT, gearIn(t)?.changes ?? c.changes).pullbar : null; };
  for (const t of ['I have a pull-up bar now', 'the pull up bar is up', 'I brought down the pull-up bar', 'add pull ups']) assert.equal(bar(t), true, t);
  for (const t of ['no pull up bar today', "I don't have the pull-up bar here", 'the pull-up bar is not here']) assert.equal(bar(t), false, t);
  for (const t of ['the pull up bar looks nice', 'i was thinking about a pull up bar', 'should I get a pull up bar', 'pull ups']) assert.equal(bar(t), null, t);
  for (const t of ['slow lowers', "I can't do any more pull-ups", 'negatives']) assert.equal(parseHeard(t)?.type, 'lowers', t);
  assert.match(pieceOf('pullbar').note, /Before you hang: pull on it hard/);
});

test('Q: swap? Palms toward me, and with no bar there the row', () => {
  assert.equal(backupOf('pull-up', KIT, ids(day('u4a'))), 'chin-up');
  assert.equal(backupOf('pull-up', DEFAULT_KIT, []), 'cs-row');
});

test('Q: I ticked it on my phone. Is it ticked on the laptop? Every piece of gear there is travels', () => {
  assert.deepEqual(FITS.kit({ kit: KIT, seen: true }, true).kit, KIT);
});
