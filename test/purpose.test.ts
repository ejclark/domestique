// The "productive" headline follows what the ride was meant to do (Eric, Dec 19):
// an easy ride is judged on keeping heart rate down, intervals on hitting their
// targets and holding up, a pushing ride on holding up, and growth against the
// rider's own past rides, never an outside ceiling alone.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ridePurpose, purposeKind } from '../src/purpose.ts';
import { madeUp } from '../tools/types/made-up.mts';

const MIN = 60000;
const aim = (mode, low, high, inM, belowM, aboveM) => ({ mode, low, high, inBandMs: inM * MIN, belowMs: belowM * MIN, aboveMs: aboveM * MIN, activeMs: (inM + belowM + aboveM) * MIN });
const day = Date.UTC(2026, 11, 12, 15);

test('an easy heart-rate band is an easy ride; a band at threshold is a steady one', () => {
  assert.equal(purposeKind({ aim: aim('hr', 120, 140, 1, 0, 0), maxHr: 190, ftp: 200 }), 'easy');
  assert.equal(purposeKind({ aim: aim('hr', 170, 176, 1, 0, 0), maxHr: 190, ftp: 200 }), 'steady');
  assert.equal(purposeKind({ aim: aim('power', 110, 150, 1, 0, 0), maxHr: 190, ftp: 200 }), 'easy');
  assert.equal(purposeKind({ aim: aim('power', 170, 190, 1, 0, 0), maxHr: 190, ftp: 200 }), 'steady');
  assert.equal(purposeKind({ checks: [{ watts: 220, band: [212, 240] }], maxHr: 190, ftp: 200 }), 'intervals');
  assert.equal(purposeKind({ aim: aim('power', 170, 190, 1, 0, 0), efforts: [{ watts: 236, sec: 240 }, { watts: 230, sec: 240 }], maxHr: 190, ftp: 200 }), 'push');
  // an easy band with hard efforts was still meant to be easy: it is judged as easy
  assert.equal(purposeKind({ aim: aim('hr', 120, 140, 1, 0, 0), efforts: [{ watts: 236, sec: 240 }, { watts: 230, sec: 240 }], maxHr: 190, ftp: 200 }), 'easy');
  assert.equal(purposeKind({ maxHr: 190, ftp: 200 }), null);
});

test('easy ride: says whether heart rate stayed down, and against your own last easy ride', () => {
  const p = ridePurpose({ aim: aim('hr', 120, 140, 52, 2, 6), maxHr: 190, ftp: 200, past: [{ at: day, purpose: { kind: 'easy', mode: 'hr', share: 72 } }], timeZone: 'UTC' });
  assert.equal(p.headline, 'Easy ride: heart rate in your 120–140 bpm band for 87% of the ride, over it 10%, under it 3%.');
  assert.equal(p.growth, 'Up from 72% in band on Dec 12.');
  assert.equal(p.share, 87);
  const hot = ridePurpose({ aim: aim('hr', 120, 140, 20, 0, 40), maxHr: 190, ftp: 200 });
  assert.equal(hot.headline, 'Harder than an easy ride: heart rate over your 120–140 bpm band for 67% of the ride, in it 33%.');
  assert.equal(hot.growth, '');
});

test('steady ride at threshold: time held in the band, by power or heart rate', () => {
  const p = ridePurpose({ aim: aim('hr', 170, 176, 58, 27, 5), maxHr: 190, ftp: 200 });
  assert.equal(p.headline, 'Steady ride: held your 170–176 bpm band for 64% of the ride; under it 30%, over it 6%.');
  const w = ridePurpose({ aim: aim('power', 170, 190, 10, 30, 0), maxHr: 190, ftp: 200 });
  assert.equal(w.headline, 'Steady ride: mostly under your 170–190 W band, 75% of the ride; in it 25%.');
});

test('intervals: how many hit their target, and whether the last held up against the first', () => {
  const band = [212, 240];
  const p = ridePurpose({ checks: madeUp([226, 228, 224, 214, 200].map((watts) => ({ watts, band }))), maxHr: 190, ftp: 200, lastRun: { at: day, avgDiff: 5 }, timeZone: 'UTC' });
  // F-42: 200 W on a 212–240 W band is 100% of FTP, Coggan's Z4: it still counts, as threshold
  assert.equal(p.headline, 'Workout: 4 of 5 intervals on target; the last was 12% under the first, a possible sign of tiring. Interval 5 still counts, though it averaged threshold power (Z4), not VO2 max; no need to redo it.');
  assert.equal(p.growth, '5 W more per interval than last time (Dec 12).');
  const all = ridePurpose({ checks: madeUp([226, 228, 226].map((watts) => ({ watts, band }))), maxHr: 190, ftp: 200 });
  assert.equal(all.headline, 'Workout: all 3 intervals on target, and they held steady first to last.');
});

