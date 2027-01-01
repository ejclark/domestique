/**
 * Answer key for Focus's trace: where now sits on the time axis, how tall each
 * lane is, which targets show ahead, when "where to be next" appears, which
 * way the arrow points and how past targets merge. Both sides of every edge.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { xAt, laneScales, yAt, LANES, bandsAhead, bandsNext, bandsNow, direction, pastBands, AHEAD_S, PAST_S } from '../src/trace.ts';
import { Plan, bandOf } from '../src/plan.ts';

test('trace key: the time axis runs 90 s back to 60 s ahead, and clamps beyond', () => {
  assert.equal(PAST_S, 90);
  assert.equal(AHEAD_S, 60);
  assert.equal(xAt(-90), 12);
  assert.equal(xAt(60), 342);
  assert.equal(xAt(0), 12 + (90 / 150) * 330);
  assert.equal(xAt(-500), 12);
  assert.equal(xAt(500), 342);
});

test('trace key: the power lane tops out at 1.5 FTP, 10% over the best seen or 15% over a target, in steps of 50', () => {
  assert.deepEqual(laneScales({ ftp: 200, maxHr: 190 }), { power: [0, 300], hr: [95, 190], rpm: [40, 120] });
  assert.deepEqual(laneScales({ ftp: 200, maxHr: 191 }).hr, [96, 191]); // 95.5 rounds up
  assert.equal(laneScales({ ftp: 200, maxHr: 190, history: [{ watts: 300 }] }).power[1], 350); // 330 to 350
  assert.equal(laneScales({ ftp: 200, maxHr: 190, history: [{ watts: 272 }] }).power[1], 300); // 299.2
  assert.equal(laneScales({ ftp: 200, maxHr: 190, history: [{ watts: null }, {}] }).power[1], 300);
  assert.equal(laneScales({ ftp: 200, maxHr: 190, bands: { power: [{ hi: 270 }] } }).power[1], 350); // 310.5
  assert.equal(laneScales({ ftp: 200, maxHr: 190, bands: { power: [{ hi: 260 }] } }).power[1], 300); // 299
  assert.equal(laneScales({ ftp: 201, maxHr: 190 }).power[1], 350); // 301.5 rounds up to the next 50
});

test('trace key: a value maps into its lane and clamps at both ends', () => {
  const [top, bottom] = LANES.power;
  assert.equal(yAt('power', 0, [0, 300]), bottom);
  assert.equal(yAt('power', 300, [0, 300]), top);
  assert.equal(yAt('power', 150, [0, 300]), (top + bottom) / 2);
  assert.equal(yAt('power', -50, [0, 300]), bottom);
  assert.equal(yAt('power', 900, [0, 300]), top);
});

const coach = (mode = 'power', low = null, high = null) => ({ mode, low, high, anchors: { power: 200, hr: 190 } });

test('trace key: with no plan only the coached metric shows its band, flat for 60 s', () => {
  assert.deepEqual(bandsAhead({ plan: null, coach: coach('hr', 140, 150) }), { hr: [{ s0: 0, s1: 60, lo: 140, hi: 150 }] });
  assert.deepEqual(bandsAhead({ plan: null, coach: coach('power', 150, null) }), {});
  assert.deepEqual(bandsAhead({ plan: null, coach: coach('power', null, 160) }), {});
  assert.deepEqual(bandsAhead({ plan: new Plan([]), coach: coach('power', 150, 160) }), { power: [{ s0: 0, s1: 60, lo: 150, hi: 160 }] });
});

test('trace key: ahead stops at 60 s, and the coach band replaces only the current step of the coached metric', () => {
  const steps = [{ kind: 'work' as const, sec: 30, rep: 1 }, { kind: 'rest' as const, sec: 30, rep: 1 }, { kind: 'work' as const, sec: 30, rep: 2 }];
  const plan = new Plan(steps);
  const a = bandsAhead({ plan, coach: coach('power', 222, 233) });
  assert.equal(a.power.length, 2); // 30 + 30 reaches 60: the third step is past the window
  assert.deepEqual(a.power[0], { s0: 0, s1: 30, lo: 222, hi: 233 });
  const [rlo, rhi] = bandOf(plan.steps[1], 'power', 200);
  assert.deepEqual(a.power[1], { s0: 30, s1: 60, lo: rlo, hi: rhi });
  // not coached and too short for heart rate to settle: no guide (Coggan gives none at 3 min or less)
  assert.deepEqual(a.hr, []);
  const three = new Plan([{ kind: 'work', sec: 180, rep: 1 }]);
  const [hlo, hhi] = bandOf(three.steps[0], 'hr', 190);
  assert.deepEqual(bandsAhead({ plan: three, coach: coach('power', 222, 233) }).hr[0], { s0: 0, s1: 60, lo: hlo, hi: hhi }); // 3 min: the plan's own band
  // a short step ahead of a long one leaves a gap, never the long step's guide as "now"
  const gap = bandsAhead({ plan: new Plan([{ kind: 'rest', sec: 30, rep: 1 }, { kind: 'work', sec: 180, rep: 2 }]), coach: coach('power', 80, 110) });
  assert.equal(gap.hr[0].s0, 30);
  assert.deepEqual(bandsNow(gap).hr, undefined);
  const long = bandsAhead({ plan: new Plan([{ kind: 'work', sec: 90, rep: 1 }]), coach: coach() });
  assert.equal(long.power[0].s1, 60); // a long step is cut at the window
});

test('trace key: where to be next shows only in a step\u2019s last 15 s, and only if a step follows', () => {
  const ahead = (s1, more = true) => ({ power: [{ s0: 0, s1, lo: 1, hi: 2 }, ...(more ? [{ s0: s1, s1: 60, lo: 3, hi: 4 }] : [])] });
  assert.deepEqual(bandsNext(ahead(15)), { power: [3, 4] });
  assert.equal(bandsNext(ahead(15.1)), null);
  assert.equal(bandsNext(ahead(5, false)), null);
});

test('trace key: the band now comes from the first stretch ahead of each metric', () => {
  assert.deepEqual(bandsNow({ power: [{ s0: 0, lo: 1, hi: 2 }, { s0: 5, lo: 3, hi: 4 }], hr: [] }), { power: [1, 2] });
  assert.deepEqual(bandsNow({ hr: [{ s0: 30, lo: 1, hi: 2 }] }), {}); // a band that starts later isn't now
  assert.deepEqual(bandsNow({}), {});
});

test('trace key: the arrow points up below the band, down above it, ok on its edges', () => {
  assert.equal(direction(99, [100, 200]), 'up');
  assert.equal(direction(100, [100, 200]), 'ok');
  assert.equal(direction(200, [100, 200]), 'ok');
  assert.equal(direction(201, [100, 200]), 'down');
  assert.equal(direction(0, [0, 10]), 'ok'); // zero is a reading, not missing
  assert.equal(direction(null, [100, 200]), null);
  assert.equal(direction(150, null), null);
});

test('trace key: past targets keep 90 s and join seconds up to 2 s apart', () => {
  const s = (t, b) => ({ t, band: b ? { power: b } : null });
  const now = 100000;
  const h = [s(9000, [1, 2]), s(10000, [1, 2]), s(11000, [1, 2]), s(13000, [1, 2]), s(16000, [1, 2]), s(17000, [3, 4]), s(18000, null)];
  assert.deepEqual(pastBands(h, 'power', now), [
    { s0: -90, s1: -87, lo: 1, hi: 2 }, // 9000 is 91 s back: dropped; 10 to 13 joins (gap of 2)
    { s0: -84, s1: -84, lo: 1, hi: 2 }, // 3 s gap starts a new block
    { s0: -83, s1: -83, lo: 3, hi: 4 }, // a new band starts a new block
  ]);
});
