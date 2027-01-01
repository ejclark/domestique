/**
 * demo-heart (P-193, P-192): the couch demo's heart rate reads like a fit
 * rider's on their own numbers, so "Show me a ride" never cries near max on
 * an easy or steady part; and near max, once on, lets go only when heart
 * rate is clearly down, so the coach never alternates "ease to 150" and
 * "push" within a minute.
 *
 * Rider questions with answer keys worked out from the stated rules
 * (heart-model.ts, heart-guard.ts), not from a run. The show ride runs
 * end to end through the replay harness: the real coach, workout, voice
 * and spotlight on a virtual clock.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { replay } from '../../tools/replay/replay.mjs';
import { askedWatts } from '../../tools/replay/riders.mjs';
import { ShowRide, SHOW_SEC } from '../../src/show.js';
import { DemoRide } from '../../src/demo.js';
import { heartAt, heartStep, bodyOf, DRIFT_PCT_PER_HOUR } from '../../src/heart-model.js';
import { hotHeart, nearMaxBpm, NEAR_MAX_RELEASE_BPM } from '../../src/heart-guard.js';
import { watchItems } from '../../src/spotlight.js';
import { Coach } from '../../src/coach.js';

// the profiles a demo phone may hold: a rider with a threshold set, a new rider's (no threshold set), one with Garmin-style numbers
const PROFILES = {
  known: { hr: 190, power: 200, lthr: 173 },
  new: { hr: 190, power: 200 },
  garmin: { hr: 185, power: 154, lthr: 168 },
};

/**
 * Ride a demo source through the replay harness on a profile, keeping each second's step and heart rate,
 * and judging near max each second as the coach does (with the second before, hysteresis).
 */
function ride(source, { plan, quick = true, seconds, anchors }) {
  source.anchor(anchors);
  const seen = [];
  const spy = {
    next(t) {
      if (source.follow && !(source instanceof ShowRide)) source.follow(plan === 'steady' ? null : t);
      const r = source instanceof ShowRide ? source.next(t) : source.next();
      if (r) seen.push({ t, hr: r.hr, watts: r.watts });
      return r;
    },
    hear() {},
  };
  // replay's coach takes FTP and max (and, where the harness passes it, threshold heart rate)
  const r = replay({ source: spy, plan, mode: 'power', quick, seconds, ftp: anchors.power, maxHr: anchors.hr, lthr: anchors.lthr ?? null });
  // judged both with the threshold heart rate (near max at 102% of it) and without (90% of max, the stricter
  // line a harness that can't pass threshold gives the coach); the worse of the two is kept
  const worse = (a, b) => (a?.kind === 'ease' ? a : b?.kind === 'ease' ? b : a ?? b);
  const was = [null, null];
  for (const s of seen) {
    const effort = !s.t || s.t.kind === 'steady' || s.t.kind === 'warmup' ? 'steady' : s.t.kind === 'work' ? 'hard' : 'easing';
    const [withT, without] = [anchors, { hr: anchors.hr, power: anchors.power }].map((a, i) => (was[i] = hotHeart({ hr: s.hr, anchors: a, effort, watts: s.watts, was: was[i] })));
    s.hot = worse(withT, without);
  }
  return { ...r, seen };
}

test('Q "What heart rate does the demo rider ride at?" A: theirs: threshold heart rate at FTP, Coggan\'s heart-rate levels at each power level', () => {
  const known = bodyOf(PROFILES.known);
  assert.deepEqual(known, { ftp: 200, lthr: 173, maxHr: 190, restHr: 60 });
  assert.equal(heartAt(200, known), 173);
  // Coggan (sources.ts power-levels): level middles as % of threshold heart rate inside each level's band
  const pct = (w) => (100 * heartAt(w, known)) / 173;
  assert.ok(pct(131) >= 69 && pct(131) <= 83, `L2 ${pct(131)}`); // 65.5% FTP: 69-83%
  assert.ok(pct(166) >= 84 && pct(166) <= 94, `L3 ${pct(166)}`); // 83% FTP: 84-94%
  assert.ok(pct(196) >= 95 && pct(196) <= 105, `L4 ${pct(196)}`); // 98% FTP: 95-105%
  assert.ok(pct(226) > 106, `L5 ${pct(226)}`); // 113% FTP: over 106%
  // no threshold set: LTHR_OF_MAX of max; nothing set at all: the app's starting values
  assert.equal(bodyOf({ hr: 200, power: 250 }).lthr, 182);
  assert.deepEqual(bodyOf(null), { ftp: 200, lthr: 173, maxHr: 190, restHr: 60 });
  assert.equal(bodyOf(PROFILES.garmin).ftp, 154);
});

