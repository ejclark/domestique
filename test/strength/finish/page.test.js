/** The end of a workout on the page itself: it is saved first, one tap says how hard it was, and two very hard ones in a row make the next one shorter unless they keep it full. */
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { byId, startWell, storage } from '../page-dom.js';
import { KEY } from '../../../src/strength/store.js';
import { readBody } from '../../../src/strength/body-log.js';
import { K } from '../../../src/saved.js';
import { seedOf } from '../../../tools/finish/seed.mjs';
import { START } from '../../../tools/finish/pretend.mjs';

globalThis.fetch = async () => ({ ok: false });
mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'], now: START - 3_600_000 });
storage.set(KEY, JSON.stringify({ days: 4, startAt: 1, planAt: START - 11 * 3_600_000, ease: false, buddy: false, gearSeen: true, usual: { at: 0, weights: {} } }));
storage.set(K.liftBody, JSON.stringify({ energy: [{ at: 5, n: 4 }], tape: [] }));
await import('../../../src/strength/main.js');
const $ = (id) => byId[id];
const sessions = () => JSON.parse(storage.get(KEY)).sessions;
const body = () => readBody(globalThis.localStorage);
const later = async () => { for (let i = 0; i < 6; i++) await Promise.resolve(); };
const bars = () => $('hard').all().filter((e) => e.tagName === 'BUTTON' && /of 10/.test(e.ariaLabel ?? ''));
const button = (host, words) => $(host).all().find((e) => e.tagName === 'BUTTON' && e.textContent === words);
const sets = () => $('today-meta').textContent.match(/(\d+) sets/)[1] * 1;
/** A workout of the made-up lifter's, every set in, that the page closed on: Done ends it, as after any other. @param {number} day since his first */
function lift(day, lateHours = 0) {
  const { open, now } = seedOf({ days: day });
  mock.timers.setTime(now + lateHours * 3_600_000);
  storage.set(K.liftOpen, JSON.stringify(open));
  $('open-done').click();
}

test('How hard was it? Saved before any answer; one tap keeps it, another replaces it, the same one takes it off', async () => {
  lift(0);
  assert.equal(sessions().length, 1);
  assert.match($('hard').textContent, /How hard was it, 1 to 10\?12345678910/);
  bars()[6].click();
  assert.deepEqual(body().hard, [], 'the tail of a double tap on Finish says nothing');
  mock.timers.tick(1000);
  bars()[6].click();
  assert.deepEqual(body().hard, [{ at: sessions()[0].at, n: 7 }]);
  assert.match($('hard').textContent, /on this device only/);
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

test('Two very hard ones in a row: the next has a set less of each lift, it says why, and one tap keeps it full', () => {
  $('again').click();
  lift(3);
  mock.timers.tick(1000);
  bars()[8].click();
  assert.doesNotMatch($('hard').textContent, /set less/, 'one hard workout is only kept');
  $('again').click();
  assert.equal($('less').hidden, true);
  lift(4);
  mock.timers.tick(1000);
  const was = storage.get(K.liftBody);
  bars()[9].click();
  assert.notEqual(storage.get(K.liftBody), was);
  assert.match($('hard').textContent, /Two very hard in a row, so your next workout is one set less of each lift\.Keep all sets/);
  $('again').click();
  assert.equal($('less').hidden, false);
  assert.match($('less-line').textContent, /last two were very hard.*one set less/);
  const less = sets();
  $('less-keep').click();
  const full = sets();
  assert.ok(full > less, `${less} sets, ${full} when kept full`);
  assert.match($('less-line').textContent, /All your sets/);
  $('less-keep').click();
  assert.equal(sets(), less, 'and back again');
});

test('a pair counts once: after the shorter one, whatever it was, all the sets are back', () => {
  lift(7);
  mock.timers.tick(1000);
  bars()[8].click();
  assert.doesNotMatch($('hard').textContent, /set less/);
  $('again').click();
  assert.equal($('less').hidden, true);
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
