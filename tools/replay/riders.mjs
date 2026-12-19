/**
 * Simulated riders for the replay harness: each persona is a habit a real
 * rider has (goes out too hard, fades, reacts slowly, stops at lights,
 * pedals unevenly). A rider aims at the workout's target watts with its own
 * bias, lag and noise, and listens: "Push 15 watts." moves it up by however
 * much of the ask it tends to follow. So a run shows whether the coach's
 * lines actually get the rider back in the band, not only what it said.
 *
 * Heart rate follows power with a ~25 s lag and a slow drift, the same
 * model the demo ride uses. Every rider is seeded, so a run is repeatable.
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
  fader: { desc: 'Starts each interval on target, fades 15% by the end', bias: {}, tau: 6, noise: 7, fade: 0.15, comply: 0.6, drift: 1.4 },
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

export class Rider {
  /**
   * @param {keyof PERSONAS} name
   * @param {{seed?: number, maxHr?: number}} [o] maxHr: heart rate never reads above it
   */
  constructor(name, { seed = 7, maxHr = 190 } = {}) {
    const p = PERSONAS[name];
    if (!p) throw new Error(`Unknown persona "${name}". Try: ${Object.keys(PERSONAS).join(', ')}`);
    this.name = name;
    this.p = p;
    this.maxHr = maxHr;
    this.rand = seeded(seed);
    this.sec = 0;
    this.w = 90;
    this.hr = 95;
    this.extra = 0; // watts added by nudges it took on
    this.stepKey = '';
  }

  /** A coach line reached the rider. @param {string} text */
  hear(text) {
    this.extra += this.p.comply * askedWatts(text, this.hr, this.w);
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
    }
    const progress = target.ms ? 1 - (target.left ?? 0) / target.ms : 0;
    const fade = target.kind === 'work' ? 1 - p.fade * progress : 1;
    const aim = Math.max(0, target.watts * (p.bias[target.kind] ?? 1) * fade + this.extra);
    this.w += (aim - this.w) / p.tau;
    const stopped = p.stops && this.sec % p.stops[0] >= p.stops[0] - p.stops[1];
    const wobble = (this.rand() + this.rand() + this.rand() - 1.5) * p.noise * 1.4;
    const watts = stopped ? 0 : Math.max(0, Math.round(this.w + wobble));
    const drift = Math.min(this.sec / 60, 20) * 0.9 * (p.drift ?? 1);
    this.hr += (95 + 0.42 * watts + (watts ? drift : 0) - this.hr) / 25;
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
