/**
 * "It wrote down sixteen, and I did thirteen." A count that went in wrong can be put right once the workout is over, any set's, by voice and by tap, and next time's
 * weight follows the right number. A remark about the weights, the rests or how hard it was never changes one. Made-up numbers only.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { gym } from '../strength/buddy-gym.ts';
import { fixIn, near, whichIn } from '../../src/strength/fix-set.ts';
import { StrengthStore, memoryStorage } from '../../src/strength/store.ts';
import { summarize, sessionLifts } from '../../src/strength/summary.ts';
import { heldToday, nextForWorkout, liftUpdates } from '../../src/strength/progression.ts';
import { pendingFrom, saveHurt, saveReps, saveSet, type Pending } from '../../src/strength/watch-save.ts';
import { liftDetail } from '../../src/strength/lift-rows.ts';
import { EXERCISES } from '../../src/strength/library.ts';
import { settleLift } from '../../src/strength/settle.ts';
import type { Item, Kit, NumbersByLift, Row } from '../../src/strength/shapes.ts';

const row = (ex: string, set: number, reps: number, weight = 20) => ({ kind: 'work', ex, name: EXERCISES[ex].name, load: EXERCISES[ex].load, set, of: 2, reps, weight, rir: null, t: 1000 * set });
const LOG = [{ ...row('goblet-squat', 1, 8), kind: 'warmup' }, row('goblet-squat', 1, 10), row('goblet-squat', 2, 10), row('sl-rdl', 1, 16), row('row', 1, 10), row('row', 2, 9), row('hammer-curl', 1, 12), row('curl', 1, 11)];
const at = (text, log = LOG) => { const f = fixIn(text, log); return f && 'i' in f ? [log[f.i].ex, log[f.i].set, f.reps] : f; };

test('Q: I say which set and how many it was. Does it know which one I mean?', () => {
  for (const [text, want] of [
    ['the second set of rows was eight', ['row', 2, 8]], ['set two of the squats was thirteen', ['goblet-squat', 2, 13]], ['no, the first set of goblet squats was twelve', ['goblet-squat', 1, 12]],
    ['the single leg RDL was 13', ['sl-rdl', 1, 13]], ['the single-leg romanian deadlift was 13 reps', ['sl-rdl', 1, 13]], ['I did thirteen on the single leg RDL', ['sl-rdl', 1, 13]],
    ['it was 13 not 16', ['sl-rdl', 1, 13]], ['my rdl was thirteen, not sixteen', ['sl-rdl', 1, 13]], ['hammer curls was ten', ['hammer-curl', 1, 10]], ['curls was ten', ['curl', 1, 10]],
    ['I think the second set of rows was thirteen', ['row', 2, 13]], ['can you change the second set of rows to eight', ['row', 2, 8]], ['the second squat set was eight', ['goblet-squat', 2, 8]], ['2nd set of rows was 8', ['row', 2, 8]],
    ['you counted sixteen, it was thirteen', ['sl-rdl', 1, 13]], ['change the single leg RDL from sixteen to thirteen', ['sl-rdl', 1, 13]], ['hammer curls set one was 11', ['hammer-curl', 1, 11]],
  ] as const) assert.deepEqual(at(text), want, text);
  assert.deepEqual(fixIn('set two was seven', LOG, 'row'), { i: 5, reps: 7 }, 'the lift whose sets I have open');
});

test('Q: It could have been meant another way, or it is far off. Does it ask before it changes anything?', () => {
  for (const text of ['the last set was ten', 'on the last set I had two', 'the second set of rows was three', 'the second set of rows was eight honest']) assert.ok((fixIn(text, LOG) as { ask?: boolean }).ask, text);
});

test('Q: I leave out which set, or the number. Does it ask, and change nothing?', () => {
  assert.deepEqual(at('the rows were eight'), { ex: 'row', reps: 8 });
  for (const text of ['one of the counts is wrong', 'the count is wrong', 'the reps are wrong', 'set two was seven', 'the third set of rows was eight']) assert.deepEqual(at(text), { how: true }, text);
  const rows = [{ i: 4, set: 1 }, { i: 5, set: 2 }];
  for (const [text, i] of [['the second', 5], ['set two', 5], ['two', 5], ['the last one', 5], ['the first one', 4], ['both', null], ['the fifth', null]] as const) assert.equal(whichIn(text, rows), i, text);
});

test('Q: I talk about the workout. Is a count ever changed by that?', () => {
  for (const text of [
    'eight', 'I got eight', 'the squats were a nine', 'squats were hard', 'the rests are too long', 'make the squats 20 pounds', 'the squats need more weight', 'next time two sets of rows', 'the second set of rows was too heavy',
    'my wife did eight rows', 'rows were eight out of ten', 'it was an eight', 'why was the second set of rows eight', 'I want three sets of squats', 'the curls hurt at ten', 'the second set of rows was 45 pounds', 'set two of rows was ninety',
    'could have done six more on the rows', 'no', 'done', 'nothing', 'seven', 'the bench was 45', 'the rows were 45', 'two more sets of rows', 'I had two left on the last set',
  ]) assert.equal(at(text), null, text);
});

/** A finished workout, as main.ts end() keeps it: two lifts, one of them with a count that went in wrong. */
function kept() {
  const store = new StrengthStore(memoryStorage() as never);
  const items = [{ ex: 'curl', sets: 2, low: 8, high: 12, reps: 10, weight: 20 }, { ex: 'row', sets: 2, low: 8, high: 12, reps: 10, weight: 40 }], workout = { name: 'Day T', items };
  const log = [row('curl', 1, 12), row('curl', 2, 16), row('row', 1, 10, 40), row('row', 2, 9, 40)], session = { startedAt: 5, endedAt: 6e5, log }, before = { ...store.lifts };
  const sum = summarize(workout, log, store.kit, { startedAt: 5, endedAt: 6e5, setsPlanned: 4 }), next = liftUpdates(workout, nextForWorkout(workout, log, store.kit), {});
  store.addSession({ at: 5, name: 'Day T', reps: sum.reps, setsPlanned: 4, lifts: sessionLifts(sum) }, next, liftDetail(workout, next, session as never));
  return { store, p: pendingFrom({ session, workout, sum, before, after: store.lifts, kit: store.kit }) };
}

