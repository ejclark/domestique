/**
 * hcoach (sev 3 fix, issue #4): heart-rate coaching on interval plans (H3)
 * and the heart-rate target named as a zone (H2). Each test is a rider's
 * question with its answer key, written before the fix (LESSONS.md).
 *
 * Sources for the numbers the keys rest on:
 * - TrainerRoad, Power vs Heart Rate: "It takes 90-120 seconds for your
 *   Heart Rate to respond to a given effort."
 * - Coggan's power levels (TrainingPeaks, power-training-levels): RPE on a
 *   10-point scale per level (L3 3-4, L4 4-5, L5 6-7); level 4's heart rate
 *   "may not be achieved during initial phases"; level 5's average heart rate
 *   may not reflect the effort through "slowness of heart rate response";
 *   level 1 active recovery is under 55% of FTP.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Coach } from '../../src/coach.js';
import { doLine, effortWords } from '../../src/instructions.js';
import { PLANS } from '../../src/plan.js';

/** Ride one reading a second from t0 to t1 (ms, inclusive); value may be a function of t. */
const ride = (c, t0, t1, live) => {
  const said = [];
  for (let t = t0; t <= t1; t += 1000) {
    const l = typeof live === 'function' ? live(t) : live;
    const r = c.update(t, { hr: null, watts: null, ...l });
    if (r.cue) said.push([t / 1000, r.cue]);
  }
  return said;
};

/** A heart-rate coach that has just entered a step with this band. */
const hrStep = (low, high, { rest = false, ftp = 200 }                                   = {}) => {
  const c = new Coach({ mode: 'hr', low: 114, high: 133 });
  c.anchors = { hr: 190, power: ftp };
  ride(c, 0, 10000, { hr: 130, watts: 120 });
  c.ceilingOnly = rest;
  c.retarget(low, high, 10000);
  return c;
};

test('H3: 2 min 20 into a VO2 interval by heart rate, still climbing toward the band: should I push harder? No: no "pick it up" while it climbs', () => {
  const c = hrStep(162, 181);
  // heart rate climbs about 2 bpm every 15 s from 140: still under 162 at 2:20 and still rising
  const said = ride(c, 11000, 150000, (t) => ({ hr: Math.min(161, 140 + ((t - 10000) / 15000) * 2.2), watts: 230 }));
  assert.deepEqual(said.filter(([, s]) => /Pick it up|Add a gear/.test(s)), []);
});

test('H3: heart rate that stops climbing under the band, after the lag, does get a word', () => {
  const c = hrStep(162, 181);
  const said = ride(c, 11000, 300000, { hr: 150, watts: 150 });
  assert.equal(said.filter(([, s]) => /Heart rate under 162/.test(s)).length >= 1, true);
});

test('H3: I went out too hard; heart rate is already over the ceiling a minute into the interval: does the coach say so? Yes, without waiting out the lag', () => {
  const c = hrStep(162, 181);
  const said = ride(c, 11000, 120000, (t) => ({ hr: Math.min(186, 140 + (t - 10000) / 1000), watts: 280 }));
  assert.equal(said.length, 1);
  assert.match(said[0][1], /^Heart rate over 181\. Ease off\.$/);
  assert.ok(said[0][0] < 120, `said at ${said[0][0]} s`);
});

