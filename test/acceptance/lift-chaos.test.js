/**
 * What breaking the workout on purpose found (hunt.md rows 27 to 31, Dec 24): the coach hearing itself, a short answer lost,
 * and three ways a set was written down as something it was not. Each is the lifter's question. Numbers are made up.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { gym } from '../strength/buddy-gym.js';
import { Session } from '../../src/strength/session.js';
import { getInSec } from '../../src/strength/count.js';

const S = { name: 'S', items: [{ ex: 'db-bench', sets: 3, low: 8, high: 12, reps: 10, weight: 20 }] };
/** One set in, by name, with the first set cut short: "done" after so many seconds. */
async function short(sec, o = {}) {
  const g = gym({ workout: S, named: true, key: null, ...o });
  await g.wait(16);
  await g.say('coach ready');
  await g.wait(sec);
  await g.say('coach done');
  return g;
}
const row = (g) => { const r = g.session.log.at(-1); return [r.reps, r.rir]; };

test('Q: I said "two left". Is that ever saved as two reps?', async () => {
  for (const line of ['coach two', 'coach two left', 'coach 2', 'coach 2 left']) {
    const g = await short(9);
    await g.wait(6);
    assert.match(g.all(), /Did you get them all\?/);
    await g.say(line);
    await g.wait(3);
    assert.deepEqual(row(g), [10, 2], `${line}: the screen asks how many were left`);
    assert.equal(g.session.next.weight, 20, 'and the next set stays as heavy');
  }
  const g = await short(9);
  await g.wait(6);
  await g.say('coach no');
  await g.wait(4);
  await g.say('coach 2');
  await g.wait(3);
  assert.equal(g.session.log.at(-1).reps, 2, 'once it asked how many I got, it is how many I got');
});

test('Q: I talked over "Did you get them all?" Does it ask again, and only once?', async () => {
  const g = await short(9);
  while (!/Did you get/.test(g.last() ?? '')) await g.wait(0.25);
  await g.say('coach two left');
  await g.wait(9);
  assert.deepEqual(row(g), [10, 2]);
  assert.equal(g.all().match(/Did you get them all\?/g).length, 2);
  await g.say('coach no');
  await g.wait(4);
  await g.say('six');
  await g.wait(2);
  assert.deepEqual(row(g), [6, 2]);
  const h = await short(9);
  while (!/Did you get/.test(h.last() ?? '')) await h.wait(0.25);
  await h.say('coach yes');
  await h.wait(30);
  assert.equal(h.all().match(/Did you get them all\?/g).length, 1, 'answered is answered');
});

test('Q: I waited for the count, did two and stopped. Is that saved as a whole set?', () => {
  const steps = [1, 2].map((set) => ({ kind: 'work', ex: 'bw-squat', name: 'Squat', load: 'body', set, of: 2, reps: 13, weight: 0, low: 10, high: 15, rir: [1, 2], restSec: 45 }));
  const after = (sec) => { const s = new Session(steps); s.getIn = (x) => getInSec(x.ex); s.start(0); s.done(sec * 1000); return s.quick; };
  const lead = getInSec('bw-squat');
  assert.ok(lead >= 5);
  assert.equal(after(lead + 6), true, 'two reps in: asked');
  assert.equal(after(lead + 13 * 3), true, 'the count was at 9: asked, for whoever is faster than it says yes');
  assert.equal(after(lead + 13 * 4 - 4 + 6), false, 'a whole set: not');
});

test('Q: It answers "2" when I say "two". Does the digit count, in every place a word would?', async () => {
  const g = await short(9);
  await g.wait(6);
  await g.say('coach no');
  await g.wait(4);
  assert.equal(g.last(), 'How many did you get?');
  await g.say('2'); // how Chrome may write it
  await g.wait(2);
  assert.equal(g.session.log.at(-1).reps, 2);
  const h = await short(40);
  await h.wait(14);
  await h.say('coach, 3');
  await h.wait(2);
  assert.deepEqual(row(h), [10, 3]);
});

test('Q: The laptop hears its own speakers. Can a piece of its own sentence start my set?', async () => {
  const check = () => ({ asks: true, onUsual() {}, onEasy() {}, onEffort: () => null });
  for (const named of [true, false]) {
    const g = gym({ workout: S, named, key: null, check });
    await g.wait(14);
    g.b.cue(() => 'Not your day? Say go easy.');
    while (!/go easy/.test(g.last() ?? '')) await g.wait(0.25);
    g.b.heard(named ? 'coach, go' : 'go', 0.9, true); // the first half of "go easy"
    if (named) g.b.heard('coach, go', 0.9, false); // or written down just after it
    await g.wait(8);
    assert.equal(g.session.phase, 'ready', 'nobody said go');
    g.b.cue(() => 'Or say not sure.');
    await g.wait(5);
    await g.say(named ? 'coach not sure' : 'not sure');
    await g.wait(12);
    assert.match(g.all(), /settle/, 'the very words it taught me are mine, right after it');
    await g.say(named ? 'coach ready' : 'ready');
    assert.equal(g.session.phase, 'set', 'mine still works');
  }
});

test('Q: It asked how many I got. Does the screen ask that too, or still how many were left?', async () => {
  const g = await short(9);
  await g.wait(6);
  assert.equal(g.buddy.view().counting, false, 'before a "no" the screen asks how many were left');
  await g.say('coach no');
  await g.wait(4);
  assert.equal(g.buddy.view().counting, true);
  await g.say('coach three');
  await g.wait(3);
  assert.equal(g.buddy.view().counting, false);
  assert.equal(g.session.log.at(-1).reps, 3);
});

test('Q: I closed the page after my last set and opened it later. Is the time I was away counted once?', () => {
  const T = 1e12;
  const s = new Session([{ ex: 'db-bench', kind: 'work', set: 1, of: 1, reps: 10, weight: 20, restSec: 0 }]);
  s.start(T);
  s.finish(T + 60e3);
  const back = Session.restore(JSON.parse(JSON.stringify(s.snapshot())), { now: T + 2460e3, savedAt: T + 60e3 });
  back.alive(T + 2461e3);
  assert.equal(back.awayMs, 2400e3);
});

test('Q: The laptop heard "Koch, ready". Is that my "coach, ready"?', async () => {
  const g = gym({ workout: S, named: true, key: null });
  await g.wait(16);
  await g.say('Koch, ready');
  await g.wait(3);
  assert.equal(g.session.phase, 'set');
});

test('Q: After a whole last set it asks how many I got, and I say "two", meaning two left. Is that ever saved as two reps?', async () => {
  const workout = { name: 'S', items: [{ ...S.items[0], sets: 1, open: true }, { ex: 'curl', sets: 1, low: 8, high: 12, reps: 10, weight: 15 }] };
  const g = gym({ workout, named: true, key: null });
  await g.wait(16);
  await g.say('coach ready');
  await g.wait(60);
  await g.say('coach done');
  await g.wait(31); // once they have landed (land.js)
  assert.match(g.last(), /How many did you get\?/);
  await g.say('coach two');
  await g.wait(2);
  assert.deepEqual(row(g), [10, 2]);
  await g.say('coach thirteen');
  await g.wait(2);
  assert.deepEqual(row(g), [13, 2], 'and the count still lands after it');
});
