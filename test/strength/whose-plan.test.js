/** "Whose workout is this?" (Eric, Dec 29: the laptop's was "a completely different workout", and nothing said so.) */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { memoryStorage, StrengthStore } from '../../src/strength/store.js';
import { isStarter, whosePlan } from '../../src/strength/whose-plan.js';
import { frontLine } from '../../src/strength/front.js';

const me = { token: 'x', person: 1 };
test('a browser with nothing of its own says so, with the way to his; one that has been used never does', () => {
  const s = new StrengthStore(memoryStorage());
  assert.equal(isStarter(s.data), true);
  const say = (o) => whosePlan({ starter: true, copies: true, me: null, did: null, ...o });
  assert.match(say().title, /starter plan/);
  assert.match(say().way, /Sign in/);
  assert.equal(say({ me }).waits, true, 'signed in: his own is on its way, before any other is shown');
  assert.match(say({ me, did: 'later' }).sub, /didn’t come/);
  for (const o of [{ starter: false }, { copies: false }, { me, did: 'all' }]) assert.equal(say(o), null);
  for (const o of [{ starter: false }, { me, did: 'all' }]) assert.match(say({ ...o, guesses: true }).title, /Starter weights/, 'days of his own, and no weight of his: it says so before he lifts');
  assert.equal(say({ me, did: 'all', guesses: true }).at, '#usual', 'one tap to set them');
  for (const change of [(d) => d.setLifts({ 'db-bench': { weight: 30 } }), (d) => d.setPrefs({ days: 4 }), (d) => d.setKit({ bench: false }), (d) => d.setUsual({}), (d) => d.addSession({ at: 5, lifts: [] })]) {
    const used = new StrengthStore(memoryStorage());
    change(used);
    assert.equal(isStarter(used.data), false, String(change));
  }
});
test('on a phone it is the one line on top, before an offer to start easy', () => {
  const vm = { today: { rest: null, part: '' }, note: null, easy: { offer: true, title: 'Start easy' } };
  assert.deepEqual(frontLine(vm, { whose: whosePlan({ starter: true, copies: true, me: null, did: null }) }), { say: 'Starter plan. Sign in for your own', to: 'in' });
  assert.equal(frontLine(vm).say, 'Start easy');
});
