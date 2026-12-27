/**
 * The simulated rider's heart (tools/replay/riders.mjs, P-33, P-126): heart rate
 * on a line anchored to the rider's own FTP and threshold heart rate, with a few
 * percent an hour of drift, and a rider who rides to "ease to about N watts".
 * Keys from the cited sources: Coggan's levels (heart rate as % of threshold per
 * power level, sources.js power-levels) and TrainingPeaks' decoupling bands
 * (under 5% over a steady effort is strong endurance, sources.js decoupling).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Rider, heartAt, wattsAt, easeTo, EASE_HOLD_SEC } from '../tools/replay/riders.mjs';
import { replay, contradiction } from '../tools/replay/replay.mjs';
import { nearMaxBpm } from '../src/heart-guard.js';

const rider200 = { ftp: 200, lthr: 173, restHr: 60 };

test('heart rate at each Coggan power level falls inside that level\'s heart-rate band (% of threshold)', () => {
  // [share of FTP at the level's middle, low and high % of threshold heart rate]
  const levels = [[0.655, 69, 83], [0.83, 84, 94], [0.98, 95, 105], [1.13, 106, Infinity]];
  for (const [k, lo, hi] of levels) {
    const pct = (heartAt(k * rider200.ftp, rider200) / rider200.lthr) * 100;
    assert.ok(pct >= lo && pct <= hi, `${k * 100}% FTP gives ${pct.toFixed(1)}% of threshold, outside ${lo}-${hi}`);
  }
  assert.equal(heartAt(200, rider200), 173); // threshold heart rate at FTP, by construction
  assert.equal(Math.round(wattsAt(heartAt(150, rider200), rider200)), 150);
  // anchored per rider: a 300 W rider with threshold 160 reaches 160 at 300 W, not at 200
  assert.equal(heartAt(300, { ftp: 300, lthr: 160, restHr: 55 }), 160);
});

test('a steady rider holding FTP for 20 minutes stays under near max (1.02 x threshold)', () => {
  const r = new Rider('steady', { seed: 3 });
  let hr = 0;
  for (let s = 0; s < 1200; s++) hr = r.next({ watts: 200, kind: 'work', ms: 1200000, left: (1200 - s) * 1000 }).hr;
  assert.ok(hr >= 170 && hr < nearMaxBpm({ hr: 190, lthr: 173 }), `heart rate ${hr} after 20 min at FTP`);
});

test('drift on a steady hour stays under TrainingPeaks\' 5% decoupling for a fit rider', () => {
  const r = new Rider('steady', { seed: 5 });
  const rows = [];
  for (let s = 0; s < 3600; s++) rows.push(r.next({ watts: 140, kind: 'steady', ms: 0 }));
  const half = (a) => a.reduce((x, y) => x + y.watts, 0) / a.reduce((x, y) => x + y.hr, 0);
  const [first, second] = [half(rows.slice(120, 1860)), half(rows.slice(1860))];
  const pct = ((first - second) / first) * 100;
  assert.ok(pct > 0.5 && pct < 5, `decoupling ${pct.toFixed(1)}%`);
});

test('a hot heart is asked for by name: hrShift from a second, driftPct per hour', () => {
  const ride = (o) => { const r = new Rider('steady', { seed: 1, ...o }); let x; for (let s = 0; s < 900; s++) x = r.next({ watts: 150, kind: 'steady', ms: 0 }); return x.hr; };
  const base = ride({});
  assert.ok(ride({ hrShift: 20 }) - base >= 18);
  assert.ok(Math.abs(ride({ hrShift: 20, from: 2000 }) - base) <= 1, 'not before its second');
  assert.ok(ride({ driftPct: 36 }) - base >= 10);
});

test('easeTo reads the near-max lines (heart-guard.js easeTarget) and nothing else', () => {
  assert.equal(easeTo('Heart rate 189, near your max of 190. Ease to about 150 watts.'), 150);
  assert.equal(easeTo('Heart rate 186, still near your max. Stay under 150 watts and let it come down.'), 150);
  assert.equal(easeTo('Ease under 110 watts.'), null);
  assert.equal(easeTo('Stay under 255 watts.'), null);
});

test('told to ease to about N watts, a rider rides toward N; an ignorer does not; a push or time lifts it', () => {
  const hold = (name, said) => {
    const r = new Rider(name, { seed: 2 });
    const t = { watts: 200, kind: 'work', rep: 1, ms: 600000, left: 600000 };
    for (let s = 0; s < 60; s++) r.next(t);
    for (const line of said) r.hear(line);
    let w = 0;
    for (let s = 0; s < 20; s++) w += r.next(t).watts;
    return { r, t, w: w / 20 };
  };
  const line = 'Heart rate 189, near your max of 190. Ease to about 150 watts.';
  const eased = hold('steady', [line]);
  assert.ok(eased.w < 175, `steady eased to ${eased.w}`); // 80% of the way from about 200 to 150
  assert.ok(hold('ignorer', [line]).w > 175);
  assert.ok(hold('steady', [line, 'Push above 190 watts.']).w > 185, 'a push after it: back to the plan');
  for (let s = 0; s < EASE_HOLD_SEC; s++) eased.r.next(eased.t);
  let w = 0;
  for (let s = 0; s < 20; s++) w += eased.r.next(eased.t).watts;
  assert.ok(w / 20 > 185, 'not said again for a while: back to the plan');
});

test('replay: a rider whose heart runs hot eases when told, so near max resolves on a threshold block', () => {
  const { lines, ridden } = replay({ persona: 'steady', plan: 'threshold', heart: { hrShift: 25 } });
  const told = lines.filter((l) => l.spoken && easeTo(l.text) !== null);
  assert.ok(told.length > 0, 'told to ease');
  const t = told[0].t / 1000;
  assert.ok(Math.min(...ridden.slice(t + 30, t + 150).map((x) => x.hr)) < nearMaxBpm({ hr: 190, lthr: 173 }), 'heart rate back under near max within 2.5 min');
  // and the default rider never sees near max on threshold work it can hold
  const calm = replay({ persona: 'steady', plan: 'threshold' });
  assert.equal(calm.lines.filter((l) => l.spoken && /near your max/.test(l.text)).length, 0);
});

test('coached by heart rate, the near-max ease line in watts agrees with the screen (F-35: the row eases to the power number)', () => {
  const screen = { zone: 'above', low: 168, high: 183, mode: 'hr', hot: true, easeTo: 150 };
  assert.equal(contradiction({ text: 'Heart rate 177, near your max of 190. Ease to about 150 watts.', kind: 'warn', screen }), null);
  assert.equal(contradiction({ text: 'Ease under 160 watts.', kind: 'nudge', screen }), 'says watts, screen coaches beats');
});