test('pushing ride: holding up, and growth against your own last pushing ride of similar efforts', () => {
  const efforts = [236, 236, 235, 237, 226, 217].map((watts) => ({ watts, sec: 240 }));
  const past = [
    { at: day - 86400000 * 3, purpose: { kind: 'push', effortW: 220, effortSec: 240 } },
    { at: day, purpose: { kind: 'push', effortW: 225, effortSec: 230 } },
    { at: day + 3600000, purpose: { kind: 'push', effortW: 300, effortSec: 30 } }, // sprints: not comparable
  ];
  const p = ridePurpose({ aim: aim('power', 170, 190, 1, 0, 0), efforts, maxHr: 190, ftp: 200, past, timeZone: 'UTC' });
  assert.equal(p.headline, 'Pushing ride: 6 hard efforts of 4 min; the last was 8% under the first, a possible sign of tiring.');
  assert.equal(p.growth, 'Your efforts averaged 6 W more than your last pushing ride (Dec 12).');
  assert.equal(p.effortW, 231);
});

test('no purpose known: no headline', () => {
  assert.equal(ridePurpose({ maxHr: 190, ftp: 200 }), null);
  assert.equal(ridePurpose({ aim: { mode: 'hr', low: 120, high: 140, inBandMs: 0, belowMs: 0, aboveMs: 0, activeMs: 0 }, maxHr: 190, ftp: 200 }), null);
});

test('edges: a band centred exactly on the top of Z2 is still easy; just above is steady', () => {
  // power Z2 tops out at 76% of FTP: 152 W of 200
  assert.equal(purposeKind({ aim: aim('power', 142, 162, 1, 0, 0), maxHr: 190, ftp: 200 }), 'easy');
  assert.equal(purposeKind({ aim: aim('power', 143, 163, 1, 0, 0), maxHr: 190, ftp: 200 }), 'steady');
  // heart-rate Z2 tops out at 70% of max: 133 bpm of 190
  assert.equal(purposeKind({ aim: aim('hr', 126, 140, 1, 0, 0), maxHr: 190, ftp: 200 }), 'easy');
  assert.equal(purposeKind({ aim: aim('hr', 127, 141, 1, 0, 0), maxHr: 190, ftp: 200 }), 'steady');
  assert.equal(purposeKind({ aim: aim('power', 170, 190, 1, 0, 0), efforts: [{ watts: 236, sec: 240 }], maxHr: 190, ftp: 200 }), 'steady'); // one effort is not a pushing ride
});

test('easy and steady: every way the shares can fall, and growth up, down or the same', () => {
  const p = (a, past?) => ridePurpose({ aim: a, maxHr: 190, ftp: 200, past, timeZone: 'UTC' });
  assert.equal(p(aim('hr', 120, 140, 10, 30, 0)).headline, 'Easier than your band: heart rate under your 120–140 bpm band for 75% of the ride, in it 25%.');
  assert.equal(p(aim('hr', 120, 140, 30, 30, 0)).headline, 'Easy ride: heart rate in your 120–140 bpm band for 50% of the ride, under it 50%.');
  assert.equal(p(aim('power', 110, 150, 60, 0, 0)).headline, 'Easy ride: power in your 110–150 W band for 100% of the ride.');
  assert.equal(p(aim('hr', 170, 176, 20, 20, 20)).headline, 'Steady ride: held your 170–176 bpm band for 34% of the ride; under it 33%, over it 33%.'); // shares add up to 100
  assert.equal(p(aim('hr', 170, 176, 10, 10, 40)).headline, 'Steady ride: mostly over your 170–176 bpm band, 66% of the ride; in it 17%, under it 17%.');
  const was = (share, mode = 'hr', kind = 'easy', at = day) => ({ at, purpose: { kind, mode, share } });
  assert.equal(p(aim('hr', 120, 140, 30, 0, 30), [was(72)]).growth, 'Down from 72% in band on Dec 12.');
  assert.equal(p(aim('hr', 120, 140, 30, 0, 30), [was(51)]).growth, 'The same share in band as on Dec 12.');
  assert.equal(p(aim('hr', 120, 140, 30, 0, 30), [was(52)]).growth, 'Down from 52% in band on Dec 12.');
  assert.equal(p(aim('hr', 120, 140, 30, 0, 30), [was(40, 'power'), was(90, 'hr', 'steady')]).growth, ''); // another mode or kind is not comparable
  assert.equal(p(aim('hr', 120, 140, 30, 0, 30), [was(80, 'hr', 'easy', day - 86400000), was(60)]).growth, 'Down from 60% in band on Dec 12.'); // the newest
});