test('H3: in a rest I eased right off but my heart rate is still over the rest ceiling: am I doing it wrong? No ease nudge while it falls, or while power is at recovery level', () => {
  const falling = hrStep(105, 137, { rest: true });
  // heart rate falling from 171 about 1 bpm every 5 s, still over 137 for the whole 3-minute rest
  const a = ride(falling, 11000, 190000, (t) => ({ hr: 171 - (t - 10000) / 5000, watts: null }));
  assert.deepEqual(a.filter(([, s]) => /Ease off|Drop/.test(s)), []);
  const stuck = hrStep(105, 137, { rest: true });
  // heart rate parked at 145 while the rider spins 80 W, under 55% of a 200 W FTP (Coggan level 1)
  const b = ride(stuck, 11000, 190000, { hr: 145, watts: 80 });
  assert.deepEqual(b.filter(([, s]) => /Ease off|Drop/.test(s)), []);
  // a moment over recovery power after resting is not 30 s over the ceiling: no word for it
  assert.deepEqual(ride(stuck, 191000, 200000, { hr: 145, watts: 150 }), []);
  // the same heart rate at 150 W is not resting: it gets its word
  const hot = hrStep(105, 137, { rest: true });
  assert.equal(ride(hot, 11000, 190000, { hr: 145, watts: 150 }).some(([, s]) => /Heart rate over 137/.test(s)), true);
});

test('H3: told to ease, I did; does it nag before heart rate can show it? Not while it comes down; if it does not, the repeat names an action', () => {
  // heart rate answers an effort over 90-120 s (TrainerRoad): after easing it comes down slowly
  const eased = new Coach({ mode: 'hr', low: 150, high: 160 });
  const a = ride(eased, 0, 240000, (t) => ({ hr: t <= 30000 ? 172 : Math.max(158, 172 - (t - 30000) / 8000), watts: null }));
  assert.deepEqual(a.map(([, s]) => s), ['Heart rate over 160. Ease off.', 'Back in your band.']); // no second nudge on the way down
  const stuck = new Coach({ mode: 'hr', low: 150, high: 160 });
  const b = ride(stuck, 0, 120000, { hr: 172, watts: null });
  assert.deepEqual(b.slice(0, 2).map(([, s]) => s), ['Heart rate over 160. Ease off.', 'Heart rate over 160. Drop a gear.']); // a gear, as the screen's few bpm (F-38)
  const u = new Coach({ mode: 'hr', low: 150, high: 160 });
  const under = ride(u, 0, 120000, { hr: 140, watts: null });
  assert.deepEqual(under.slice(0, 2).map(([, s]) => s), ['Heart rate under 150. Pick it up.', 'Heart rate under 150. Add a gear.']);
});

test('H3: on screen in a heart-rate interval, what is the coach steering by? Effort by feel', () => {
  const vo2 = PLANS.vo2.steps.find((s) => s.kind === 'work');
  const thr = PLANS.threshold.steps.find((s) => s.kind === 'work');
  assert.equal(effortWords(vo2), '6–7 of 10'); // Coggan level 5
  assert.equal(effortWords(thr), '4–5 of 10'); // level 4
  assert.equal(effortWords({ kind: 'work', target: [0.4, 0.5] }), 'under 2 of 10'); // level 1, the lowest
  assert.equal(effortWords({ kind: 'work', target: [0.6, 0.7] }), '2–3 of 10'); // level 2
  assert.equal(effortWords(null), '');
  assert.equal(doLine('work', 'hr', 162, 181, vo2), 'Feel 6–7 of 10'); // no longer than "Hold 162–181 bpm": it shares a row with the countdown
  assert.equal(doLine('work', 'power', 212, 240, vo2), 'Hold 212–240 W'); // power steers itself
  assert.equal(doLine('warmup', 'hr', 114, 133), 'Build to 114–133 bpm'); // long, easy blocks: heart rate can steer
});

test('ho-11: 90 min into a power-coached steady ride with heart rate drifting high, "In your band" says which band', () => {
  const c = new Coach({ mode: 'power', low: 140, high: 170 });
  ride(c, 0, 61000, { hr: 186, watts: 155 });
  assert.equal(c.statusLine(), 'Power in your band. 1 minute in band so far.');
  const h = new Coach({ mode: 'hr', low: 145, high: 160 });
  ride(h, 0, 61000, { hr: 150, watts: 155 });
  assert.equal(h.statusLine(), 'Heart rate in your band. 1 minute in band so far.');
});

