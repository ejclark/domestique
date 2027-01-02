/**
 * free-surge (P-209, P-210): a short, meant surge on a free ride reads as a
 * hard effort near max ("normal in a hard effort"), not a steady-ride alarm;
 * a free ride near max at its steady power still hears "ease"; and once near
 * max lets go the coached row asks for no push the voice holds back.
 *
 * Answer keys worked out from the stated rule (heart-guard.ts freeEffort:
 * last 20 s at 106%+ of FTP and 15%+ of FTP over the median of 6 to 1 min
 * ago; held down to 100%; "easing" for 120 s after), not from a run.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { freeEffort, SURGE_EASE_SEC } from '../../src/heart-guard.ts';
import { Coach } from '../../src/coach.ts';
import { DemoRide } from '../../src/demo.ts';
import { watchItems } from '../../src/spotlight.ts';
import { coachedWords, REBUILD } from '../../src/state-words.ts';
import { zoneBarsSvg } from '../../src/zone-bars.ts';
import { traceSvg } from '../../src/trace.ts';
import { replay } from '../../tools/replay/replay.mts';

const KNOWN = { hr: 190, power: 200, lthr: 173 };
const NEW: { hr: number; power: number; lthr?: number } = { hr: 190, power: 200 };
const NOW = 1_000_000;

/**
 * A power log ending at NOW: `steady` W for `steadySec` s up to 20 s ago, then `recent` W for the last 20 s.
 * Of the steady readings, steadySec - 40 fall 1 to 6 min ago (the steady window), up to 300.
 */
function log({ steady, recent, steadySec = 340 }) {
  const out = [];
  for (let s = steadySec + 20; s > 20; s--) out.push({ t: NOW - (s - 1) * 1000, w: steady });
  for (let s = 20; s > 0; s--) out.push({ t: NOW - (s - 1) * 1000, w: recent });
  return out;
}

test('P-209 edge: a surge is 106% of FTP or more (212 W on 200), 211 W is not', () => {
  assert.equal(freeEffort(log({ steady: 150, recent: 212 }), { now: NOW, ftp: 200 }), 'hard');
  assert.equal(freeEffort(log({ steady: 150, recent: 211 }), { now: NOW, ftp: 200 }), 'steady');
});

test('P-209 edge: ...and 15% of FTP (30 W) over the steady power: 212 over 182 is, over 183 is not', () => {
  assert.equal(freeEffort(log({ steady: 182, recent: 212 }), { now: NOW, ftp: 200 }), 'hard');
  assert.equal(freeEffort(log({ steady: 183, recent: 212 }), { now: NOW, ftp: 200 }), 'steady');
});

test('P-209: steady power is the middle reading of 1 to 6 min ago, so an earlier surge doesn\'t lift it and most of the riding sets it', () => {
  // 300 readings in the steady window: build them oldest first, then the last 60 s at 150 and 20 s of `recent`
  const mixed = (parts, recent) => {
    const w = parts.flatMap(([n, watts]) => Array(n).fill(watts));
    const out = w.map((watts, i) => ({ t: NOW - (359 - i) * 1000, w: watts }));
    for (let s = 59; s >= 20; s--) out.push({ t: NOW - s * 1000, w: 150 });
    for (let s = 19; s >= 0; s--) out.push({ t: NOW - s * 1000, w: recent });
    return out;
  };
  // a minute's surge at 290 among 150: the middle is 150 (the mean, 178, would leave 220 W 21 W short of a jump)
  assert.equal(freeEffort(mixed([[120, 150], [60, 290], [120, 150]], 220), { now: NOW, ftp: 200 }), 'hard');
  // mostly 190 lately: the middle is 190, so 215 is no jump (the mean, 157, or a lower reading would call it one)
  assert.equal(freeEffort(mixed([[140, 120], [160, 190]], 215), { now: NOW, ftp: 200 }), 'steady');
});

test('P-209 edge: once a surge, it holds down to 100% of FTP (200 W), not 199', () => {
  assert.equal(freeEffort(log({ steady: 150, recent: 200 }), { now: NOW, ftp: 200, was: 'hard', surgeAt: NOW - 1000 }), 'hard');
  assert.equal(freeEffort(log({ steady: 150, recent: 199 }), { now: NOW, ftp: 200, was: 'hard', surgeAt: NOW - 1000 }), 'easing');
  assert.equal(freeEffort(log({ steady: 150, recent: 200 }), { now: NOW, ftp: 200, was: 'steady' }), 'steady', 'not a surge to begin at 200');
});

