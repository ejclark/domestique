/**
 * The workout's arc, as a rider hears it (src/arc.js, arc evals W-1..W-5):
 * the last interval is called the last, a heart-rate interval is graded in
 * beats, each heart-rate rest says how fast the beats came down, and the
 * closing line carries one thing from this ride. Answer keys sit on both
 * sides of every edge the module names.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { headsUpName, peakSaid, downSaid, stillUpSaid, RecoveryWatch, learnedSaid, RECOVERY_WINDOW_MS, MIN_REST_MS, SAME_SEC } from '../../src/arc.js';
import { doneLine } from '../../src/workout.js';
import { replay } from '../../tools/replay/replay.mjs';

test('Q: Is this the last interval? The heads-up for the final one says so; the others keep their number', () => {
  assert.equal(headsUpName({ kind: 'work', rep: 5 }, 5), 'Last interval, 5 of 5,');
  assert.equal(headsUpName({ kind: 'work', rep: 4 }, 5), 'Interval 4 of 5');
  assert.equal(headsUpName({ kind: 'work', rep: 1 }, 1), 'Interval 1 of 1'); // a one-interval plan has no "last" to count down to
  assert.equal(headsUpName({ kind: 'rest' }, 5), 'Rest');
});

test('Q: Coached by heart rate, how did that interval go? Told in beats against my ceiling, never watts', () => {
  assert.equal(peakSaid(175, 181, true), ' That one peaked at 175 beats, 6 under your 181 ceiling: room to build in the next one.');
  assert.equal(peakSaid(176, 181, true), ' That one peaked at 176 beats, at the top of your band.'); // 5 under: at the top
  assert.equal(peakSaid(170, 181, false), ' That one peaked at 170 beats, 11 under your 181 ceiling.'); // no next one to build in
  assert.equal(peakSaid(173, 181, true, true), ' Peaked at 173, still under 181.'); // said short the second time
  assert.equal(peakSaid(0, 181, true), '');
  assert.equal(peakSaid(null, 181, true), '');
  for (const s of [peakSaid(175, 181, true), peakSaid(176, 181, true)]) assert.doesNotMatch(s, /watts/);
});

test('Q: How fast did my heart rate come down in this rest, against my first rest?', () => {
  assert.equal(downSaid(40, 137, null), 'Heart rate down under 137 in 40 seconds.');
  assert.equal(downSaid(40, 137, { sec: 40 + SAME_SEC - 1, after: 1 }), 'Heart rate down under 137 in 40 seconds, about as fast as after interval 1.');
  assert.equal(downSaid(40, 137, { sec: 40 + SAME_SEC, after: 1 }), 'Heart rate down under 137 in 40 seconds, 10 seconds faster than after interval 1.');
  assert.equal(downSaid(60, 137, { sec: 40, after: 1 }), 'Heart rate down under 137 in 60 seconds, 20 seconds slower than after interval 1.');
  assert.equal(stillUpSaid(144.4, 137), 'Heart rate still 144 at 2 minutes, over 137. Keep it easy.');
});

test('Q: Does the rest watch speak once, at the right moment, and stay quiet when there is nothing to report?', () => {
  const w = new RecoveryWatch();
  w.start(1, 137, 180000);
  assert.equal(w.tick(1000, 170), null);
  let said = null;
  for (let s = 2; s <= 35 && !said; s++) said = w.tick(1000, s < 35 ? 150 : 136);
  assert.equal(said, 'Heart rate down under 137 in 35 seconds.');
  assert.equal(w.tick(1000, 130), null); // once per rest
  // already under the ceiling within 10 s: nothing to report, and nothing kept
  w.start(2, 137, 180000);
  for (let s = 1; s < 9; s++) w.tick(1000, 150); // 8 s up, under at 9 s: one side of the 10 s edge
  assert.equal(w.tick(1000, 130), null);
  assert.equal(w.done.length, 1);
  // still up when the promised window ends
  w.start(3, 137, 180000);
  let up = null;
  for (let ms = 0; ms < RECOVERY_WINDOW_MS && !up; ms += 1000) up = w.tick(1000, 150);
  assert.equal(up, 'Heart rate still 150 at 2 minutes, over 137. Keep it easy.');
  // a rest too short to judge is never watched
  w.start(4, 137, MIN_REST_MS - 1);
  for (let s = 0; s < 20; s++) assert.equal(w.tick(1000, s < 15 ? 150 : 130), null);
  w.start(5, 137, MIN_REST_MS);
  let any = null;
  for (let s = 0; s < 20 && !any; s++) any = w.tick(1000, s < 15 ? 150 : 130);
  assert.match(any, /^Heart rate down under 137 in 16 seconds/);
  assert.deepEqual(w.fastest(), { sec: 16, after: 5 });
});

test('Q: What did I learn from this workout? The closing line carries one number from the ride', () => {
  assert.equal(learnedSaid({ mode: 'power', checks: [{ watts: 220 }, { watts: 225 }] }), ' Intervals averaged 223 watts.');
  assert.equal(learnedSaid({ mode: 'hr', checks: [], fastest: { sec: 35, after: 2 }, peak: 179 }), ' Fastest recovery: 35 seconds, after interval 2.');
  assert.equal(learnedSaid({ mode: 'hr', checks: [], fastest: null, peak: 179 }), ' Heart rate peaked at 179 beats.');
  assert.equal(learnedSaid({ mode: 'hr', checks: [], fastest: null, peak: 0 }), '');
  assert.equal(doneLine({ mode: 'hr', checks: [], ridden: 5, reps: 5, learned: ' Heart rate peaked at 179 beats.' }), 'Workout done: all 5 intervals ridden. Heart rate peaked at 179 beats. Ride easy as long as you like.');
  assert.equal(doneLine({ mode: 'hr', checks: [], ridden: 5, reps: 5 }), 'Workout done: all 5 intervals ridden. Ride easy as long as you like.');
});

test('Q: Over a whole heart-rate VO2 workout, does the coach mark the last interval, grade in beats and report each rest?', () => {
  const r = replay({ persona: 'steady', plan: 'vo2', mode: 'hr' });
  const said = r.lines.filter((l) => l.spoken);
  assert.ok(said.some((l) => /^Last interval, 5 of 5, in 10 seconds/.test(l.text)));
  assert.deepEqual(said.filter((l) => l.kind === 'step' && /\bwatts\b/.test(l.text)).map((l) => l.text), []);
  assert.equal(said.filter((l) => /^Heart rate (down under|still) \d+/.test(l.text)).length, 4); // one per rest
  assert.match(said.find((l) => /Workout done/.test(l.text)).text, /Fastest recovery: \d+ seconds, after interval \d\./);
  assert.equal(r.score.contradictions, 0);
});

test('arc edges pinned (planted-bug check): rounding, windows, the 10 s floor, ties', () => {
  // rounding: halves round up, never down
  assert.equal(peakSaid(174.6, 181, false), ' That one peaked at 175 beats, 6 under your 181 ceiling.');
  assert.equal(peakSaid(175.6, 181, false), ' That one peaked at 176 beats, at the top of your band.');
  assert.equal(stillUpSaid(144.6, 137), 'Heart rate still 145 at 2 minutes, over 137. Keep it easy.');
  assert.equal(learnedSaid({ mode: 'hr', checks: [], peak: 178.6 }), ' Heart rate peaked at 179 beats.');
  assert.equal(learnedSaid({ mode: 'hr', checks: [], peak: 1 }), ' Heart rate peaked at 1 beats.'); // any real reading counts
  assert.equal(learnedSaid({ mode: 'power', checks: [{ watts: 1 }] }), ' Intervals averaged 1 watts.');
  assert.equal(learnedSaid({ mode: 'power', checks: [] }), '');
  // faster or slower: a gap of exactly SAME_SEC is said, either way
  assert.equal(downSaid(50, 137, { sec: 40, after: 1 }), 'Heart rate down under 137 in 50 seconds, 10 seconds slower than after interval 1.');
  assert.equal(downSaid(40, 137, { sec: 40, after: 2 }), 'Heart rate down under 137 in 40 seconds, about as fast as after interval 2.');
  assert.equal(RECOVERY_WINDOW_MS, 120000);
  assert.equal(MIN_REST_MS, 30000);
  assert.equal(SAME_SEC, 10);
  const w = new RecoveryWatch();
  // at the ceiling is not under it
  w.start(1, 137, 180000);
  for (let s = 0; s < 20; s++) assert.equal(w.tick(1000, 137), null);
  assert.match(w.tick(1000, 136), /^Heart rate down under 137 in 21 seconds\.$/); // 21 ticks of 1 s
  // exactly 10 s in is reported; 1.5 s ticks round to whole seconds
  w.start(2, 137, 180000);
  for (let s = 0; s < 9; s++) w.tick(1000, 150);
  assert.match(w.tick(1000, 130), /in 10 seconds, 11 seconds faster than after interval 1\./);
  w.start(3, 137, 180000);
  for (let s = 0; s < 7; s++) w.tick(1500, 150);
  assert.match(w.tick(1500, 130), /in 12 seconds, about as fast as after interval 1\./);
  // the window: 119 s up is not yet 2 minutes; 120 s is
  w.start(4, 137, 180000);
  for (let s = 0; s < 119; s++) assert.equal(w.tick(1000, 150), null);
  assert.match(w.tick(1000, 150), /^Heart rate still 150 at 2 minutes/);
  // fastest keeps the earlier of two ties
  const t = new RecoveryWatch();
  t.done = [{ sec: 30, after: 1 }, { sec: 30, after: 2 }, { sec: 45, after: 3 }];
  assert.deepEqual(t.fastest(), { sec: 30, after: 1 });
  assert.equal(new RecoveryWatch().fastest(), null);
});

test('Q: Inside a long interval, how far in am I and where is my heart rate? Halfway and the last minute are said', async () => {
  const { halfwaySaid, midDue, LAST_MINUTE_SAID, MID_MIN_MS } = await import('../../src/arc.js');
  assert.equal(halfwaySaid({ mode: 'power', leftMs: 90000 }), 'Halfway, 90 seconds left.');
  assert.equal(halfwaySaid({ mode: 'power', leftMs: 119000 }), 'Halfway, 119 seconds left.');
  assert.equal(halfwaySaid({ mode: 'power', leftMs: 120000 }), 'Halfway, 2 minutes left.');
  assert.equal(halfwaySaid({ mode: 'power', leftMs: 240000, hr: 160 }), 'Halfway, 4 minutes left.'); // by power, no beats
  assert.equal(halfwaySaid({ mode: 'hr', leftMs: 90000, hr: 170.6 }), 'Halfway, 90 seconds left. Heart rate 171.');
  assert.equal(halfwaySaid({ mode: 'hr', leftMs: 90000, hr: 171, lastPeak: 172.4 }), 'Halfway, 90 seconds left. Heart rate 171; the last one peaked at 172.');
  assert.equal(halfwaySaid({ mode: 'hr', leftMs: 90000, hr: null, lastPeak: 172 }), 'Halfway, 90 seconds left.');
  assert.equal(LAST_MINUTE_SAID, 'Last minute of the last one.');
  assert.equal(MID_MIN_MS, 120000);
  const at = (o) => midDue({ ms: 180000, last: false, saidHalf: false, saidLast: false, ...o });
  assert.equal(at({ ms: MID_MIN_MS - 1, leftMs: 59000 }), null); // too short for a halfway
  assert.equal(at({ ms: MID_MIN_MS, leftMs: 60000 }), 'half');
  assert.equal(at({ leftMs: 90001 }), null);
  assert.equal(at({ leftMs: 90000 }), 'half');
  assert.equal(at({ leftMs: 80001 }), 'half');
  assert.equal(at({ leftMs: 80000 }), null); // a halfway 10 s late is stale
  assert.equal(at({ leftMs: 90000, saidHalf: true }), null);
  // the last interval: its last minute, and no halfway crowding it
  assert.equal(at({ last: true, leftMs: 60001 }), null);
  assert.equal(at({ last: true, leftMs: 60000 }), 'last');
  assert.equal(at({ last: true, leftMs: 50001 }), 'last');
  assert.equal(at({ last: true, leftMs: 50000 }), null);
  assert.equal(at({ last: true, leftMs: 60000, saidLast: true }), null);
  assert.equal(midDue({ ms: 120000, leftMs: 60000, last: true, saidHalf: false, saidLast: false }), 'last'); // 2 min: halfway is the last minute
  assert.equal(midDue({ ms: 140000, leftMs: 70000, last: true, saidHalf: false, saidLast: false }), null); // halfway within 10 s of the last minute: wait for it
  assert.equal(midDue({ ms: 142000, leftMs: 71000, last: true, saidHalf: false, saidLast: false }), 'half');
});

test('arc edges pinned: the last peak only when real, rounded half up; the halfway guard at 70 s', async () => {
  const { halfwaySaid, midDue } = await import('../../src/arc.js');
  assert.equal(halfwaySaid({ mode: 'hr', leftMs: 90000, hr: 171, lastPeak: 0 }), 'Halfway, 90 seconds left. Heart rate 171.');
  assert.equal(halfwaySaid({ mode: 'hr', leftMs: 90000, hr: 171, lastPeak: 1 }), 'Halfway, 90 seconds left. Heart rate 171; the last one peaked at 1.');
  assert.equal(halfwaySaid({ mode: 'hr', leftMs: 90000, hr: 171, lastPeak: 172.6 }), 'Halfway, 90 seconds left. Heart rate 171; the last one peaked at 173.');
  assert.equal(halfwaySaid({ mode: 'hr', leftMs: 90000, hr: 171, lastPeak: Infinity }), 'Halfway, 90 seconds left. Heart rate 171.');
  assert.equal(midDue({ ms: 140002, leftMs: 70001, last: true, saidHalf: false, saidLast: false }), 'half');
});

test('Q: In the quick demo, does a recovery report ever land between the heads-up and the go?', () => {
  for (const mode of ['hr', 'power']) {
    const r = replay({ persona: 'steady', plan: 'vo2', mode, quick: true });
    const said = r.lines.filter((l) => l.spoken);
    for (const h of said.filter((l) => /in 10 seconds/.test(l.text))) {
      const go = said.find((l) => l.t > h.t && l.kind === 'step');
      const between = said.filter((l) => l.t > h.t && go && l.t < go.t && /^Heart rate (down|still)/.test(l.text));
      assert.deepEqual(between.map((l) => l.text), [], `${mode} after heads-up at ${h.t}`);
    }
  }
});
