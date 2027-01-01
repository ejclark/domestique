/**
 * Simulated sensors for testing the ride from the couch.
 *
 * DemoRide plays a scripted 6-minute loop (warm-up, steady, a two-step push
 * above FTP,
 * a stop at a light, rolling again, slow drift up, a stretch of uneven
 * pedaling and a low-cadence grind) with heart rate that
 * lags power the way a real one does, on a line anchored to the rider's own
 * FTP and threshold heart rate (heart-model.ts). LogReplay plays back the samples of
 * a saved ride at real speed. Both produce the same shape of reading the
 * real sensors feed in, once a second.
 */

import { bodyOf, heartStep } from './heart-model.js';

const LOOP_SEC = 360;

/**
 * Target watts and cadence at a point in the scripted loop.
 * @param sec seconds into the loop
 * */
export function demoScript(sec        )                               {
  const t = sec % LOOP_SEC;
  const lerp = (a, b, f) => a + (b - a) * Math.min(Math.max(f, 0), 1);
  if (t < 60) return { watts: lerp(100, 160, t / 60), rpm: lerp(80, 88, t / 60) };
  if (t < 120) return { watts: 165, rpm: 88 };
  if (t < 150) return { watts: 235, rpm: 95 }; // hard push, VO2 max: the reserve starts to drain
  if (t < 180) return { watts: 290, rpm: 100 }; // harder: anaerobic, the reserve drains fast
  if (t < 200) return { watts: 160, rpm: 88 };
  if (t < 235) return { watts: 0, rpm: 0 }; // stopped at a light
  if (t < 260) return { watts: lerp(110, 165, (t - 235) / 25), rpm: lerp(75, 88, (t - 235) / 25) };
  return { watts: lerp(165, 180, (t - 260) / 100), rpm: 90 };
}

/** Watts the demo rider aims for on a workout step. */
function aim(t) {
  const quick = t.reps <= 3;
  // too hot; in the quick demo only for the first part, then a slow recovery
  if (t.kind === 'rest' && t.rep === 2 && (!quick || t.left > t.ms * 0.4)) return 175;
  if (t.kind === 'rest' && t.rep === 1 && t.nextWatts && t.left <= 12000) return t.nextWatts * 0.95; // spinning up
  if (t.kind === 'work' && t.rep >= (quick ? 3 : 4)) return t.watts * 0.84; // fading
  return t.watts;
}

export class DemoRide {
                                                                                                                             
  /**
   * @param o aim: watts to ride for a
   *   workout step; the default tells the couch demo's story (show.ts scripts its own); anchors: the
   *   coach's max, FTP and threshold heart rate, which the simulated heart rides on (anchor() later)
   */
  constructor({ aim: aimFor = aim, anchors = null }                                                          = {}) {
    this.aimFor = aimFor;
    this.kind = 'demo';
    this.sec = 0;
    this.anchor(anchors);
    this.hr = this.body.restHr + 20; // sitting on the bike, about to roll
    this.target = null;
  }

  /**
   * Ride on this rider's numbers (app.ts passes the coach's anchors as the
   * demo starts), so heart rate sits where theirs would: threshold heart
   * rate at FTP, never past max (P-193).
   * */
  anchor(anchors                                                   ) {
    this.body = bodyOf(anchors);
  }

  /** Where this rider is, so a page loaded again can go on with them (swap.ts). */
  place() {
    return { kind: this.kind, sec: this.sec, hr: this.hr };
  }

  /** @param was from place() */
  goOn({ sec, hr }                           ) {
    if (Number.isFinite(sec)) this.sec = sec;
    if (Number.isFinite(hr)) this.hr = hr;
    return this;
  }

  /**
   * Ride a workout instead of the script, with a story for the coach to
   * react to: strong early (holds on past the end, spins up into the
   * second interval), the second rest ridden too hot, then tired legs:
   * a slow recovery and a fade in the last two intervals, so the ride
   * eases back down.
   * */
  follow(target                                                                                                                     ) {
    this.target = target;
  }

  /** @returns the next 1 s reading */
  next()                                                                 {
    const t0 = this.target;
    const { watts, rpm } = t0 ? { watts: this.aimFor(t0), rpm: t0.kind === 'work' ? 98 : 86 } : demoScript(this.sec);
    const wobble = Math.sin(this.sec * 1.7) * 6 + Math.sin(this.sec * 0.31) * 4;
    const w = watts ? Math.max(0, watts + wobble) : 0;
    this.hr = heartStep(this.hr, { watts: w, sec: this.sec, body: this.body }); // lags ~25 s, drifts 2%/h, never past max
    const t = this.sec % LOOP_SEC;
    const lopsided = t >= 270 && t < 315; // left leg tiring: spotlight shows balance
    const grind = !t0 && t >= 320 && t < 350; // big gear, low cadence: spotlight shows cadence
    this.sec += 1;
    return {
      hr: Math.round(this.hr),
      watts: Math.round(w),
      rpm: rpm ? Math.round((grind ? 64 : rpm) + Math.sin(this.sec * 0.9) * 2) : 0,
      leftPct: w ? (lopsided ? 44.5 : 49) + Math.sin(this.sec * 0.05) * 1.5 : null,
    };
  }
}

export class LogReplay {
                                          
  constructor(samples                                                                                          ) {
    this.samples = samples;
    this.i = 0;
  }

  /** @returns the next reading, or null at the end */
  next()             {
    const s = this.samples[this.i++];
    if (!s) return null;
    return { hr: s.hr ?? null, watts: s.watts ?? null, rpm: s.rpm ?? null, leftPct: s.leftPct ?? null };
  }
}
