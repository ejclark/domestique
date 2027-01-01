/**
 * A phone with no room left (chaos rides, Dec 24, ADR 0098). The rider's question: "is this ride being kept?" Found by
 * made-up rides on a full phone: the ride stopped being written down and nothing said so, and Finish broke off halfway.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { platformNotes } from '../../src/platform-note.ts';
import { Difficulty } from '../../src/difficulty.ts';
import { SpeedMoment } from '../../src/speed-moment.ts';
import { saveCoach } from '../../src/coach-ui.ts';

const s = { getItem: () => null, removeItem() {}, setItem() { throw new DOMException('full', 'QuotaExceededError'); } };

test('while a ride can\'t be written down the ride screen says so, and what to do', () => {
  const [n] = platformNotes({ voice: 'ok', wake: 'ok', room: 'full', riding: true });
  assert.match(n.text, /out of room/i); assert.match(n.text, /keep this page open/i); assert.equal(n.action, null);
  assert.deepEqual(platformNotes({ voice: 'ok', wake: 'ok', room: 'full', riding: false }), []);
  assert.deepEqual(platformNotes({ voice: 'ok', wake: 'ok', room: null, riding: true }), []);
});

test('ending a ride goes all the way through on a full phone: no small value stops it', () => {
  assert.doesNotThrow(() => new Difficulty().save(s, 'vo2'));
  assert.doesNotThrow(() => saveCoach(s, { mode: 'hr', low: 1, high: 2, bands: {}, anchors: { hr: null, power: null } }));
  const top = new SpeedMoment(s); top.top = 31;
  assert.doesNotThrow(() => top.keep());
});