test('Q: A set that was sure of its number was still wrong. Does next time follow the right one, and the other lift stay as it was?', () => {
  const { store, p } = kept(), rows = JSON.stringify(store.lifts.row);
  const up = store.lifts.curl.weight;
  assert.ok(up > 20 || store.lifts.curl.last === 'again', 'sixteen earned a step');
  const done = saveSet(store, p, 1, 9);
  assert.equal(store.lifts.curl.weight, 20, 'nine did not');
  assert.notEqual(store.lifts.curl.last, 'up');
  assert.equal(JSON.stringify(store.lifts.row), rows);
  assert.deepEqual(done.lift.log.map((r) => r.reps), [12, 9, 10, 9]);
  assert.equal(done.lift.log[1].toldReps, true, 'and a watch asked later leaves it alone');
  assert.equal(store.sessions[0].reps, 40);
  saveSet(store, p, 1, 16);
  assert.equal(store.lifts.curl.weight, up, 'put back, it is as it was');
});

type Day = { items: Item[], log: Row[], lifts?: NumbersByLift, easy?: boolean, sore?: boolean, earlier?: Record<string, number>, today?: Kit, awayMs?: number };
const AT = Date.UTC(2026, 11, 30, 18);
/** That workout, ended as main.ts end() does it. */
function ended({ items, log, lifts = {}, easy = false, sore = false, earlier, today, awayMs = 0 }: Day) {
  const phone = memoryStorage(), store = new StrengthStore(phone);
  store.edit((d) => { d.lifts = structuredClone(lifts); });
  if (today) store.setGear({ ...store.kit, ...today }, { today: true });
  const session = { startedAt: AT, endedAt: AT + 36e5, log, awayMs }, before = { ...store.lifts }, kit = store.kit;
  const workout = { ...heldToday({ name: 'Day T', items, easy }, { steps: [], log, sore }), earlier }, sum = summarize(workout, log, kit, { ...session, setsPlanned: log.length });
  const next = liftUpdates(workout, nextForWorkout(workout, log, kit), before), detail = liftDetail(workout, { ...before, ...next }, session, before), lift = { at: AT, name: 'Day T', reps: sum.reps, setsPlanned: log.length, lifts: sessionLifts(sum) };
  store.addSession(lift, next, detail);
  return { phone, store, sum, lift: { ...lift, ...detail, id: AT }, p: pendingFrom({ session, workout, sum, before, after: store.lifts, kit }) };
}
const numbers = (store: StrengthStore) => JSON.stringify(Object.entries(store.lifts).toSorted(([a], [b]) => (a < b ? -1 : 1)).map(([ex, n]) => [ex, Object.entries(n).toSorted(([a], [b]) => (a < b ? -1 : 1))]));
const again = <T,>(v: T): T => JSON.parse(JSON.stringify(v));
/** Any workout at all, the same one each time the test runs. */
function anyDay(r: () => number): Day {
  const one = <T,>(of: T[]) => of[Math.floor(r() * of.length)], lifts: NumbersByLift = {};
  const all = ['curl', 'row', 'goblet-squat', 'rdl', 'hammer-curl', 'db-bench'];
  for (const ex of [...all, 'ez-rdl']) if (r() < 0.7) lifts[ex] = { weight: one([20, 30, 40, 50]), reps: 10, guess: false, last: one(['up', 'hold', 'again', 'held', 'light']), ...(r() < 0.15 && { day: 15 }), ...(r() < 0.15 && { start: 20 }) };
  const items = ['curl', ...all.slice(1).filter(() => r() < 0.5)].map((ex): Item => ({ ex, sets: 2, low: 8, high: one([12, 20]), reps: 10, weight: lifts[ex]?.weight ?? 30, guess: !lifts[ex], last: lifts[ex]?.last, tempo: r() < 0.3 }));
  const log = items.flatMap((it) => [1, 2].map((set): Row => ({ ...row(it.ex, set, one([7, 8, 10, 12, 20]), it.weight), rir: one([null, 1, 2, 4]), ...(r() < 0.1 && { unsure: true, byCount: true }) })));
  return { items, log, lifts, easy: r() < 0.3, sore: r() < 0.2, ...(r() < 0.3 && { earlier: { [one(all)]: 25 } }), ...(r() < 0.5 && { today: { dbWeights: [10, 20, 30] } }), awayMs: one([0, 15 * 60000]) };
}