test('Q "Does it drift, and can it pass max?" A: 2% an hour at the same power, never past max, ~25 s behind', () => {
  const body = bodyOf(PROFILES.known);
  let hr = 173;
  for (let s = 0; s < 3600; s++) hr = heartStep(hr, { watts: 200, sec: 3600, body });
  assert.ok(Math.abs(hr - 173 * (1 + DRIFT_PCT_PER_HOUR / 100)) < 0.01, `an hour in: ${hr}`); // 176.46
  hr = 150;
  for (let s = 0; s < 600; s++) hr = heartStep(hr, { watts: 400, sec: 0, body });
  assert.ok(hr <= 190 && hr > 189.99, `tops out at max: ${hr}`);
  assert.ok(heartStep(150, { watts: 400, sec: 0, body }) <= 150 + (190 - 150) / 25 + 1e-9, 'one second closes 1/25 of the gap to max');
  assert.equal(heartStep(100, { watts: 0, sec: 0, body }), 100 + (75 - 100) / 25, 'stopped: toward 15 over the soft-pedal 60');
});

for (const [name, anchors] of Object.entries(PROFILES)) {
  test(`Q "I'm showing a friend: will Show me a ride say near max?" A: never ease off; near max only at the very end of a hard interval, said as normal (${name})`, () => {
    const r = ride(new ShowRide(), { plan: 'vo2', seconds: SHOW_SEC + 30, anchors });
    assert.equal(r.seen.length, SHOW_SEC);
    for (const s of r.seen) {
      assert.notEqual(s.hot?.kind, 'ease', `ease off at ${s.hr} bpm in ${s.t?.kind}`);
      if (s.hot?.kind === 'spike') assert.ok(s.t.left <= s.t.ms * 0.4, `near max ${s.t.left} ms before the end of a ${s.t.ms} ms interval`);
      if (s.t?.kind === 'warmup' || s.t?.kind === 'cooldown') assert.equal(s.hot, null);
    }
    const heard = r.lines.filter((l) => l.spoken).map((l) => l.text);
    assert.ok(!heard.some((h) => /Ease to about \d+ watts|Stay under \d+ watts and let it come down/.test(h)), heard.join(' | '));
    assert.ok(r.lines.every((l) => !l.screen?.easeTo), 'no screen ever says ease to the easy number');
    // the warm-up reads warm-up, not a heart near max: Coggan level 2's heart rate band (69-83% of threshold)
    const lthr = bodyOf(anchors).lthr;
    const warm = r.seen.filter((s) => s.t.kind === 'warmup').at(-1).hr;
    assert.ok(warm < 0.83 * lthr, `warm-up ends at ${warm}`);
  });
}

test('Q "...and Simulate a workout?" A: no ease-off line; near max only past the first 40% of a hard interval (known and new)', () => {
  // its story spins up into interval 2 (rest ridden at 95% of the next interval), so heart rate gets there sooner than the show's
  for (const anchors of [PROFILES.known, PROFILES.new]) {
    const r = ride(new DemoRide(), { plan: 'vo2', seconds: 300, anchors });
    for (const s of r.seen) {
      assert.notEqual(s.hot?.kind, 'ease', `ease off at ${s.hr} in ${s.t?.kind}`);
      if (s.hot?.kind === 'spike') assert.ok(s.t.left <= s.t.ms * 0.6, `near max early in an interval (${s.t.left} of ${s.t.ms} ms left)`);
    }
    assert.ok(!r.lines.some((l) => l.spoken && /Ease to about \d+ watts/.test(l.text)));
  }
});

test('Q "On the free Simulate ride, does steady riding read near max?" A: no: tempo reads tempo heart rate, for 20 minutes of drift', () => {
  for (const anchors of [PROFILES.known, PROFILES.new]) {
    const d = new DemoRide();
    d.anchor(anchors);
    const limit = nearMaxBpm(anchors);
    for (let sec = 0; sec < 1440; sec++) {
      const { hr } = d.next();
      const t = sec % 360;
      // the steady parts: warm-up and 165 W (0-120 s) and the slow drift up to 180 W (from 270 s, after the stop's roll-out)
      if (t < 120 || t >= 270) assert.ok(hr < limit, `${hr} bpm at ${sec} s (near max ${limit})`);
      // 165 W is 82.5% of FTP, Coggan level 3: 84-94% of threshold heart rate once settled
      if (t === 119 && sec > 360) assert.ok(hr >= 0.84 * 173 && hr <= 0.94 * 173, `${hr} bpm at 165 W`);
    }
  }
});

// P-192: the release margin, both sides of each edge, worked from nearMaxBpm and NEAR_MAX_RELEASE_BPM
test('P-192: near max comes on at the line and lets go only 4 bpm under it (at 176.46 on, 172.46 off)', () => {
  const a = PROFILES.known;
  assert.equal(NEAR_MAX_RELEASE_BPM, 4);
  assert.equal(nearMaxBpm(a), 1.02 * 173);
  assert.equal(hotHeart({ hr: 176, anchors: a }), null, 'under the line, not on yet');
  const on = hotHeart({ hr: 177, anchors: a });
  assert.equal(on.kind, 'ease');
  assert.equal(hotHeart({ hr: 173, anchors: a, was: on }).kind, 'ease', 'a beat or three under: still on');
  assert.equal(hotHeart({ hr: 172, anchors: a, was: on }), null, 'clearly down: off');
  assert.equal(hotHeart({ hr: 173, anchors: a }), null, 'never on, 173 is no reason to start');
  // no threshold set: the line is 90% of max (171), off under 167
  const n = PROFILES.new;
  assert.equal(hotHeart({ hr: 170, anchors: n }), null);
  const onN = hotHeart({ hr: 171, anchors: n });
  assert.ok(onN);
  assert.ok(hotHeart({ hr: 167, anchors: n, was: onN }));
  assert.equal(hotHeart({ hr: 166, anchors: n, was: onN }), null);
});