test('P-209 edge: heart rate still coming down for 120 s after a surge, then steady again', () => {
  const flat = log({ steady: 150, recent: 150 });
  assert.equal(freeEffort(flat, { now: NOW, ftp: 200, surgeAt: NOW - SURGE_EASE_SEC * 1000 }), 'easing');
  assert.equal(freeEffort(flat, { now: NOW, ftp: 200, surgeAt: NOW - SURGE_EASE_SEC * 1000 - 1000 }), 'steady');
});

test('P-209 edge: a minute of riding to call steady (60 readings), and 15 of the last 20 s read', () => {
  assert.equal(freeEffort(log({ steady: 150, recent: 260, steadySec: 100 }), { now: NOW, ftp: 200 }), 'hard'); // 60 in the window
  assert.equal(freeEffort(log({ steady: 150, recent: 260, steadySec: 99 }), { now: NOW, ftp: 200 }), 'steady'); // 59
  const gappy = log({ steady: 150, recent: 260 }).filter((r) => !(r.t > NOW - 20000 && r.t <= NOW - 14000)); // 14 of 20 read
  assert.equal(freeEffort(gappy, { now: NOW, ftp: 200 }), 'steady');
  const fifteen = log({ steady: 150, recent: 260 }).filter((r) => !(r.t > NOW - 20000 && r.t <= NOW - 15000)); // 15 of 20
  assert.equal(freeEffort(fifteen, { now: NOW, ftp: 200 }), 'hard');
  assert.equal(freeEffort(log({ steady: 150, recent: 260 }), { now: NOW, ftp: null }), 'steady', 'no FTP, no surge');
});

/** Ride a coach on a free ride (no plan): `w(sec)` watts and `hr(sec)` heart rate, one reading a second. */
function freeRide(anchors, seconds, w, hr) {
  const coach = new Coach({ mode: 'power', low: 140, high: 170 });
  coach.anchors = anchors;
  const out = [];
  for (let s = 1; s <= seconds; s++) {
    const live = { watts: w(s), hr: hr(s), rpm: 90 };
    const { phase, zone, cue } = coach.update(s * 1000, live);
    const items = watchItems({ live, snap: {}, mode: 'power', zone, phase, anchors, held: coach.hot, effort: coach.effortNow });
    out.push({ s, cue, hot: coach.hot, near: items.find((i) => i.key === 'near-max'), status: coach.statusLine() });
  }
  return { coach, out };
}

test('Q "I jump from 150 to 260 W for a minute on a free ride and my heart hits 185: what does the coach say?" A: normal in a hard effort, nothing spoken', () => {
  const { out } = freeRide(KNOWN, 360, (s) => (s <= 300 ? 150 : 260), (s) => (s <= 320 ? 150 : 185));
  const surge = out.filter((r) => r.s > 320);
  for (const r of surge) {
    assert.equal(r.hot.kind, 'spike', `at ${r.s} s`);
    assert.equal(r.near.text, 'Heart rate 185, near your max 190: normal in a hard effort');
    assert.equal(r.near.act, undefined, 'calm: no act-now line');
    assert.ok(!/ease to about|stay under/i.test(r.cue ?? ''), r.cue);
  }
});

test('Q "...and a free ride near max at the power I have been riding?" A: ease to about 150 W (the steady-ride alarm stands)', () => {
  const { out } = freeRide(KNOWN, 400, () => 180, (s) => (s <= 300 ? 160 : 185));
  assert.equal(out.at(-1).hot.kind, 'ease');
  assert.equal(out.at(-1).near.text, 'Heart rate 185, near your max 190: ease to about 150 W');
  // a hard effort held past about 6 min becomes the steady power: near max there means ease too
  const held = freeRide(KNOWN, 420, (s) => (s <= 30 ? 150 : 225), (s) => (s <= 410 ? 160 : 185)).out.at(-1);
  assert.equal(held.hot.kind, 'ease', 'six and a half minutes at 225 W is the ride, not a surge');
});

test('Q "Does a workout step change?" A: no: a threshold block near max is still ease, whatever the jump', () => {
  const coach = new Coach({ mode: 'power', low: 190, high: 210 });
  coach.anchors = KNOWN;
  coach.step = { kind: 'work', target: [0.95, 1.05], sec: 480 };
  coach.effort = 'steady';
  for (let s = 1; s <= 400; s++) coach.update(s * 1000, { watts: s <= 340 ? 150 : 260, hr: s <= 390 ? 150 : 185, rpm: 90 });
  assert.equal(coach.effortNow, 'steady');
  assert.equal(coach.hot.kind, 'ease');
});

