/**
 * The pilot rehearsal (Dec 22): a steady ride at the heart rate the rider asked for, and a threshold workout with no
 * threshold heart rate set, both heard "ease to about 150 watts" every 30 s to the end. Rider's question: "I'm where
 * I meant to be. Why does it keep telling me to ease off?"
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hotHeart } from '../../src/heart-guard.ts';
import { Coach } from '../../src/coach.ts';
import { watchItems, spotlightSpeech, speechMemory } from '../../src/spotlight.ts';

const anchors = { hr: 185, power: 200 }; // no threshold heart rate on this phone

/** Seconds at which the ease-off line is spoken over a ride held at one heart rate. */
function spoken({ hr, minutes, low, high, mode = 'hr', limits = anchors }: { hr: number; minutes: number; low: number; high: number; mode?: 'hr' | 'power'; limits?: typeof anchors & { lthr?: number } }) {
  const coach = new Coach({ mode, low, high });
  coach.anchors = limits;
  coach.reset();
  const mem = speechMemory();
  const at = [];
  for (let s = 0; s <= minutes * 60; s++) {
    const live = { hr, watts: 190, rpm: 88, mph: 20, leftPct: 50 };
    const { phase, zone } = coach.update(s * 1000, live);
    const items = watchItems({ live, snap: {}, mode, zone, phase, anchors: limits, held: coach.hot, effort: coach.effortNow, asked: coach.asked });
    spotlightSpeech(items, mem, s * 1000, live, {}, (w) => { if (/near your max/.test(w)) at.push(s); return true; });
  }
  return at;
}

test('Q: I set my band to 165 to 176. At 170, does it leave me alone?', () => {
  assert.deepEqual(spoken({ hr: 170, minutes: 30, low: 165, high: 176 }), []);
});

test('Q: And if I drift well over my own band, does it still say so?', () => {
  assert.ok(spoken({ hr: 181, minutes: 5, low: 165, high: 176 }).length > 0);
  assert.equal(hotHeart({ hr: 185, anchors, free: true, asked: 200 }).kind, 'ease', 'a band set past max never hides max itself');
});

test('A band of beats is only the word of a rider coached by beats: by power the line stays at 90% of max', () => {
  assert.equal(new Coach({ mode: 'power', low: 155, high: 180 }).asked, null);
  assert.ok(spoken({ hr: 170, minutes: 5, mode: 'power', low: 155, high: 180 }).length > 0);
});

test('Q: I heard you. After three times it stops repeating every 30 seconds, and still comes back', () => {
  const at = spoken({ hr: 174, minutes: 30, mode: 'power', low: 155, high: 210, limits: { hr: 190, power: 200 } });
  const from = at[0];
  assert.deepEqual(at.slice(0, 5).map((s) => s - from), [0, 30, 60, 180, 480]);
  assert.ok(at.length <= 9, `${at.length} in 30 minutes`);
});

test('F-49 stands: at 98% of max an unheeded line comes back every 30 seconds', () => {
  const at = spoken({ hr: 186, minutes: 10, mode: 'power', low: 155, high: 210, limits: { hr: 190, power: 200 } });
  assert.ok(at.slice(1).every((s, i) => s - at[i] === 30), at.join());
});
