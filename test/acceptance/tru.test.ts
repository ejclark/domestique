/**
 * tru (issue #4): severity 3 findings from the system review and the
 * held-out judge (ho-08, ho-11, ho-05, ho-13, ho-14), plus H3's remainder,
 * as rider questions with answer keys worked out from the stated rules.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { watchItems, spokenFor, lossLine, fallbackTarget, recentWatts } from '../../src/spotlight.ts';
import { lostDoLine, hrPlanNote } from '../../src/instructions.ts';
import { goLine, restLine, headsUpRange, doneLine } from '../../src/workout.ts';
import { PLANS, Plan } from '../../src/plan.ts';
import { trainedLine } from '../../src/trained.ts';
import { ridePurpose } from '../../src/purpose.ts';
import { ridersSvg } from '../../src/riders-draw.ts';
import { stopNote } from '../../src/ride-bar.ts';
import { holdLabel } from '../../src/kit/hold/end.ts';
import { madeUp } from '../../tools/types/made-up.mts';

const anchors = { hr: 190, lthr: 173, power: 200 };
const snap = { driftPct: null };
const vo2Work = () => {
  const p = new Plan(PLANS.vo2.steps);
  p.tick(600000, true);
  return p.current();
};

// ho-11 "Heart rate 186 on my steady 140–170 W ride, an hour in. Anything to watch?"
// Key: yes. 186 is 98% of max 190 (Garmin zone 5, "unsustainable for long") and over threshold 173:
// the watch line says so plainly, with the action, whatever is coached; never "All clear".
test('ho-11: near-max heart rate on a steady ride surfaces plainly, power coached or heart rate coached', () => {
  const live = { hr: 186, watts: 155, rpm: 88, leftPct: 50 };
  for (const [mode, zone] of [['power', 'in'], ['hr', 'above']] as const) {
    const items = watchItems({ live, snap, mode, zone, phase: 'rolling', anchors, step: null });
    assert.equal(items[0].key, 'near-max', mode);
    assert.equal(items[0].tone, 'warn'); // amber: act now (brand)
    assert.equal(items[0].act, true);
    assert.match(items[0].text, /186/);
    assert.match(items[0].text, /max 190/);
    // ease off to a number (F-35): level 2's top on a 200 W FTP, said the same on screen and aloud
    assert.match(items[0].text, /ease to about 150 W$/);
    assert.match(spokenFor(items[0], live, snap), /^Heart rate 186, near your max of 190\. Ease to about 150 watts\.$/);
  }
  // over the set max says so (the max may be set low; H25 asks about it after the ride)
  const over = watchItems({ live: { ...live, hr: 192 }, snap, mode: 'power', zone: 'in', phase: 'rolling', anchors });
  assert.match(over[0].text, /192, over your max 190/);
});

// "My steady ride sits at 175 with threshold 173. Is that a warning?" Key: no, not above Friel's zone 5a (102% of threshold).
// "Heart rate 186 in a VO2 interval?" Key: not an ease-off: a VO2 interval is meant to get there, but it's
// named calmly, never "All clear" (F-3); in a rest it says let it come down.
test('ho-11: no near-max line at threshold on a steady ride; a calm line in a hard interval or a rest', () => {
  const at = (hr, step, a = anchors) => watchItems({ live: { hr, watts: 150, rpm: 88, leftPct: 50 }, snap, mode: 'power', zone: 'in', phase: 'rolling', anchors: a, step }).map((i) => i.key);
  assert.deepEqual(at(175, null), []);
  assert.deepEqual(at(176, null), []); // 101.7% of 173
  assert.deepEqual(at(177, null), ['near-max']); // 102.3% of 173
  assert.deepEqual(at(171, null, madeUp({ hr: 190, power: 200 })), ['near-max']); // no threshold set: Garmin zone 5 from 90% of max
  assert.deepEqual(at(170, null, madeUp({ hr: 190, power: 200 })), []);
  const calm = (hr, step) => watchItems({ live: { hr, watts: 150, rpm: 88, leftPct: 50 }, snap, mode: 'power', zone: 'in', phase: 'rolling', anchors, step }).map((i) => [i.key, i.tone, i.text]);
  assert.deepEqual(calm(186, vo2Work()), [['near-max', 'calm', 'Heart rate 186, near your max 190: normal in a hard interval']]);
  const p = new Plan(PLANS.vo2.steps);
  p.tick(600000, true);
  p.tick(200000, true); // 20 s into the rest after interval 1
  assert.equal(p.current().kind, 'rest');
  assert.deepEqual(calm(186, p.current()), [['near-max', 'calm', 'Heart rate 186, near your max 190: spin easy and let it come down']]);
  const t = new Plan(PLANS.tempo.steps);
  t.tick(600000, true); // a 20 min tempo block is a steady effort
  assert.deepEqual(at(186, t.current()), ['near-max']);
});

// ho-08 "Heart-rate ride, the strap went quiet 50 s ago. What do I ride to now?"
// Key: the stale drift warning is gone, and the screen and voice give the fallback: the power
// that held heart rate in band just before (about 128 W), or the step's power, else effort by feel.
test('ho-08: a lost strap drops its stale warning and gives a power fallback, else effort by feel', () => {
  const live = { hr: null, watts: 129, rpm: 88, leftPct: 50 };
  const steady = fallbackTarget({ mode: 'hr', kind: 'hr', step: null, ftp: 200, powerOk: true, recentW: 128.4 });
  const items = watchItems({ live, snap: { driftPct: 6.9 }, mode: 'hr', zone: null, phase: 'rolling', lost: ['hr'], anchors, fallback: steady });
  assert.deepEqual(items.map((i) => i.key), ['lost-hr']);
  assert.equal(items[0].text, 'No heart rate signal: ride by power, about 128 W');
  assert.equal(lossLine('hr', 'lost', { mode: 'hr', planned: false, fallback: steady }).say, 'Keep riding, heart rate lost. Go by power: about 128 watts.');
  assert.equal(lostDoLine(steady), 'By power: about 128 W');
  // in a workout: the step's own power target
  const work = fallbackTarget({ mode: 'hr', kind: 'hr', step: vo2Work(), ftp: 200, powerOk: true, recentW: 150 });
  assert.equal(lossLine('hr', 'lost', { mode: 'hr', planned: true, fallback: work }).screen, 'No heart rate signal: ride by power, 212–240 W');
  assert.equal(lostDoLine(work), 'By power: 212–240 W');
  // no power either: effort by feel, in a few words
  const feel = fallbackTarget({ mode: 'hr', kind: 'hr', step: vo2Work(), ftp: 200, powerOk: false, recentW: null });
  assert.equal(lossLine('hr', 'lost', { mode: 'hr', planned: true, fallback: feel }).screen, 'No heart rate signal: ride by feel, 6–7 of 10 (10 = all out)');
  assert.equal(lostDoLine(feel), 'By feel: 6–7 of 10');
  const bare = fallbackTarget({ mode: 'hr', kind: 'hr', step: null, ftp: 200, powerOk: false, recentW: null });
  assert.equal(lostDoLine(bare), 'By feel: same effort');
  // the power meter lost on a power ride keeps "ride by feel", with the step's feel when it has one
  assert.equal(lossLine('power', 'lost', { mode: 'power', planned: true, fallback: fallbackTarget({ mode: 'power', kind: 'power', step: vo2Work(), ftp: 200, powerOk: false }) }).screen, 'No power signal: keep the effort by feel, 6–7 of 10 (10 = all out)');
  // a power meter lost on a heart-rate ride drops the drift line too (it needs both)
  assert.deepEqual(watchItems({ live, snap: { driftPct: 6.9 }, mode: 'hr', zone: 'in', phase: 'rolling', lost: ['power'], anchors }).map((i) => i.key), ['lost-power']);
});

test('ho-08: the power fallback is the average of the minute before the strap went quiet', () => {
  const samples = [];
  for (let t = 0; t <= 120; t++) samples.push({ t: t * 1000, watts: t < 60 ? 200 : 128, hr: 150 });
  assert.equal(recentWatts(samples, 120000), 128);
  assert.equal(recentWatts([{ t: 0, watts: null }], 1000), null);
});

// H3 "Coached by heart rate: what do the step lines tell me?"
test('H3: heart-rate step lines give effort by feel, rests with no number, and a report at the end', () => {
  const work = vo2Work();
  assert.equal(goLine(work, 'hr', 162, 181), 'Go. Feel 6 to 7 of 10. Stay under 181 beats.');
  assert.equal(goLine(work, 'power', 212, 240), 'Go. 212 to 240 watts.');
  assert.equal(restLine('hr', 137), 'Rest. Spin easy.');
  assert.equal(restLine('power', 110), 'Rest. Ease under 110 watts.');
  assert.equal(headsUpRange(work, 'hr', 162, 181), 'Then 6 to 7 out of 10, for 3 minutes.');
  assert.equal(headsUpRange({ kind: 'rest' }, 'hr', 105, 137), '');
  assert.equal(headsUpRange({ kind: 'rest' }, 'power', 80, 110), '');
  assert.equal(headsUpRange(work, 'power', 212, 240), 'Then 212 to 240 watts, for 3 minutes.');
  // the close reports, never praises
  assert.equal(doneLine({ mode: 'power', checks: [{ watts: 238, band: [212, 240] }, { watts: 212, band: [212, 240] }, { watts: 187, band: [212, 240] }], reps: 5 }), 'Workout done: 2 of 3 intervals on target, of 5 planned. Ride easy as long as you like.');
  assert.equal(doneLine({ mode: 'hr', checks: [1, 2, 3, 4, 5].map(() => ({ watts: 200, band: [212, 240] })), reps: 5 }), 'Workout done: all 5 intervals ridden. Ride easy as long as you like.');
  for (const l of [doneLine({ mode: 'hr', checks: [], reps: 5 }), doneLine({ mode: 'power', checks: [], reps: 5 })]) assert.doesNotMatch(l, /Nice work/);
});

// H3 "Can heart rate coach the 5 × 3 min VO2?" Key: it says so where you pick: by feel and time, heart rate lags 90–120 s.
test('H3: a short-interval plan says, by heart rate, that it goes by feel', () => {
  assert.match(hrPlanNote(PLANS.vo2), /3 min efforts go by feel/);
  assert.match(hrPlanNote(PLANS.vo2), /90.120 s/);
  for (const k of ['steady', 'tempo', 'sweetspot', 'threshold']) assert.equal(hrPlanNote(PLANS[k]), '', k);
});

// ho-14 "VO2 cut at 3 of 5 (238, 212, 187 W), 48 s of it over 242 W. What did it train, and what do I change?"
// Key: VO2 max (the seconds over Z5 were the top of VO2 efforts), and pacing: start nearer the band's bottom.
test('ho-14: a cut-short VO2 workout trains VO2 max and gets pacing advice', () => {
  const z = (o) => Array.from({ length: 7 }, (_, i) => o[i] ?? 0);
  assert.equal(trainedLine(z({ 3: 200, 4: 420, 5: 48 })).name, 'VO2 max');
  assert.equal(trainedLine(z({ 3: 200, 4: 150, 5: 48 })).name, 'VO2 max'); // one cut-short effort, its top spilled over
  assert.equal(trainedLine(z({ 4: 30, 5: 200 })).name, 'anaerobic capacity'); // most hard time over 121%: anaerobic
  const p = ridePurpose({ checks: [238, 212, 187].map((watts) => ({ watts, band: [212, 240] })), maxHr: 190, ftp: 200 });
  assert.match(p.headline, /Pacing tip: start the first one a little easier, near 212 W, so the last can hold it\./);
});

// ho-05 "Sam's row says signal lost. Do I stop?" Key: no, only Sam's link dropped; your ride carries on.
test('ho-05: a partner\'s lost signal says your ride carries on', () => {
  assert.match(ridersSvg([{ name: 'Sam', you: false, stale: true, zone: -1, zoneFrac: 0, pct: '--', hr: '--', rpm: '--', watts: '' }]), /signal lost · your ride carries on/);
});

// ho-13 "If I hold to stop now, do I lose the ride?" Key: no, you then choose to save or discard it (practice rides aren't saved).
// F-6: next to the button, how long to hold and, plainly, that saving or discarding comes next.
test('ho-13, F-6: the stop button says how long to hold, and its note says you then save or discard', () => {
  assert.equal(holdLabel('finish'), 'Hold 1 second to finish');
  assert.equal(holdLabel('finish'), 'Hold 1 second to finish');
  assert.equal(stopNote(false), 'Then save it or discard it');
  assert.equal(stopNote(true), 'Practice ride: not saved');
});