test('Q: I put one count right. Is everything else as if the workout had ended with that count, and is it all back when I take it back? On any day: other gear, easy, something hurt, a page loaded again in between', () => {
  let seed = 7;
  const r = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  for (let n = 0; n < 400; n += 1) {
    const day = anyDay(r), i = Math.floor(r() * day.log.length), reps = [6, 9, 12, 20][Math.floor(r() * 4)], say = `workout ${n}: set ${i} to ${reps}`;
    const { unsure, byCount, ...set } = day.log[i], right = ended({ ...day, log: day.log.with(i, { ...set, reps, toldReps: true }) });
    const mine = ended(day), was = numbers(mine.store), first = mine.p.log[i];
    let p = again(mine.p);
    const done = saveSet(mine.store, p, i, reps);
    assert.deepEqual([numbers(mine.store), done?.sum.minutes], [numbers(right.store), right.sum.minutes], say);
    p = again(p);
    saveSet(mine.store, p, i, first.reps, first);
    assert.equal(numbers(mine.store), was, `${say}, and back`);
    saveHurt(mine.store, p);
    assert.equal(numbers(mine.store), numbers(ended({ ...day, sore: true }).store), `${say}, back, and it hurt`);
    {
      const old = ended({ ...day, easy: false, today: undefined, awayMs: 0 }), own = (of: Pending['after']) => Object.fromEntries(Object.entries(of).filter(([ex]) => day.items.some((it) => it.ex === ex) || JSON.stringify(old.p.before[ex]) !== JSON.stringify(old.p.after[ex])));
      const { kit, awayMs, ...had } = old.p, before = { ...had, before: own(had.before), after: own(had.after) }, mine = numbers(old.store); // as the version before this one saved it
      saveSet(old.store, before, i, reps);
      saveSet(old.store, before, i, first.reps, first);
      if (!day.items.some((it) => it.ex === 'rdl')) assert.equal(numbers(old.store), mine, `${say}, and back, by what an older version kept`); // that one can lead to a lift it didn't keep
      saveHurt(old.store, before);
      if (!day.items.some((it) => it.ex === 'rdl')) assert.equal(numbers(old.store), numbers(ended({ ...day, easy: false, today: undefined, awayMs: 0, sore: true }).store), `${say}, and it hurt, by what an older version kept`);
    }
    const watch = ended(day);
    watch.store.setPrefs({ watched: again(watch.p) });
    saveReps(watch.store, [{ i, reps, logged: day.log[i].reps }]);
    assert.equal(numbers(watch.store), numbers(right.store), `${say}, from the watch`);
  }
});