test('intervals and efforts: a rise, a single interval, mixed lengths, and the same as last time', () => {
  const band = [212, 240];
  const one = ridePurpose({ checks: [madeUp({ watts: 226, band })], maxHr: 190, ftp: 200 });
  assert.equal(one.headline, 'Workout: all 1 interval on target.');
  const up = ridePurpose({ checks: madeUp([214, 226].map((watts) => ({ watts, band }))), maxHr: 190, ftp: 200, lastRun: { at: day, avgDiff: 0 }, timeZone: 'UTC' });
  assert.equal(up.headline, 'Workout: all 2 intervals on target; the last was 6% over the first.');
  assert.equal(up.growth, 'The same per interval as last time (Dec 12).');
  const less = ridePurpose({ checks: madeUp([226, 220].map((watts) => ({ watts, band }))), maxHr: 190, ftp: 200, lastRun: { at: day, avgDiff: -4 }, timeZone: 'UTC' });
  assert.equal(less.headline, 'Workout: all 2 intervals on target; the last was 3% under the first, a possible sign of tiring.');
  assert.equal(less.growth, '4 W less per interval than last time (Dec 12).');
  const mixed = [{ watts: 240, sec: 180 }, { watts: 230, sec: 300 }, { watts: 236, sec: 241 }];
  const m = ridePurpose({ efforts: mixed, maxHr: 190, ftp: 200, past: [{ at: day, purpose: { kind: 'push', effortW: 235, effortSec: 307 } }], timeZone: 'UTC' });
  assert.equal(m.headline, 'Pushing ride: 3 hard efforts of 3 to 5 min; they held steady, first to last.');
  assert.equal(m.effortW, 235);
  assert.equal(m.effortSec, 240);
  assert.equal(m.growth, ''); // 307 s is more than a quarter longer than 240 s
  const same = ridePurpose({ efforts: mixed, maxHr: 190, ftp: 200, past: [{ at: day, purpose: { kind: 'push', effortW: 235, effortSec: 300 } }], timeZone: 'UTC' });
  assert.equal(same.growth, 'Your efforts averaged the same as your last pushing ride (Dec 12).');
  const less2 = ridePurpose({ efforts: mixed, maxHr: 190, ftp: 200, past: [{ at: day, purpose: { kind: 'push', effortW: 240, effortSec: 180 } }], timeZone: 'UTC' });
  assert.equal(less2.growth, 'Your efforts averaged 5 W less than your last pushing ride (Dec 12).');
  const round = ridePurpose({ efforts: [{ watts: 230, sec: 200 }, { watts: 231, sec: 201 }], maxHr: 190, ftp: 200 });
  assert.equal(round.effortW, 231); // 230.5 rounds up
  assert.equal(round.effortSec, 201);
});

test('pushing ride against your own power curve: today\'s best at the efforts\' length vs your best of the last 6 weeks', () => {
  const efforts = [236, 236, 235, 237, 226, 217].map((watts) => ({ watts, sec: 240 }));
  const now = day + 7 * 86400000;
  const rides = [{ at: day, bests: [{ sec: 180, w: 250 }, { sec: 600, w: 220 }] }, { at: day - 50 * 86400000, bests: [{ sec: 180, w: 300 }] }]; // 50 days back: outside 6 weeks
  const p = ridePurpose({ efforts, maxHr: 190, ftp: 200, curve: { rides, today: [{ sec: 180, w: 240 }], now }, timeZone: 'UTC' });
  assert.equal(p.growth, 'Your best 3 min (the closest length your curve keeps) today, 240 W, is 96% of your best 3 min in the last 6 weeks (Dec 12).');
  const beat = ridePurpose({ efforts, maxHr: 190, ftp: 200, curve: { rides, today: [{ sec: 180, w: 260 }], now }, timeZone: 'UTC' });
  assert.equal(beat.growth, 'Your best 3 min (the closest length your curve keeps) today, 260 W, beats your best 3 min in the last 6 weeks (250 W, Dec 12).');
  const none = ridePurpose({ efforts, maxHr: 190, ftp: 200, curve: { rides: [], today: [{ sec: 180, w: 260 }], now }, past: [{ at: day, purpose: { kind: 'push', effortW: 225, effortSec: 240 } }], timeZone: 'UTC' });
  assert.equal(none.growth, 'Your efforts averaged 6 W more than your last pushing ride (Dec 12).'); // no curve yet: the last pushing ride
  const tie = ridePurpose({ efforts, maxHr: 190, ftp: 200, curve: { rides, today: [{ sec: 180, w: 250 }], now }, timeZone: 'UTC' });
  assert.equal(tie.growth, 'Your best 3 min (the closest length your curve keeps) today, 250 W, matches your best 3 min in the last 6 weeks (Dec 12).');
  const ten = ridePurpose({ efforts: [{ watts: 210, sec: 720 }, { watts: 208, sec: 720 }], maxHr: 190, ftp: 200, curve: { rides, today: [{ sec: 600, w: 209 }], now }, timeZone: 'UTC' });
  assert.equal(ten.growth, 'Your best 10 min (the closest length your curve keeps) today, 209 W, is 95% of your best 10 min in the last 6 weeks (Dec 12).');
});