test('Simulate free ride (DemoRide, no plan): its surge never shows or says ease, before and after it (known and new rider, both modes)', () => {
  for (const anchors of [KNOWN, NEW]) {
    // per second, as every surface reads it: the coach's near-max judgment and the watch line
    const d = new DemoRide();
    d.anchor(anchors);
    const coach = new Coach({ mode: 'power', low: 140, high: 170 });
    coach.anchors = anchors;
    let spike = 0;
    for (let s = 1; s <= 1080; s++) {
      const live = d.next();
      const { phase, zone } = coach.update(s * 1000, live);
      const near = watchItems({ live, snap: {}, mode: 'power', zone, phase, anchors, held: coach.hot, effort: coach.effortNow }).find((i) => i.key === 'near-max');
      assert.notEqual(coach.hot?.kind, 'ease', `ease at ${s} s, heart rate ${live.hr}, ${live.watts} W`);
      if (near) assert.match(near.text, /normal in a hard effort|spin easy and let it come down/);
      if (coach.hot?.kind === 'spike') spike += 1;
    }
    assert.ok(spike > 100, `the surge did reach near max (${spike} s)`);
    // and through the replay harness, voice and screen together
    for (const mode of ['power', 'hr'] as const) {
      const src = new DemoRide();
      src.anchor(anchors);
      const r = replay({ source: { next: () => src.next(), hear() {} }, plan: 'steady', mode, seconds: 720, ftp: anchors.power, maxHr: anchors.hr, lthr: anchors.lthr ?? null });
      const ease = r.lines.filter((l) => l.spoken && /near your max|Ease to about \d+ watts/.test(l.text));
      assert.deepEqual(ease.map((l) => `${l.t / 1000} s ${l.text}`), [], `${mode}`);
      assert.ok(r.lines.every((l) => !l.screen?.easeTo), 'no screen shows the easy number');
      assert.equal(r.score.contradictions, 0);
    }
  }
});

test('P-210 edge: under the band after near max let go, the row asks no push; over it, or not held, as before', () => {
  const held = coachedWords({ dir: 'up', gap: 40, unit: 'W', capped: true });
  assert.deepEqual([held.say, held.pill, held.act, held.short], ['HR down: go by feel', null, false, 'by feel']);
  assert.equal(coachedWords({ dir: 'up', gap: 40, unit: 'bpm', capped: true }).say, 'came down: go by feel');
  assert.equal(coachedWords({ dir: 'up', gap: 40, unit: 'W' }).pill, '\u25B2 40 W more');
  assert.equal(coachedWords({ dir: 'down', gap: 12, unit: 'W', capped: true }).pill, '\u25BC 12 W less');
  assert.equal(coachedWords({ dir: 'ok', gap: 0, unit: 'W', capped: true }).say, 'on target: hold it');
});

test('Q "Heart rate came down after an ease line, the coach is quiet: what does the screen say?" A: the same as the voice: go by feel, no watts more', () => {
  const coach = new Coach({ mode: 'power', low: 190, high: 210 });
  coach.anchors = KNOWN;
  let t = 0;
  const tick = (hr, watts) => coach.update((t += 1000), { hr, watts, rpm: 90 });
  for (let i = 0; i < 30; i++) tick(150, 200);
  tick(178, 150); // near max: ease
  for (let i = 0; i < 60; i++) tick(165, 150); // eased; heart rate clearly down
  assert.equal(coach.hot, null);
  assert.ok(coach.pushHeld);
  assert.ok(coach.statusLine().startsWith(REBUILD.say), coach.statusLine());
  const live = { watts: 150, hr: 165, rpm: 90 };
  const bars = (capped) => zoneBarsSvg({ live, ftp: 200, maxHr: 190, band: { power: [190, 210] }, lead: 'power', capped: capped && Boolean(coach.pushHeld) }).svg;
  assert.ok(!/W more/.test(bars(true)), 'no push on the coached row');
  assert.match(bars(true), /HR down: go by feel/);
  assert.ok(REBUILD.screen().length * 17 * 0.58 <= 388 - 172, 'fits the status line');
  assert.match(bars(false), /\u25B2 40 W more/, 'without the hold, the push as before');
  const trace = (capped) => traceSvg({ live, history: [], now: 100000, ftp: 200, maxHr: 190, ahead: { power: [{ s0: 0, s1: 60, lo: 190, hi: 210 }] }, lead: 'power', capped }).svg;
  assert.ok(!/W more/.test(trace(true)));
  assert.match(trace(true), /data-dir="ok"[^>]*><title>hr down: go by feel<\/title>by feel/);
  assert.match(trace(false), /W more/);
  // the next band can be pushed to: the hold, and with it the words, go
  coach.setBand('power', 186, 206);
  tick(160, 150);
  assert.equal(coach.pushHeld, null);
  assert.doesNotMatch(coach.statusLine(), /by feel/);
});
