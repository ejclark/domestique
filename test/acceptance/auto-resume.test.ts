/**
 * The rider's questions about a pause that ends by itself (Eric, Dec 22: "when I'm sitting at a 2 minute stoplight
 * ... my averages numbers aren't going down", and an auto resume "just as like a safety layer").
 * Every ride here is ridden second by second through the app's own parts, as app.ts tick does it.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { AutoResume, giveBack } from '../../src/auto-resume.ts';
import { Coach } from '../../src/coach.ts';
import { RideStats, summarize } from '../../src/metrics.ts';
import { Laps } from '../../src/laps.ts';
import { RideLog } from '../../src/ride-log.ts';
import { Workout } from '../../src/workout.ts';
import { RollingAvg } from '../../src/rates.ts';
import { giveBackZone, resetZones, zoneMs } from '../../src/zone-panel.ts';
import { Ride } from '../../src/clusters.ts';
import { rideToFit } from '../../src/fit-write.ts';
import { installFakeDom, memoryStorage } from '../../tools/replay/fake-dom.mts';

installFakeDom(); // the workout writes to the page as it runs
const T0 = Date.UTC(2026, 11, 22, 15);
const RIDING = { watts: 180, hr: 150, rpm: 88 };
/** Legs are never on one number for long. */
const PEDALING = (i) => ({ ...RIDING, watts: 180 + (i % 3) - 1 });
const STILL = { watts: 0, hr: 110, rpm: null };

/** A ride on the app's own parts: the order and the calls of app.ts tick, togglePause and watchPause. */
class Rig {
  declare now: number; declare said: any[]; declare coach: any; declare stats: any; declare laps: any; declare log: any;
  declare workout: any; declare auto: any; declare resumed: any;
  constructor({ plan = null }: { plan?: any } = {}) {
    this.now = T0;
    this.said = [];
    this.coach = new Coach({ mode: 'power', low: 160, high: 200 });
    this.coach.anchors = { power: 200, hr: 190 };
    this.stats = new RideStats();
    this.laps = new Laps({ every: 0, unit: 'min' });
    this.log = new RideLog(null);
    this.log.start(this.now, 'test');
    this.workout = new Workout({ say: (t) => { this.said.push(t); return true; }, onBand() {}, storage: memoryStorage() });
    if (plan) this.workout.start(this.coach, this.now, false, plan);
    this.auto = new AutoResume();
  }

  /** `sec` seconds of one reading, or of what a function of the second gives. */
  ride(sec, reading) {
    for (let i = 0; i < sec; i++) {
      this.now += 1000;
      const live = { mph: null, leftPct: null, ...(typeof reading === 'function' ? reading(i) : reading) };
      const { coach, stats, laps, log, workout } = this;
      if (coach.paused) {
        const since = this.auto.read({ t: this.now, watts: live.watts, rpm: live.rpm });
        if (since !== null) {
          this.resumed = { at: this.now, since, line: coach.resume(this.now, since) };
          log.event(since, 'resume');
          giveBack(since, { samples: log.data.samples, stats, coach, laps, workout });
        }
      }
      log.sample(this.now, { ...live, ...(coach.paused ? { held: true } : {}) });
      stats.add({ t: this.now, ...live, held: coach.paused });
      const { phase } = coach.update(this.now, live);
      if (phase !== 'stopped') laps.add(live);
      workout.tick({ now: this.now, live, phase });
    }
    return this;
  }

  pause() {
    this.coach.pause(this.now);
    this.log.event(this.now, 'pause');
    this.auto.begin();
    return this;
  }
}

test('Q1 I forgot to tap Resume: is anything lost?', () => {
  const a = new Rig().ride(300, RIDING).pause().ride(120, STILL).ride(600, { ...RIDING, watts: 210 });
  const b = new Rig().ride(300, RIDING).ride(600, { ...RIDING, watts: 210 });
  assert.equal(a.coach.paused, false, 'the ride is back on');
  assert.equal((a.resumed.at - a.resumed.since) / 1000, 10, 'after ten seconds of pedaling');
  const [x, y] = [a.stats.snapshot(), b.stats.snapshot()];
  assert.equal(x.movingMs, y.movingMs, 'every ridden second counts');
  assert.equal(x.avgWatts, y.avgWatts);
  assert.equal(x.kj, y.kj);
  assert.equal(x.avgHr, y.avgHr, 'and the heart rate of the stop does not');
  assert.equal(a.laps.current().ms, 900000);
  assert.equal(a.log.data.samples.filter((s) => s.held).length, 120, 'only the stop stays held in the saved ride');
  assert.match(a.resumed.line, /back on/i);
});

