/**
 * The workout's arc, as a rider hears it (src/arc.ts, arc evals W-1..W-5):
 * the last interval is called the last, an interval with room left says so as
 * the next one starts, a rest speaks only when heart rate stays up, a fade is
 * called once, and the closing line carries one thing from this ride. Answer keys sit on both
 * sides of every edge the module names.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { headsUpName, roomLeft, ROOM_BPM, stillUpSaid, RecoveryWatch, learnedSaid, fading, RECOVERY_WINDOW_MS, MIN_REST_MS } from '../../src/arc.ts';
import { doneLine, goLine } from '../../src/workout.ts';
import { replay } from '../../tools/replay/replay.mts';

test('Q: Is this the last interval? The heads-up for the final one says so; the others keep their number', () => {
  assert.equal(headsUpName({ kind: 'work', rep: 5 }, 5), 'Last interval, 5 of 5,');
  assert.equal(headsUpName({ kind: 'work', rep: 4 }, 5), 'Interval 4 of 5');
  assert.equal(headsUpName({ kind: 'work', rep: 1 }, 1), 'Interval'); // a one-interval plan has no "last" to count down to
  assert.equal(headsUpName({ kind: 'rest' }, 5), 'Rest');
});

test('Q: Coached by heart rate, could I go harder? Said where it helps, as the next interval starts, and never as a goal', () => {
  assert.equal(roomLeft(181 - ROOM_BPM, 181), true);
  assert.equal(roomLeft(181 - ROOM_BPM + 1, 181), false);
  for (const none of [0, null, NaN]) assert.equal(roomLeft(none, 181), false);
  const work = { kind: 'work', rep: 2, range: [1.06, 1.2] };
  assert.equal(goLine(work, 'hr', 162, 181, true), 'Go. A bit harder than the last one. Stay under 181 beats.');
  assert.doesNotMatch(goLine(work, 'hr', 162, 181), /up to/);
});

test('Q: Does the rest watch keep quiet while heart rate comes down, and speak once when it does not?', () => {
  assert.equal(stillUpSaid(144.4, 137), 'Heart rate still 144 at 2 minutes, over 137. Keep it easy.');
  const w = new RecoveryWatch();
  w.start(1, 137, 180000);
  for (let s = 1; s <= 34; s++) assert.equal(w.tick(1000, 150), null);
  assert.equal(w.tick(1000, 136), null); // coming down as it should is no news
  assert.deepEqual(w.done, [{ sec: 35, after: 1 }]); // kept for the closing line
  // already under the ceiling within 10 s: nothing kept; at the ceiling is not under it
  w.start(2, 137, 180000);
  for (let s = 1; s < 9; s++) w.tick(1000, 137);
  assert.equal(w.tick(1000, 130), null);
  assert.equal(w.done.length, 1);
  // exactly 10 s in is kept
  w.start(2, 137, 180000);
  for (let s = 0; s < 9; s++) w.tick(1000, 150);
  w.tick(1000, 130);
  assert.deepEqual(w.done[1], { sec: 10, after: 2 });
  // still up when the window ends: once
  w.start(3, 137, 180000);
  for (let s = 0; s < 119; s++) assert.equal(w.tick(1000, 150), null);
  assert.equal(w.tick(1000, 150), 'Heart rate still 150 at 2 minutes, over 137. Keep it easy.');
  assert.equal(w.tick(1000, 150), null);
  // a rest too short to judge is never watched
  w.start(4, 137, MIN_REST_MS - 1);
  for (let s = 0; s < 20; s++) w.tick(1000, s < 15 ? 150 : 130);
  assert.equal(w.done.length, 2);
  w.start(5, 137, MIN_REST_MS);
  for (let s = 0; s < 20; s++) w.tick(1000, s < 15 ? 150 : 130);
  assert.deepEqual(w.done.at(-1), { sec: 16, after: 5 });
  assert.deepEqual(w.fastest(), { sec: 10, after: 2 });
});

test('Q: I am fading in an interval coached by heart rate. Does anyone tell me? Once, and only when it is true', () => {
  const held = Array(90).fill(185);
  const fade = Array.from({ length: 90 }, (_, i) => 190 - i * 0.4);
  assert.equal(fading(held), false);
  assert.equal(fading(fade), true);
  assert.equal(fading(fade.slice(0, 59)), false); // too soon to tell
  assert.equal(fading([...Array(15).fill(260), ...Array(75).fill(185)]), false); // a hard first few strokes are not the level
  const said = (persona) => replay({ persona, plan: 'vo2', mode: 'hr' }).lines.filter((l) => l.spoken && /fading/.test(l.text)).length;
  assert.equal(said('steady'), 0);
  const n = said('fader');
  assert.ok(n > 0 && n <= 5, `a rider who loses power in every interval hears it, once in each at most: ${n}`);
});

test('Q: What did I learn from this workout? The closing line carries one number from the ride', () => {
  assert.equal(learnedSaid({ mode: 'power', checks: [{ watts: 220 }, { watts: 225 }] }), ' Intervals averaged 223 watts.');
  assert.equal(learnedSaid({ mode: 'hr', checks: [], fastest: { sec: 35, after: 2 }, peak: 179 }), ' Fastest recovery: 35 seconds, after interval 2.');
  assert.equal(learnedSaid({ mode: 'hr', checks: [], fastest: null, peak: 179 }), ' Heart rate peaked at 179 beats.');
  assert.equal(learnedSaid({ mode: 'hr', checks: [], fastest: null, peak: 0 }), '');
  assert.equal(doneLine({ mode: 'hr', checks: [], ridden: 5, reps: 5, learned: ' Heart rate peaked at 179 beats.' }), 'Workout done: all 5 intervals ridden. Heart rate peaked at 179 beats. Ride easy as long as you like.');
  assert.equal(doneLine({ mode: 'hr', checks: [], ridden: 5, reps: 5 }), 'Workout done: all 5 intervals ridden. Ride easy as long as you like.');
});

test('Q: Over a whole heart-rate VO2 workout, does the coach mark the last interval, and stay quiet in a rest that goes as it should?', () => {
  const r = replay({ persona: 'steady', plan: 'vo2', mode: 'hr' });
  const said = r.lines.filter((l) => l.spoken);
  assert.ok(said.some((l) => /^Last interval, 5 of 5, in 10 seconds/.test(l.text)));
  assert.deepEqual(said.filter((l) => l.kind === 'step' && /\bwatts\b/.test(l.text)).map((l) => l.text), []);
  assert.equal(said.filter((l) => /^Heart rate down under/.test(l.text)).length, 0);
  assert.match(said.find((l) => /Workout done/.test(l.text)).text, /Fastest recovery: \d+ seconds, after interval \d\./);
  assert.equal(r.score.contradictions, 0);
});

test('arc edges pinned (planted-bug check): rounding, windows, ties', () => {
  // rounding: halves round up, never down
  assert.equal(stillUpSaid(144.6, 137), 'Heart rate still 145 at 2 minutes, over 137. Keep it easy.');
  assert.equal(learnedSaid({ mode: 'hr', checks: [], peak: 178.6 }), ' Heart rate peaked at 179 beats.');
  assert.equal(learnedSaid({ mode: 'hr', checks: [], peak: 1 }), ' Heart rate peaked at 1 beats.'); // any real reading counts
  assert.equal(learnedSaid({ mode: 'power', checks: [{ watts: 1 }] }), ' Intervals averaged 1 watts.');
  assert.equal(learnedSaid({ mode: 'power', checks: [] }), '');
  assert.equal(RECOVERY_WINDOW_MS, 120000);
  assert.equal(MIN_REST_MS, 30000);
  // fastest keeps the earlier of two ties
  const t = new RecoveryWatch();
  t.done = [{ sec: 30, after: 1 }, { sec: 30, after: 2 }, { sec: 45, after: 3 }];
  assert.deepEqual(t.fastest(), { sec: 30, after: 1 });
  assert.equal(new RecoveryWatch().fastest(), null);
});

test('Q: Inside a long interval, how far in am I? Halfway and the last minute are said', async () => {
  const { halfwaySaid, midDue, LAST_MINUTE_SAID, MID_MIN_MS } = await import('../../src/arc.ts');
  assert.equal(halfwaySaid({ leftMs: 90000 }), 'Halfway, 90 seconds left.');
  assert.equal(halfwaySaid({ leftMs: 119000 }), 'Halfway, 119 seconds left.');
  assert.equal(halfwaySaid({ leftMs: 120000 }), 'Halfway, 2 minutes left.');
  assert.equal(halfwaySaid({ leftMs: 240000 }), 'Halfway, 4 minutes left.');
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

test('arc edges pinned: the halfway guard at 70 s', async () => {
  const { midDue } = await import('../../src/arc.ts');
  assert.equal(midDue({ ms: 140002, leftMs: 70001, last: true, saidHalf: false, saidLast: false }), 'half');
});

test('Q: In the quick demo, does a recovery report ever land between the heads-up and the go?', () => {
  for (const mode of ['hr', 'power'] as const) {
    const r = replay({ persona: 'steady', plan: 'vo2', mode, quick: true });
    const said = r.lines.filter((l) => l.spoken);
    for (const h of said.filter((l) => /in 10 seconds/.test(l.text))) {
      const go = said.find((l) => l.t > h.t && l.kind === 'step');
      const between = said.filter((l) => l.t > h.t && go && l.t < go.t && /^Heart rate (down|still)/.test(l.text));
      assert.deepEqual(between.map((l) => l.text), [], `${mode} after heads-up at ${h.t}`);
    }
  }
});
