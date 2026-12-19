/**
 * Simulated riders for the replay harness: each persona is a habit a real
 * rider has (goes out too hard, fades, reacts slowly, stops at lights,
 * pedals unevenly). A rider aims at the workout's target watts with its own
 * bias, lag and noise, and listens: "Push 15 watts." moves it up by however
 * much of the ask it tends to follow. So a run shows whether the coach's
 * lines actually get the rider back in the band, not only what it said.
 *
 * Heart rate follows power with a ~25 s lag and a slow drift, on a line
 * anchored to the rider's own FTP and threshold heart rate (heartAt below).
 * Every rider is seeded, so a run is repeatable.
 */

/**
 * The personas. bias is the share of the target aimed at per kind of step;
 * tau is seconds to settle on a new aim; noise is watts of stroke-to-stroke
 * wobble; fade is the share lost by the end of each work step; comply is the
 * share of a nudge acted on; stops is [every s, for s] of standing still.
 */
export const PERSONAS = {
  steady: { desc: 'Does what is asked, settles in a few seconds', bias: {}, tau: 5, noise: 6, fade: 0, comply: 0.8 },
  eager: { desc: 'Goes out too hard and rides the rests hot', bias: { work: 1.12, rest: 1.35 }, tau: 4, noise: 8, fade: 0, comply: 0.5 },
  fader: { desc: 'Starts each interval on target, fades 15% by the end', bias: {}, tau: 6, noise: 7, fade: 0.15, comply: 0.6, drift: 1.4 }, // drifts 1.4x: the tiring rider
  lagger: { desc: 'Slow to answer a step change, undershoots starts', bias: { work: 0.95 }, tau: 22, noise: 6, fade: 0, comply: 0.7 },
  stopper: { desc: 'Stops 30 s every 5 minutes (lights, a bottle)', bias: {}, tau: 6, noise: 7, fade: 0, comply: 0.7, stops: [300, 30] },
  noisy: { desc: 'Uneven pedaling: power jumps 25 W stroke to stroke', bias: {}, tau: 5, noise: 25, fade: 0, comply: 0.7 },
  ignorer: { desc: 'Hears the coach but does not change anything', bias: { work: 0.9, rest: 1.2 }, tau: 6, noise: 7, fade: 0, comply: 0 },
};