test('P-192: the watch line lets go on the same second as the coach (watchItems held: coach.hot)', () => {
  const coach = new Coach({ mode: 'power', low: 190, high: 210 });
  coach.anchors = { ...PROFILES.known };
  const nearOn = (hr, held) => watchItems({ live: { hr, watts: 150, rpm: 90 }, snap: {}, mode: 'power', zone: 'below', phase: 'rolling', anchors: coach.anchors, held }).some((i) => i.key === 'near-max');
  const hrs = [170, 175, 177, 178, 176, 174, 173, 172, 171]; // on at 177, held to 173, off at 172
  let t = 0;
  for (const hr of hrs) {
    coach.update((t += 1000), { hr, watts: 150, rpm: 90 });
    assert.equal(nearOn(hr, coach.hot), Boolean(coach.hot), `at ${hr} bpm the watch line and the coach agree`);
  }
  assert.equal(coach.hot, null, 'off at 172');
});

test('P-192: once near max lets go, no push back up to that band; the next band can be pushed to', () => {
  const coach = new Coach({ mode: 'power', low: 190, high: 210 });
  coach.anchors = { ...PROFILES.known };
  let t = 0;
  const tick = (hr, watts) => coach.update((t += 1000), { hr, watts, rpm: 90 }).cue;
  for (let i = 0; i < 30; i++) tick(150, 200); // in band
  tick(178, 150); // near max: ease
  const cues = [];
  for (let i = 0; i < 90; i++) cues.push(tick(165, 150)); // eased, heart rate down, 40 W under the band for 90 s
  assert.equal(coach.hot, null);
  assert.deepEqual(cues.filter(Boolean), [], 'nothing asks for more at the band near max ran at');
  coach.setBand('power', 186, 206); // the next interval
  const next = [];
  for (let i = 0; i < 40; i++) next.push(tick(160, 150));
  assert.ok(next.some((c) => c && /Push above 186/.test(c)), next.filter(Boolean).join(' | '));
});

// A rider who does what the coach says, with a heart that runs `shift` bpm over their line (a hot day, a new
// rider without a threshold set): eases to the number it is told, back to the plan on a push or a new step.
class Obliging {
                                                                                                                         
                   
  constructor(shift) {
    this.shift = shift;
    this.body = bodyOf(PROFILES.known);
    this.hr = 90;
    this.w = 100;
    this.cap = null;
    this.sec = 0;
  }
  hear(text) {
    const m = /(?:[Ee]ase to about|[Ss]tay under) (\d+) watts/.exec(text);
    if (m) this.cap = Number(m[1]);
    else if (askedWatts(text, this.hr, this.w) > 0) this.cap = null;
  }
  next(t) {
    this.sec++;
    const key = `${t.kind}:${t.rep}`;
    if (key !== this.key) [this.key, this.cap] = [key, null];
    this.w += ((this.cap ?? t.watts) - this.w) / 5;
    this.hr = Math.min(this.hr + (Math.min(heartAt(this.w, this.body) + this.shift, 190) - this.hr) / 25, 190);
    return { hr: Math.round(this.hr), watts: Math.round(this.w + Math.sin(this.sec) * 4), rpm: 90, leftPct: null };
  }
}

test('P-192 replay: a rider who eases when told, on a heart that runs hot, never hears ease and push within a minute', () => {
  // before this fix the same riders heard 10 to 38 such flips in 2000 s of a 3 x 8 min threshold workout (heart 5-30 bpm
  // over its line), and 9 to 30 with the 4 bpm release margin alone; holding the push back is what stops it
  for (const shift of [10, 20]) { // a warm day and a hot one: near max past a 173 threshold, as the replay coach now knows
    const r = replay({ source: new Obliging(shift), plan: 'threshold', mode: 'power', seconds: 1500 }); // the warm-up, interval 1, its rest and 3 min of interval 2
    const kind = (text) => (/(?:Ease to about|Stay under) \d+ watts/.test(text) ? 'ease' : askedWatts(text, 170, 150) > 0 ? 'push' : null);
    let last = null;
    for (const l of r.lines.filter((x) => x.spoken)) {
      const k = kind(l.text);
      if (!k) continue;
      if (last && last.k !== k) assert.ok(l.t - last.t >= 60000, `shift ${shift}: "${last.text}" at ${last.t / 1000} s then "${l.text}" at ${l.t / 1000} s`);
      last = { k, t: l.t, text: l.text };
    }
    assert.ok(r.lines.some((l) => l.spoken && kind(l.text) === 'ease'), `shift ${shift}: near max did come up`);
    assert.equal(r.score.contradictions, 0, `shift ${shift}`);
  }
});
