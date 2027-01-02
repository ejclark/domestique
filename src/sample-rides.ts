/**
 * Made-up whole rides, for checking the after-ride summary without riding:
 * Simulate plays only a minute or two and always sends power, so the
 * summary's long-ride lines (what it trained, drift, efforts, the trust
 * check, the heart-rate load) never show there. These build a full ride's
 * seconds at once, the same shape the real sensors log.
 *
 * Deterministic: a fixed seed, so the same button shows the same summary.
 */
import { TARGETS } from './plan.ts';

/** A small seeded random, so every run of a sample is identical. */
function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

/** Heart rate that follows effort with a lag, drifts up slowly, and flattens near max. */
function heart(watts, ftp, prev, minute) {
  const target = 100 + (watts / ftp) * 70 + minute * 0.08;
  const next = prev + (target - prev) / 25;
  return next <= 172 ? next : 172 + (next - 172) * 0.35;
}

/**
 * Eric's kind of free ride, 90 minutes: warm-up, six 4-minute hard efforts
 * (the last ones fading), then a long steady block at about threshold heart
 * rate, and a cool-down.
 * @param t0 start, Unix ms
 */
export function freeRide(t0: number, ftp: number = 200) {
  const r = rng(7);
  const plan: [number, (i: number) => number][] = [[600, (i) => 110 + (i / 600) * 40]];
  for (let k = 0; k < 6; k++) {
    plan.push([240, () => ftp * (1.18 - (k >= 4 ? (k - 3) * 0.04 : 0))]); // the last two fade
    plan.push([180, () => ftp * 0.62]);
  }
  plan.push([1680, () => ftp * 0.86]);
  plan.push([600, (i) => ftp * (0.7 - (i / 600) * 0.2)]);
  const samples = [];
  let hr = 95;
  let t = t0;
  for (const [len, w] of plan) {
    for (let i = 0; i < len; i++) {
      const watts = Math.round(w(i) + (r() - 0.5) * 16);
      hr = heart(watts, ftp, hr, samples.length / 60);
      samples.push({ t, watts, hr: Math.round(hr), rpm: Math.round(86 + (r() - 0.5) * 6), mph: Math.round((10 + watts / 20) * 10) / 10, speedSource: 'power' });
      t += 1000;
    }
  }
  return samples;
}

/**
 * An hour with only a heart rate strap: no power, no cadence, no speed.
 * @param t0 start, Unix ms
 */
export function strapOnlyRide(t0: number) {
  const r = rng(11);
  const samples = [];
  let hr = 95;
  for (let i = 0; i < 3600; i++) {
    const effort = i < 600 ? 0.6 + (i / 600) * 0.25 : i < 3000 ? 0.92 : 0.7;
    hr = heart(effort * 200, 200, hr, i / 60);
    samples.push({ t: t0 + i * 1000, watts: null, hr: Math.round(hr + (r() - 0.5) * 2), rpm: null, mph: null });
  }
  return samples;
}

/**
 * The 5 × 3 min VO2 workout, done well: warm-up, five 3-minute efforts with
 * 3-minute rests, a cool-down. Returns the seconds and each effort's average
 * watts, as the workout would have saved them.
 * @param t0 start, Unix ms
 * */
export function vo2Workout(t0: number, ftp: number = 200): {samples: {t: number, watts?: number, hr?: number, rpm?: number}[], intervals: number[], inTargetPct: number|null} {
  const r = rng(13);
  const plan: [number, (i: number) => number, boolean][] = [[600, (i) => ftp * (0.55 + (i / 600) * 0.15), false]];
  for (let k = 0; k < 5; k++) {
    plan.push([180, () => ftp * (1.19 - k * 0.01), true]);
    plan.push([180, () => ftp * 0.5, false]);
  }
  plan.push([600, () => ftp * 0.5, false]);
  const samples = [];
  const intervals = [];
  // time in target, as a real workout counts it: interval seconds inside the work target (plan.ts TARGETS)
  const [lo, hi] = TARGETS.work.power.map((k) => k * ftp);
  let workS = 0;
  let inS = 0;
  let hr = 95;
  let t = t0;
  for (const [len, w, work] of plan) {
    let sum = 0;
    for (let i = 0; i < len; i++) {
      const watts = Math.round(w(i) + (r() - 0.5) * 14);
      sum += watts;
      if (work) {
        workS += 1;
        if (watts >= lo && watts <= hi) inS += 1;
      }
      hr = heart(watts, ftp, hr, samples.length / 60);
      samples.push({ t, watts, hr: Math.round(hr), rpm: Math.round(90 + (r() - 0.5) * 6) });
      t += 1000;
    }
    if (work) intervals.push(Math.round(sum / len));
  }
  return { samples, intervals, inTargetPct: workS ? (inS / workS) * 100 : null };
}