/** Small seeded random numbers (mulberry32), so every run is the same. @param {number} seed */
export function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Watts asked for by one coach line, as the rider hears it.
 * A heart-rate nudge names the band edge ("Heart rate over 160. Ease
 * off."): the rider reads the gap from their own heart rate, so give hr
 * to size it; without hr it counts as the smallest gap the coach speaks
 * up for (3 beats), so it still reads as a nudge.
 * A power nudge names the band edge too ("Ease under 110 watts.", "Push
 * above 214 watts."): sized from the rider's own watts to 5 W past the edge
 * (told "under 110", a rider aims to land inside it, not on it), in steps
 * of 5 as the old "Ease 15 watts" was; without watts it counts as 5.
 * The step's own line ("Rest. Ease under 110 watts.") is the new step,
 * which the rider aims at afresh, not a nudge.
 * @param {string} text
 * @param {number|null} [hr] the rider's heart rate as they hear it
 * @param {number|null} [watts] the rider's power as they hear it
 * @returns {number} positive to go up, negative to ease, 0 for anything else
 */
export function askedWatts(text, hr = null, watts = null) {
  const target = /\b(Ease under|Push above) (\d+) watts\b/.exec(text);
  if (target && !/^Rest\. /.test(text)) {
    const gap = watts === null ? 5 : Math.max(5, Math.round((Math.abs(watts - Number(target[2])) + 5) / 5) * 5);
    return target[1] === 'Push above' ? gap : -gap;
  }
  const edge = /\bHeart rate (over|under) (\d+)\b/.exec(text);
  if (edge) {
    const beats = hr === null ? 3 : Math.max(1, Math.abs(Math.round(hr) - Number(edge[2])));
    return (edge[1] === 'under' ? 1 : -1) * beats * 2.4; // same response as the old "Push/Ease N beats" at that moment
  }
  const m = /\b(Push|Ease) (\d+) (watts|beats?)\b/.exec(text);
  if (m) {
    const n = Number(m[2]) * (m[3] === 'watts' ? 1 : 2.4); // a beat is roughly 2.4 W at steady state
    return m[1] === 'Push' ? n : -n;
  }
  if (/Ease right off/.test(text)) return -40;
  return 0;
}

/**
 * The heart rate a rider settles at for a power, before drift: a straight
 * line from a soft-pedal heart rate at 0 W to threshold heart rate at FTP.
 * Source: Coggan's power training levels (TrainingPeaks, "Power Training
 * Levels", https://www.trainingpeaks.com/learn/articles/power-training-levels/,
 * sources.js power-levels) pair each power level (% of FTP) with an average
 * heart rate (% of threshold heart rate): level 2, 56-75% FTP, 69-83%;
 * level 3, 76-90%, 84-94%; level 4, 91-105%, 95-105%; level 5, 106-120%,
 * over 106%. With a 60 bpm soft-pedal anchor and threshold 173 at FTP 200
 * this line gives 77%, 89%, 99% and 108% of threshold at those levels'
 * middles, inside every band. It is anchored per rider (FTP, threshold), not
 * one global line: the old 95 + 0.42 W put a 200 W FTP rider at 179 bpm at
 * FTP before drift, past their own threshold (LESSONS: a simulated heart
 * that lives near max).
 * @param {number} watts
 * @param {{ftp: number, lthr: number, restHr: number}} body
 */
export function heartAt(watts, { ftp, lthr, restHr }) {
  return restHr + ((lthr - restHr) * watts) / ftp;
}

/** The watts that settle at a heart rate, before drift: heartAt turned round. */
export function wattsAt(hr, { ftp, lthr, restHr }) {
  return ((hr - restHr) * ftp) / (lthr - restHr);
}

/**
 * Cardiac drift: heart rate creeping up at the same power, as a share of the
 * settled heart rate per hour of riding. TrainingPeaks' decoupling article
 * (https://www.trainingpeaks.com/learn/articles/aerobic-endurance-and-decoupling/,
 * sources.js decoupling): heart rate "gradually rises during a steady effort,
 * even though their power or pace stays the same"; first half against second
 * half, under 5% is strong aerobic endurance, 5-10% fatigue. 2% an hour
 * (about 3.5 bpm an hour at 173; half against half, about 1% over an hour)
 * is a fit rider: the owner holds 173-175 at threshold for 90 minutes
 * (zones.js applyHrThreshold). The fader (drift 1.4) runs 2.8%. A task that
 * needs more (a hot day, a tired rider) asks for it by name (Rider driftPct,
 * hrShift), not by a hot model.
 */
export const DRIFT_PCT_PER_HOUR = 2;

/**
 * Seconds a rider holds an "ease to about N watts" before going back to the
 * plan on their own, if nothing repeats it or asks for more: the near-max
 * line comes back at least every 3 minutes while it stands (spotlight.js), so
 * a rider who keeps hearing it keeps easing. A push, or a new step, ends it sooner.
 */
export const EASE_HOLD_SEC = 180;

/**
 * The number an "ease to about N watts" or "stay under N watts and let it
 * come down" line names (heart-guard.js easeTarget, the near-max line), or
 * null for any other line. Not a band-edge nudge (askedWatts): the rider
 * rides to that number, whatever the plan says, until it stops being said.
 * @param {string} text
 * @returns {number|null}
 */
export function easeTo(text) {
  const m = /\b(?:[Ee]ase to about|[Ss]tay under) (\d+) watts and let it come down\b|\b[Ee]ase to about (\d+) watts\b/.exec(text);
  return m ? Number(m[1] ?? m[2]) : null;
}

export class Rider {
  /**
   * @param {keyof PERSONAS} name
   * @param {{seed?: number, maxHr?: number, ftp?: number, lthr?: number|null, restHr?: number, driftPct?: number|null, hrShift?: number}} [o]
   *   maxHr: heart rate never reads above it; ftp, lthr: the rider's own body, which heart rate is
   *   anchored to (lthr unknown: the owner's ratio, 173 of 190); restHr: soft-pedal heart rate at 0 W;
   *   driftPct: % an hour heart rate creeps at the same power (default the persona's, DRIFT_PCT_PER_HOUR);
   *   hrShift: bpm the heart runs over its usual line today (heat, fatigue), for a task that needs a hot heart;
   *   from: the second hrShift starts (a heart that runs away mid-ride), 0 for the whole ride
   */
  constructor(name, { seed = 7, maxHr = 190, ftp = 200, lthr = null, restHr = 60, driftPct = null, hrShift = 0, from = 0 } = {}) {
    const p = PERSONAS[name];
    if (!p) throw new Error(`Unknown persona "${name}". Try: ${Object.keys(PERSONAS).join(', ')}`);
    this.name = name;
    this.p = p;
    this.maxHr = maxHr;
    this.body = { ftp, lthr: lthr ?? Math.round((maxHr * 173) / 190), restHr };
    this.driftPct = driftPct ?? DRIFT_PCT_PER_HOUR * (p.drift ?? 1);
    this.hrShift = hrShift;
    this.shiftFrom = from;
    this.rand = seeded(seed);
    this.sec = 0;
    this.w = 90;
    this.hr = restHr + 20; // sitting on the bike, about to roll
    this.extra = 0; // watts added by nudges it took on
    this.stepKey = '';
    this.cap = null; // {watts, until}: an "ease to about N watts" it is riding to
  }

  /** The watts this rider settles at for a heart rate (a heart-rate band's middle), before drift. @param {number} hr */
  wattsFor(hr) {
    return Math.max(60, wattsAt(hr - (this.sec >= this.shiftFrom ? this.hrShift : 0), this.body));
  }

  /** A coach line reached the rider. @param {string} text */
  hear(text) {
    const to = easeTo(text);
    if (to !== null) {
      // a rider told to ease to a number rides toward it, as much as they follow the coach; an ignorer doesn't
      if (this.p.comply > 0) {
        this.cap = { watts: Math.round(this.w - this.p.comply * (this.w - to)), until: this.sec + EASE_HOLD_SEC };
        this.extra = Math.min(0, this.extra); // pushes heard before no longer stand
      }
      return;
    }
    const asked = askedWatts(text, this.hr, this.w);
    if (asked > 0 && this.cap) {
      // told to push again (the near-max line has cleared): back to the plan's own watts, not the plan plus
      // the gap from the eased number
      this.cap = null;
      this.extra = 0;
      return;
    }
    this.extra += this.p.comply * asked;
  }

  /**
   * The next 1 s reading.
   * @param {{watts: number, kind: string, rep?: number, left?: number, ms?: number}} target what to aim at
   * @returns {{hr: number, watts: number, rpm: number, leftPct: number, mph: null, speedSource: null}}
   */
  next(target) {
    const p = this.p;
    const key = `${target.kind}:${target.rep ?? 0}`;
    if (key !== this.stepKey) {
      this.stepKey = key; // a new step: the rider aims afresh
      this.extra = 0;
      this.cap = null;
    }
    if (this.cap && this.sec >= this.cap.until) this.cap = null; // not said again for a while: back to the plan
    const progress = target.ms ? 1 - (target.left ?? 0) / target.ms : 0;
    const fade = target.kind === 'work' ? 1 - p.fade * progress : 1;
    let aim = Math.max(0, target.watts * (p.bias[target.kind] ?? 1) * fade + this.extra);
    if (this.cap) aim = Math.min(aim, this.cap.watts);
    this.w += (aim - this.w) / p.tau;
    const stopped = p.stops && this.sec % p.stops[0] >= p.stops[0] - p.stops[1];
    const wobble = (this.rand() + this.rand() + this.rand() - 1.5) * p.noise * 1.4;
    const watts = stopped ? 0 : Math.max(0, Math.round(this.w + wobble));
    const settled = heartAt(watts, this.body);
    const aimHr = watts ? settled * (1 + (this.driftPct / 100) * (this.sec / 3600)) + (this.sec >= this.shiftFrom ? this.hrShift : 0) : this.body.restHr + 15;
    this.hr += (aimHr - this.hr) / 25;
    this.sec += 1;
    const rpm = stopped ? 0 : Math.round((target.kind === 'work' ? 96 : 87) + (this.rand() - 0.5) * 4);
    this.hr = Math.min(this.hr, this.maxHr); // a real heart tops out (LESSONS: keep simulated data inside real limits)
    return { hr: Math.round(this.hr), watts, rpm, leftPct: 49 + (this.rand() - 0.5) * 2, mph: null, speedSource: null };
  }
}

/**
 * Readings from a ride log saved by the app (the Event log's download), one a second.
 * @param {{samples: Array<{hr?: number, watts?: number, rpm?: number, mph?: number}>}} log
 */
export function logReadings(log) {
  return (log.samples ?? []).map((s) => ({
    hr: s.hr ?? null, watts: s.watts ?? null, rpm: s.rpm ?? null, mph: s.mph ?? null, speedSource: s.mph ? 'sensor' : null,
  }));
}
