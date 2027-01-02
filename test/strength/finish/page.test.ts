/** The end of a workout on the page itself: it is saved first, and one tap says how hard it was, which is only kept. */
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { byId, startWell, storage } from '../page-dom.ts';
import { KEY } from '../../../src/strength/store.ts';
import { readBody } from '../../../src/strength/body-log.ts';
import { K } from '../../../src/saved-keys.ts';
import { seedOf } from '../../../tools/finish/seed.mts';
import { START } from '../../../tools/finish/pretend.mts';
import { madeUp } from '../../../tools/types/made-up.mts';

globalThis.fetch = madeUp(async () => ({ ok: false }));
mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'], now: START - 3_600_000 });
storage.set(KEY, JSON.stringify({ days: 4, startAt: 1, planAt: START - 11 * 3_600_000, ease: false, buddy: false, gearSeen: true, usual: { at: 0, weights: {} } }));
storage.set(K.liftBody, JSON.stringify({ energy: [{ at: 5, n: 4 }], tape: [] }));
await import('../../../src/strength/main.ts');
const $ = (id) => byId[id];
const sessions = () => JSON.parse(storage.get(KEY)).sessions;
const body = () => readBody(globalThis.localStorage);
const later = async () => { for (let i = 0; i < 6; i++) await Promise.resolve(); };
const bars = () => $('hard').all().filter((e) => e.tagName === 'BUTTON' && /of 10/.test(e.ariaLabel ?? ''));
const button = (host, words) => $(host).all().find((e) => e.tagName === 'BUTTON' && e.textContent === words);
const sets = () => $('plan').all().filter((e) => e.className === 'st-tile-dose').reduce((n, e) => n + parseInt(e.textContent, 10), 0);
/** A workout of the made-up lifter's, every set in, that the page closed on: Done ends it, as after any other. @param day since his first */
function lift(day: number, lateHours = 0) {
  const { open, now } = seedOf({ days: day });
  mock.timers.setTime(now + lateHours * 3_600_000);
  storage.set(K.liftOpen, JSON.stringify(open));
  $('open-done').click();
}

test('How hard was it? Saved before any answer; one tap keeps it, another replaces it, the same one takes it off', async () => {
  lift(0);
  assert.equal(sessions().length, 1);
  assert.match($('hard').textContent, /How hard was it\?.*12345678910/);
  const before = $('hard').textContent;
  bars()[6].click();
  assert.deepEqual(body().hard, [], 'the tail of a double tap on Finish says nothing');
  mock.timers.tick(1000);
  bars()[6].click();
  assert.deepEqual(body().hard, [{ at: sessions()[0].at, n: 7 }]);
  assert.match($('hard').textContent, /on this device only/);
  assert.equal($('hard').textContent, before, 'no line comes with the answer: it pushed the page about');
  bars()[2].click();
  assert.deepEqual(body().hard.map((e) => e.n), [3]);
  bars()[2].click();
  assert.deepEqual(body().hard, []);
  assert.deepEqual(body().energy, [{ at: 5, n: 4 }], 'the old energy answers stay as they were');
  assert.doesNotMatch(storage.get(KEY), /hard"/, 'the saved lifts keep their shape');
});

test('What do I see at the end? What comes next, and my own climb: day one, or how much more', async () => {
  await later();
  assert.match($('sum-next').textContent, /^Next, \w+/);
  assert.equal($('sum-climb').hidden, false);
  assert.match($('sum-climb').innerHTML, /Day one is in/);
  assert.match($('sum-climb').innerHTML, /data-shape="wide".*data-shape="tall"/s);
  assert.equal($('sum-more').open, false, 'the lists are there, folded');
  assert.ok($('sum-lifts').children.length > 2);
});

test('two very hard ones in a row are only kept: the next workout has all its sets', () => {
  $('again').click();
  lift(3);
  mock.timers.tick(1000);
  bars()[8].click();
  $('again').click();
  const all = sets();
  lift(4);
  mock.timers.tick(1000);
  bars()[9].click();
  assert.deepEqual(body().hard.map((e) => e.n), [9, 10]);
  assert.doesNotMatch($('hard').textContent, /less/);
  $('again').click();
  assert.equal(sets(), all);
});

test('a browser that keeps no sets never calls a later workout day one', async () => {
  lift(10);
  await later();
  assert.equal($('sum-climb').hidden, true);
  assert.doesNotMatch($('sum-climb').innerHTML, /Day one/);
  $('again').click();
});

test('not asked when nothing was done, of the made-up workout, or of one closed long ago; and then the lists are open', () => {
  startWell(mock); $('finish').click(); $('finish').click();
  assert.equal($('hard').hidden, true, 'no sets');
  assert.equal($('sum-climb').hidden, true);
  assert.equal($('sum-more').open, true);
  $('again').click();
  $('show').click(); $('finish').click();
  assert.equal($('hard').hidden, true, 'made up');
  $('again').click();
  lift(11, 3); // the page had closed on it
  assert.equal($('hard').hidden, true, 'three hours later it is a guess');
});

test('A set I stopped early and never answered for: it says "10?", and one tap puts it right everywhere', async () => {
  const { open, now } = seedOf({ days: 20 });
  const at = open.session.log.findIndex((r) => r.kind === 'work'), row = open.session.log[at], plan = row.reps;
  row.unsure = true;
  mock.timers.setTime(now);
  storage.set(K.liftOpen, JSON.stringify(open));
  $('open-done').click();
  await later();
  const saved = () => sessions()[0].reps, was = saved();
  assert.equal($('sum-open').hidden, false);
  assert.match($('sum-open').textContent, new RegExp(`, set ${row.set}: ${plan} reps\\?`));
  assert.match($('sum-lifts').textContent, new RegExp(`${plan}\\?`));
  button('sum-open', String(plan - 2)).click();
  assert.equal(saved(), was, 'the tail of a double tap says nothing');
  mock.timers.tick(1000);
  button('sum-open', String(plan - 2)).click();
  assert.equal(saved(), was - 2);
  assert.equal($('sum-open').hidden, true);
  assert.doesNotMatch($('sum-lifts').textContent, /\\d\\?/);
  assert.equal(bars().length, 10, 'how hard it was is still there to answer');
  $('again').click();
});

test('Q: My watch has just given the set its count. Does the page still ask me "10?"', async () => {
  const { wireSets, unspoken } = await import('../../../src/strength/finish/sets.ts');
  const host = document.createElement('div'), log = [{ kind: 'work', ex: 'curl', set: 1, reps: 10, unsure: true }, { kind: 'work', ex: 'row', set: 1, reps: 9, unsure: true }];
  const on = wireSets({ host, settle: 0, onFixed: () => {} });
  on.show({ sets: unspoken(log), log: () => log, fix: () => null });
  assert.equal(on.openSet()?.i, 0);
  log[0] = { kind: 'work', ex: 'curl', set: 1, reps: 8, unsure: false };
  on.recheck();
  assert.equal(on.openSet()?.i, 1, 'the row has still not been spoken for');
});