test('H2: in heart-rate mode the coached row names the band in bpm, not "Z2–Z3"', async () => {
  const { zoneBarsSvg } = await import('../../src/zone-bars.js');
  const { svg } = zoneBarsSvg({ live: { watts: 150, hr: 150, rpm: 90 }, ftp: 200, maxHr: 190, band: { hr: [145, 160] }, lead: 'hr' });
  assert.match(svg, /target 145\u2013160 bpm/);
  assert.doesNotMatch(svg, /target Z2\u2013Z3/);
});

test('H3 key: recovery power is up to 55% of FTP, both sides of the edge (Coggan level 1)', () => {
  const c = new Coach({ mode: 'hr', low: 105, high: 137 });
  c.anchors = { hr: 190, power: 200 };
  c.watts = 109;
  assert.equal(c.resting(), true);
  c.watts = 110; // 0.55 of FTP is level 2's first watt (zones.ts)
  assert.equal(c.resting(), false);
  c.watts = null;
  assert.equal(c.resting(), false); // no power: nothing to judge the rest by
  c.watts = 80;
  c.anchors = { hr: 190, power: 0 };
  assert.equal(c.resting(), false); // no FTP
  const p = new Coach({ mode: 'power', low: 80, high: 110 });
  p.anchors = { hr: 190, power: 200 };
  p.watts = 80;
  assert.equal(p.resting(), false); // a power ride judges the rest by power already
});

test('H3 key: heart rate on its way is a 5 s trend and 2 bpm or more over 15 s, long after the band moved', () => {
  const at = (zone, trail, { rest = false, watts = 150 }                                     = {}) => {
    const c = new Coach({ mode: 'hr', low: 150, high: 160 });
    c.ceilingOnly = rest;
    c.watts = watts;
    c.longTrail = trail.slice(-16); // as update() keeps them, this reading included
    c.trail = trail.slice(-6);
    return c.isSettling(1e6, zone, trail[trail.length - 1]);
  };
  const climb = (by, n = 16) => Array.from({ length: n }, (_, i) => 140 + (by * i) / 15); // 15 s back to now
  assert.equal(at('below', climb(2)), true); // 2 bpm above the reading 15 s back
  assert.equal(at('below', climb(1.9)), false);
  assert.equal(at('below', climb(4, 15)), false); // under 15 s of readings: not yet a trend
  assert.equal(at('below', [...climb(4).slice(0, 10), 143, 143, 143, 143, 143, 143]), false); // stalled for the last 5 s
  const fall = Array.from({ length: 16 }, (_, i) => 170 - i * 0.25);
  assert.equal(at('above', fall, { rest: true, watts: null }), true); // falling through a rest with no power
  assert.equal(at('above', fall, { rest: true, watts: 150 }), false); // with power, resting() judges the rest
  assert.equal(at('above', fall), false); // over the ceiling in an interval: the nudge stands
  // as update() keeps it: 15 s back, not 16. Climbing 0.125 bpm a second is 1.875 in 15 s: not yet
  const c = new Coach({ mode: 'hr', low: 150, high: 160 });
  for (let t = 0; t <= 30000; t += 1000) c.update(t, { hr: 130 + t / 8000, watts: 150 });
  assert.equal(c.settling, false);
});

test('H3 key: the action words are for a repeat on the same side only', () => {
  const c = new Coach({ mode: 'hr', low: 150, high: 160 });
  ride(c, 0, 30000, { hr: 172 }); // "Ease off"
  ride(c, 31000, 60000, { hr: 155 }); // back in
  assert.deepEqual(ride(c, 61000, 100000, { hr: 172 }).map(([, s]) => s), ['Heart rate over 160. Ease off.']); // a fresh miss, not a repeat
  assert.deepEqual(ride(c, 101000, 150000, { hr: 140 }).map(([, s]) => s), ['Heart rate under 150. Pick it up.']); // the other side: fresh too
});
