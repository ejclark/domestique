/**
 * New numbers on the dials, then the weight goes over somebody's body: the critics' reading asked who says to look at the plates (K-43).
 * Once for each change of weight, and never for a fixed pair, which has nothing to lock. Numbers are made up.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { gym } from '../strength/buddy-gym.js';
import { turned, LOCK_LINE } from '../../src/strength/words.js';
import { withLock } from '../../src/strength/buddy-words.js';
import { setupLines } from '../../src/strength/live-ui.js';
import { STUCK_LINES } from '../../src/strength/put-down.js';

const each = (weight) => ({ load: 'each', weight });
const one = (weight) => ({ load: 'one', weight });
const kit = { lightdb: true };
const lift = (ex, weight, more) => ({ ex, sets: 2, low: 8, high: 12, reps: 10, weight, ...more });
const locks = (g) => g.spoken.filter((s) => s.text.includes(LOCK_LINE)).map((s) => s.text);

test('Q: Did I turn the dials for this set? Read from what I lifted, not from the line before it', () => {
  assert.ok(turned([], each(20), kit), 'the first lift: nobody knows how they were left');
  assert.equal(turned([each(20)], each(20), kit), '');
  assert.ok(turned([each(20)], each(25), kit));
  assert.equal(turned([each(20), each(8), { load: 'body', weight: 0 }], each(20), kit), '', 'a fixed pair in between left the dials alone');
  assert.equal(turned([each(20)], one(20), kit), '', 'one of the same pair');
  assert.ok(turned([each(20), one(17.5)], each(17.5), kit), 'the other one still said 20');
  assert.equal(turned([each(20)], each(8), kit), '', 'a fixed pair has no dial');
  assert.ok(turned([each(20)], each(8), {}), 'without a fixed pair, 8 is on the dials');
  assert.equal(turned([each(20)], { load: 'ez', weight: 40 }, kit), '');
});

test('Q: I changed the weight. Does anybody tell me to look before it is over my chest? Once, while I am at the dials', async () => {
  const g = gym({ workout: { name: 'S', items: [lift('db-bench', 20), lift('row', 30)] }, key: null });
  await g.wait(16);
  assert.match(g.all(), /20 pounds each hand\. Dial both ends in the cradle\. Shake it: no plate moves\. Bench flat\./, 'while I am at the dials, before how to hold them');
  for (let i = 0; i < 60 && g.b.mode === 'lift'; i++) {
    if (g.session.phase === 'set') { await g.wait(45); await g.say('done'); } else if (g.session.phase === 'ready' || g.b.view().gate) await g.say('ready');
    else await g.wait(6);
  }
  assert.equal(g.session.log.length, 4, 'a whole workout');
  assert.equal(locks(g).length, 2, `once for each weight, not for each set: ${locks(g).join(' | ')}`);
});

test('Q: I make it lighter after it has said so. New weight, new look?', async () => {
  const g = gym({ workout: { name: 'S', items: [lift('db-bench', 20)] }, key: null });
  await g.wait(16);
  await g.say('make it 17.5');
  await g.wait(6);
  assert.match(locks(g).at(-1), /17\.5 pounds.*\. Dial both ends in the cradle\. Shake it: no plate moves\./);
  assert.equal(locks(g).length, 2, locks(g).join(' | '));
  await g.say('ready');
  await g.wait(45);
  await g.say('done');
  await g.wait(30);
  assert.equal(locks(g).length, 2, 'the second set is the same pair, as it stands');
});

test('Q: These are my fixed 8s. Does it still tell me to check?', async () => {
  const g = gym({ workout: { name: 'S', items: [lift('curl', 8)] }, kit: { ...gym().b.kit, lightdb: true }, key: null });
  await g.wait(16);
  await g.say('ready');
  await g.wait(45);
  await g.say('done');
  await g.wait(40);
  assert.deepEqual(locks(g), []);
});

test('it comes right after the weight, however the line says it, and a bench number is not one', () => {
  assert.equal(withLock('Rest 90. Incline press next. Back to 30. Seat to 10. Dial both to 30. Palms face your feet. Say ready.', 30), `Rest 90. Incline press next. Back to 30. Seat to 10. Dial both to 30. ${LOCK_LINE} Palms face your feet. Say ready.`);
  assert.equal(withLock('Get the second dumbbell and dial it to 7.5 pounds too. Say ready.', 7.5), `Get the second dumbbell and dial it to 7.5 pounds too. ${LOCK_LINE} Say ready.`);
  assert.equal(withLock('First real set. 10 reps at 25. Last set.', 25), `First real set. 10 reps at 25. ${LOCK_LINE} Last set.`);
  assert.equal(withLock('10 reps at 17.5. Say ready.', 17), `10 reps at 17.5. ${LOCK_LINE} Say ready.`);
});

test('Q: No voice, or I missed it. Is it on the screen?', () => {
  const s = (ex, weight) => ({ ex, load: 'each', weight, set: 1, of: 2, name: ex });
  assert.deepEqual(setupLines(s('db-bench', 20), s('db-bench', 25), true), [LOCK_LINE]);
  assert.equal(setupLines(s('curl', 15), s('db-bench', 25), true).at(-1), LOCK_LINE, 'after how to hold them');
  assert.deepEqual(setupLines(s('db-bench', 20), s('db-bench', 20)), []);
  assert.deepEqual(setupLines(s('db-bench', 20), s('db-bench', 25), true, true), [LOCK_LINE, ...STUCK_LINES], 'the way out is there to be read, not only said once');
});

/** A warm-up with 8s, over after this many seconds; then 20s. @returns what is said as it ends */
async function warm(sec) {
  const g = gym({ warmup: true, workout: { name: 'S', straight: true, items: [lift('db-bench', 20, { warm: 8 })] }, kit: { ...gym().b.kit, lightdb: true }, key: null });
  await g.wait(24);
  await g.say('ready');
  await g.wait(sec);
  assert.equal(g.session.step.kind, 'warmup');
  const n = g.spoken.length;
  await g.say('done');
  await g.wait(8);
  return g.spoken.slice(n).map((s) => s.text).join(' ');
}
test('Q: I gave the warm-up up halfway, and 20s come next, over my chest. Does anybody ask? It says when to speak up; after a whole warm-up nothing', async () => {
  assert.match(await warm(18), /down\. Rest 60\. That was quick\. If something hurt, say so before you go heavier\./);
  assert.doesNotMatch(await warm(60), /That was quick/);
});