test('Q: I set a weight by hand, put another lift’s count right, and then leave the workout out. Does my weight stay, said or from the watch, and for a lift I never got to?', () => {
  for (const [watch, rowed] of [[false, true], [true, true], [false, false]]) {
    const items: Item[] = ['curl', 'row'].map((ex) => ({ ex, sets: 2, low: 8, high: 12, reps: 10, weight: 30 }));
    const { phone, store, lift, p } = ended({ items, log: ['curl', ...(rowed ? ['row'] : [])].flatMap((ex) => [row(ex, 1, 10, 30), row(ex, 2, 10, 30)]) });
    if (watch) store.setPrefs({ watched: p });
    store.setLifts({ row: { weight: 55, reps: 8, own: true } });
    const done = watch ? saveReps(store, [{ i: 0, reps: 9, logged: 10 }]) : saveSet(store, p, 0, 9);
    assert.equal(done?.lift?.weights?.row?.weight, lift.weights?.row?.weight, 'its row says what it left, not what I set since');
    settleLift(phone, { ...lift, ...done?.lift, discarded: Date.now() }, []);
    assert.equal(new StrengthStore(phone).lifts.row.weight, 55);
  }
});

test('Q: I set a weight by hand after the workout, then put another lift\'s count right. Does mine stay?', () => {
  const { store, p } = kept();
  assert.equal(store.lifts.row.weight, 40);
  store.edit((d) => { Object.assign(Reflect.get(d.lifts, 'row'), { weight: 50 }); });
  saveSet(store, p, 1, 9);
  assert.equal(store.lifts.row.weight, 50);
});

test('Q: My watch counted too. Do its numbers and mine undo each other?', () => {
  const { store, p } = kept(), mine = JSON.parse(JSON.stringify(p));
  store.edit((d) => { d.watched = JSON.parse(JSON.stringify(p)); });
  const rows = p.log.map((r, i) => ({ i, reps: r.reps, logged: r.reps }));
  saveSet(store, mine, 1, 9); // put right on the page, with the watch's card beside it
  const first = saveReps(store, rows.map((r) => ({ ...r, reps: r.reps - 1 })), 5);
  assert.deepEqual(first.log.map((r) => r.reps), [11, 9, 9, 8], 'what I said stands, the watch has the rest');
  Object.assign(mine, { log: first.log, after: first.after }); // as the page takes it in
  assert.deepEqual(saveSet(store, mine, 0, 12).log.map((r) => r.reps), [12, 9, 9, 8], 'and the next one put right starts from there');
});

/** The last page of a workout, as the coach has it. */
async function page(kept = structuredClone(LOG).slice(1)) {
  const g = gym({ key: null }), fixed = [], looked = [], log = () => kept;
  /** As watch-save.ts saves one: every save is a new log. */
  const save = (i: number, reps: number, was?: typeof kept[0]) => { kept = kept.map((r, k) => (k !== i ? r : was ? { ...was } : { ...r, reps, toldReps: true })); fixed.push([i, reps]); return { next: reps < 12 ? null : 25 }; };
  g.b.mode = 'wrap';
  g.b.finished('', {
    rate: (n) => (fixed.push(['hard', n]), { kept: true }), rated: () => false, open: () => null, log, look: (ex) => looked.push(ex), fix: save,
  }, () => 'See you Thursday.');
  await g.wait(12);
  return { g, log, fixed, looked, press: (i: number, n: number) => void save(i, n) };
}