test('Q2 I stopped ten minutes for the view: do my averages drop?', () => {
  const a = new Rig().ride(300, RIDING);
  const before = a.stats.snapshot();
  a.pause().ride(600, STILL);
  const during = a.stats.snapshot();
  assert.equal(a.coach.paused, true, 'still paused, however long');
  for (const k of ['avgWatts', 'np', 'avgHr', 'avgRpm', 'movingMs', 'kj']) assert.equal(during[k], before[k], k);
  assert.equal(during.elapsedMs, before.elapsedMs + 600000, 'only the ride clock runs on');
});

test('Q2b the averages on the Power and Heart rate views hold still too', () => {
  const r = new Ride({ ftp: 200, maxHr: 190 });
  for (let i = 0; i < 300; i++) r.add(RIDING);
  const was = [r.hrSum / r.hrSec, r.wattSum / r.pedalSec, r.hrSec, ...r.hrMs];
  for (let i = 0; i < 600; i++) r.add(STILL, true);
  assert.deepEqual([r.hrSum / r.hrSec, r.wattSum / r.pedalSec, r.hrSec, ...r.hrMs], was);
  assert.equal(r.last.hr, 110, 'while the live number stays live');
  r.count(RIDING);
  assert.equal(r.hrSec, 301, 'a second given back counts');
});

test('Q3 my foot knocks the pedal round, or I shuffle at the light: does it start up on me?', () => {
  const knock = (every, len, watts) => (i) => (i % every < len ? { ...STILL, watts, rpm: 30 } : STILL);
  for (const [name, f] of [['one knock every 20 s', knock(20, 1, 60)], ['a hard shove, three seconds of the 3 s average', knock(30, 3, 90)], ['a shuffle every 5 s', knock(5, 2, 120)], ['soft pedaling under 40 W', { ...STILL, watts: 25, rpm: 50 }]] as const) {
    assert.equal(new Rig().ride(60, RIDING).pause().ride(180, f).coach.paused, true, name);
  }
});

test('Q3b the app smooths watts over three seconds: is a nudge every few seconds still only a nudge?', () => {
  for (const every of [4, 5, 7]) {
    const avg = new RollingAvg(3000);
    const a = new Rig().ride(60, RIDING).pause();
    a.ride(180, (i) => { avg.push(a.now, i % every === 0 ? 120 : 0); return { ...STILL, watts: avg.value(a.now) }; });
    assert.equal(a.coach.paused, true, `every ${every} s`);
    a.ride(30, RIDING);
    assert.equal(a.coach.paused, false, 'and riding off still ends the pause');
    assert.ok(a.log.data.samples.filter((s) => s.held).length >= 170, 'without counting the wait');
  }
});

test('Q3c the seconds I get back: do they land in the zones I rode them in?', () => {
  resetZones();
  const anchors = { power: 200, hr: 190 };
  const a = new Rig().ride(60, RIDING).pause().ride(60, STILL);
  let moved = 0;
  const back = [...Array(10)].map((_, i) => ({ t: a.now + (i + 1) * 1000, watts: i < 9 ? 100 : 240, hr: 120, held: true }));
  giveBack(back[0].t, { samples: back, stats: a.stats, coach: a.coach, laps: a.laps, workout: a.workout, ridden: (s, ms) => { moved += ms; giveBackZone(s, ms, anchors); } });
  assert.equal(moved, 10000);
  assert.deepEqual([zoneMs().power[0], Math.max(...zoneMs().power.slice(3))], [9000, 1000], 'nine easy seconds, one hard one');
  resetZones();
});

test('Q4 I push the bike along, or it rolls, with nobody pedaling: does it start?', () => {
  assert.equal(new Rig().ride(60, RIDING).pause().ride(180, { watts: 0, hr: 120, rpm: null, mph: 9 }).coach.paused, true, 'pedals still');
  assert.equal(new Rig().ride(60, RIDING).pause().ride(180, { watts: null, hr: 120, rpm: null, mph: 9 }).coach.paused, true, 'and with no pedals to ask');
});