test('Q: By voice on the last page: does it say back what it kept, and what that does to next time?', async () => {
  const { g, fixed } = await page(), t = g.now();
  await g.say('the second set of rows was eight');
  await g.wait(5);
  assert.deepEqual(fixed, [[4, 8]]);
  assert.match(g.since(t).join(' '), /Row, set 2: 8 reps\./);
  await g.say('the single leg RDL was thirteen');
  await g.wait(6);
  assert.match(g.since(t).join(' '), /set 1: 13 reps\. Next time 25 pounds\./);
  await g.say('go back');
  await g.wait(5);
  assert.deepEqual(fixed.at(-1), [2, 16], 'misheard once more: taken back');
  await g.say('seven');
  await g.wait(4);
  assert.deepEqual(fixed.at(-1), ['hard', 7], 'and a bare number still says how hard it was');
});

test('Q: I don\'t say which set. Is it asked, and my short answer taken?', async () => {
  const { g, fixed, looked } = await page();
  await g.say('the rows were eight');
  await g.wait(3);
  assert.ok(g.spoken.some((s) => s.text === 'Which set?'), g.all());
  assert.deepEqual([looked, fixed], [['row'], []]);
  await g.say('the first one');
  await g.wait(4);
  assert.deepEqual(fixed, [[3, 8]]);
});

test('Q: It heard me wrong, or I take it back. Does my short answer go to the count, and not to how hard it was?', async () => {
  const { g, fixed } = await page();
  await g.say('the second set of rows was eighteen');
  await g.wait(3);
  assert.deepEqual(fixed, [], 'nine off: asked first');
  await g.say('no, eight');
  await g.wait(3);
  assert.deepEqual(fixed, [[4, 8]]);
  await g.say('no, it was seven');
  await g.wait(3);
  assert.deepEqual(fixed.at(-1), [4, 7]);
  await g.say('no');
  await g.wait(3);
  assert.deepEqual(fixed.at(-1), [4, 8], 'a bare no takes the last one back');
  assert.ok(!g.b.leaving);
  await g.wait(20);
  await g.say('no');
  assert.equal(fixed.length, 3, 'later, no means that nothing else is to change');
});

test('Q: The last set was ten, I say, and mean it. Yes?', async () => {
  const { g, fixed } = await page();
  await g.say('the last set was ten');
  await g.wait(3);
  assert.ok(g.spoken.some((s) => s.text === 'Curl, set 1: was it 10 reps?'), g.all());
  await g.say('yes');
  await g.wait(2);
  assert.deepEqual(fixed, [[6, 10]]);
});

test('Q: Which numbers can I press? The near ones first, and never none', () => {
  assert.deepEqual(near(16), [13, 14, 15, 17, 18]);
  assert.deepEqual(near(1), [2, 3]);
});

test('Q: I said no with more in it than a number. Is it read as what it says, and never as the count of the set before?', async () => {
  const then = async (line: string) => { const { g, log, fixed } = await page(); await g.say('the second set of rows was eight'); await g.wait(4); await g.say(line); await g.wait(4); return { now: log().map((r) => r.reps), fixed, g }; };
  const was = (await then('hmm')).now, at = (i: number, n: number) => was.map((r, k) => (k === i ? n : r));
  assert.equal(was[4], 8);
  assert.deepEqual((await then('no, the first set of rows was seven')).now, at(3, 7), 'another set');
  assert.deepEqual((await then('no, the single leg RDL was thirteen')).now, at(2, 13), 'another lift');
  for (const line of ['no, keep it at 20 pounds', 'nah, 45 pounds is too heavy', 'no, 2 more', 'no, it was a 7 out of 10', 'no thanks', 'no, set one was eleven reps of something']) assert.deepEqual((await then(line)).now, was, line);
  const { g, now, fixed } = await then('no, twenty');
  assert.deepEqual(now, was, 'twelve off: asked first');
  await g.say('yes');
  await g.wait(3);
  assert.deepEqual(fixed.at(-1), [4, 20]);
});