test('Q5 only a power meter, no cadence and no strap: does it still work?', () => {
  const a = new Rig().ride(120, { watts: 170, hr: null, rpm: null }).pause().ride(60, { watts: 0, hr: null, rpm: null }).ride(60, { watts: 170, hr: null, rpm: null });
  assert.equal(a.coach.paused, false);
  assert.equal(a.stats.snapshot().movingMs, 180000);
  assert.equal(new Rig().pause().ride(20, { watts: null, hr: null, rpm: null }).ride(20, { watts: null, hr: null, rpm: 85 }).coach.paused, false, 'cadence alone will do');
});

test('Q6 no sensors, or only a strap: does it ever guess?', () => {
  for (const s of [{ watts: null, hr: null, rpm: null }, { watts: null, hr: 165, rpm: null }]) {
    assert.equal(new Rig().ride(60, s).pause().ride(900, s).coach.paused, true, 'it waits for my tap');
  }
});

test('Q7 I pause while still rolling up to the light: does it bounce straight back?', () => {
  const a = new Rig().ride(60, RIDING).pause().ride(15, RIDING).ride(60, STILL);
  assert.equal(a.coach.paused, true, 'fifteen more seconds of pedaling is still a pause');
  a.ride(12, RIDING);
  assert.equal(a.coach.paused, false);
  assert.equal(a.log.data.samples.filter((s) => s.held).length, 75, 'and the roll up to the light stays out');
});

test('Q7b my hand brushes Pause and I ride on: do I lose the ride?', () => {
  const a = new Rig().ride(60, RIDING).pause().ride(120, PEDALING);
  assert.equal(a.coach.paused, false);
  assert.equal(a.stats.snapshot().movingMs, 180000, 'not a second');
});

test('Q7c I stop, and my pedals stay stuck on their last number: does the workout go on without me?', () => {
  const a = new Rig({ plan: 'vo2' }).ride(700, RIDING);
  const left = a.workout.plan.left();
  a.pause().ride(120, RIDING);
  assert.equal(a.coach.paused, true, 'the same watts to the last one, for two minutes, is no pedaling');
  assert.equal(a.workout.plan.left(), left);
  a.ride(20, STILL).ride(12, PEDALING);
  assert.equal(a.coach.paused, false, 'and real pedaling still ends it');
});

test('Q8 I pause in the middle of an interval: what does its clock do?', () => {
  const a = new Rig({ plan: 'vo2' }).ride(700, RIDING);
  const left = a.workout.plan.left();
  const idx = a.workout.plan.idx;
  a.pause().ride(300, STILL);
  assert.equal(a.workout.plan.left(), left, 'it holds the time that was left');
  a.ride(20, { ...RIDING, watts: 225 });
  assert.equal(a.workout.plan.idx, idx);
  assert.equal(a.workout.plan.left(), left - 20000, 'and runs again from the first pedal stroke');
});

test('Q9 the page closes while I am paused: is the ride whole when I come back?', () => {
  const a = new Rig().ride(300, RIDING).pause().ride(60, STILL);
  const saved = JSON.parse(JSON.stringify(a.log.data)); // what the phone kept
  const snap = summarize(saved.samples);
  assert.equal(snap.movingMs, 300000, 'the pause is still a pause');
  assert.equal(Math.round(snap.avgWatts), 180);
  const back = new RideLog(null);
  back.resume(saved, a.now + 600000);
  assert.equal(back.data.events.filter((e) => e.type === 'resume').length, 1, 'going on ends the pause');
  back.resume(back.data, a.now + 700000);
  assert.equal(back.data.events.filter((e) => e.type === 'resume').length, 1, 'once');
});

test('Q10 does the file for Garmin agree?', () => {
  const a = new Rig().ride(60, RIDING).pause().ride(60, STILL).ride(60, RIDING);
  const { samples, events } = a.log.data;
  const [p, r] = ['pause', 'resume'].map((t) => events.find((e) => e.type === t));
  assert.equal((r.t - p.t) / 1000, 61, 'stopped from the tap to the first pedal stroke');
  assert.ok(samples.every((s) => Boolean(s.held) === (s.t > p.t && s.t < r.t)), 'held seconds are the ones between them');
  assert.ok(rideToFit({ samples, events }).length > 0);
});

test('Q11 how do I know it happened?', () => {
  const app = readFileSync(new URL('../../src/app.ts', import.meta.url), 'utf8');
  assert.match(app, /showPause\(`Back on, \$\{[^`]+\} s kept`\)/, 'the Pause button says so for a moment');
  assert.match(app, /giveBackClusters\(back\);\s+giveBackMiles\(back\);\s+voice\.say\(line, 'step'\)/, 'and the coach says it');
});