test('Q: I pressed a number after I had said one. Does a late "go back", "no" or "yes" ever undo my press?', async () => {
  const { g, log, press } = await page();
  await g.say('the second set of rows was eight');
  await g.wait(3);
  press(4, 7);
  await g.say('go back');
  await g.wait(3);
  assert.equal(log()[4].reps, 7);
  await g.say('the last set was ten');
  await g.wait(3);
  press(6, 8);
  await g.say('yes');
  await g.wait(3);
  assert.equal(log()[6].reps, 8, '"was it 10 reps?" was answered by the press');
  await g.say('the last set was ten');
  await g.wait(3);
  press(6, 8);
  await g.say('yes');
  await g.wait(3);
  assert.equal(log()[6].reps, 8, 'and by a press of the number that stood there');
});

test('Q: "Which set?" Never mind. Is the one I fixed before left alone?', async () => {
  for (const line of ['no', 'go back']) {
    const { g, log } = await page();
    await g.say('the single leg RDL was thirteen');
    await g.wait(5);
    await g.say('the rows were seven');
    await g.wait(3);
    await g.say(line);
    await g.wait(3);
    assert.equal(log()[2].reps, 13, line);
  }
});

test('Q: I took a count back on a light day. Is that ever a sign that something hurt?', async () => {
  const { g, log } = await page();
  let hurt = 0;
  g.b.how.hurt = () => { hurt += 1; };
  await g.say('the second set of rows was eight');
  await g.wait(3);
  await g.say('go back');
  await g.wait(3);
  assert.deepEqual([log()[4].reps, hurt], [9, 0]);
});

/** The last page over a workout that is really saved, with one set nobody has spoken for. */
async function savedPage(unsure: number) {
  const { store, p } = kept(), g = gym({ key: null }), hard: number[] = [];
  p.log = p.log.map((r, i) => (i === unsure ? { ...r, reps: 12, unsure: true } : r));
  saveSet(store, p, -1, 0);
  g.b.mode = 'wrap';
  g.b.finished('', {
    rate: (n) => (hard.push(n), { kept: true }), rated: () => false, log: () => p.log,
    open: () => { const i = p.log.findIndex((r) => r.unsure); return i < 0 ? null : { i, reps: p.log[i].reps }; },
    fix: (i, reps, was) => saveSet(store, p, i, reps, was) && { next: null },
  }, () => 'See you Thursday.');
  await g.wait(12);
  const tell = async (...lines: string[]) => { for (const l of lines) { await g.say(l); await g.wait(4); } };
  return { g, p, store, hard, tell };
}

test('Q: Nobody knew how many it was. I give a number, then take it back. Is it a question again, and does next time wait for it?', async () => {
  const { p, store, tell } = await savedPage(1), was = JSON.stringify([p.log, store.lifts.curl]);
  await tell('the second set of curls was nine');
  assert.deepEqual([p.log[1].reps, p.log[1].unsure], [9, undefined]);
  await tell('go back');
  assert.deepEqual([p.log[1].reps, p.log[1].unsure], [12, true]);
  assert.equal(JSON.stringify([p.log, store.lifts.curl]), was, 'as if nobody had said a thing');
});

test('Q: "I got ten." "No, nine." Is the set nine, and how hard it was still not said?', async () => {
  const one = await savedPage(1);
  await one.tell('I got ten', 'no, nine');
  assert.deepEqual([one.p.log[1].reps, one.hard], [9, []]);
  const two = await savedPage(-1);
  await two.tell('the rows were eight', 'no, seven', 'the first one');
  assert.deepEqual([two.p.log.map((r) => r.reps), two.hard], [[12, 16, 7, 9], []], 'asked which set, and the number changed meanwhile');
  const three = await savedPage(-1);
  await three.tell('the second set of rows was eight', 'seven');
  assert.deepEqual([three.p.log[3].reps, three.hard], [8, [7]], 'a bare number says how hard it was');
});
