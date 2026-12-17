/**
 * Breathing rate estimated from the chest strap's beat-to-beat (RR)
 * intervals. Breathing nudges heart rate up on the in-breath and down on
 * the out-breath (respiratory sinus arrhythmia), so the RR series carries
 * a small rhythm at the breathing rate. We resample the last 32 s of RR
 * to an even 4 Hz series, remove its trend, and find the strongest
 * rhythm between 9 and 54 breaths a minute.
 *
 * It is an estimate: hard efforts shrink the rhythm, and a poor strap
 * contact adds noise. When no rhythm clearly stands out, it returns null
 * rather than guess.
 */

const WINDOW_S = 32;
const HZ = 4;
const BAND = [0.15, 0.9]; // Hz: 9 to 54 breaths a minute
const CLEAR = 3; // peak must stand this far above the band's average

export class BreathRate {
  constructor() {
    this.beats = []; // [time ms, rr ms]
    this.smoothed = null;
  }

  /**
   * Add RR intervals that arrived at `now`, spaced back from it.
   * @param {number[]} rrMs
   * @param {number} now
   */
  push(rrMs, now) {
    let t = now;
    const stamped = [];
    for (let i = rrMs.length - 1; i >= 0; i--) {
      const rr = rrMs[i];
      if (rr < 250 || rr > 2000) continue; // not a real beat
      stamped.unshift([t, rr]);
      t -= rr;
    }
    this.beats.push(...stamped);
    while (this.beats.length && this.beats[0][0] < now - 60000) this.beats.shift();
  }

  /**
   * Breaths a minute, smoothed, or null when there isn't a clear rhythm.
   * @param {number} now
   * @returns {number|null}
   */
  rate(now) {
    const start = now - WINDOW_S * 1000;
    const pts = this.beats.filter(([t]) => t >= start - 2000);
    if (pts.length < WINDOW_S * 1.2 || pts[0][0] > start) return (this.smoothed = null);
    const series = [];
    let j = 0;
    for (let k = 0; k < WINDOW_S * HZ; k++) {
      const t = start + (k * 1000) / HZ;
      while (j < pts.length - 2 && pts[j + 1][0] < t) j++;
      const [t0, r0] = pts[j];
      const [t1, r1] = pts[j + 1];
      series.push(r0 + ((r1 - r0) * (t - t0)) / (t1 - t0 || 1));
    }
    const mean = series.reduce((a, b) => a + b, 0) / series.length;
    const x = series.map((v) => v - mean);
    let best = 0;
    let bestF = 0;
    let total = 0;
    let n = 0;
    for (let f = BAND[0]; f <= BAND[1]; f += 0.01) {
      let re = 0;
      let im = 0;
      for (let k = 0; k < x.length; k++) {
        const a = (2 * Math.PI * f * k) / HZ;
        re += x[k] * Math.cos(a);
        im -= x[k] * Math.sin(a);
      }
      const p = re * re + im * im;
      total += p;
      n++;
      if (p > best) (best = p), (bestF = f);
    }
    if (!total || best < CLEAR * (total / n)) return (this.smoothed = null);
    const bpm = bestF * 60;
    this.smoothed = this.smoothed === null ? bpm : this.smoothed * 0.7 + bpm * 0.3;
    return this.smoothed;
  }
}

/**
 * RR intervals for one simulated second: a heart rate with a breathing
 * rhythm in it, for the demo ride.
 * @param {number} hr bpm
 * @param {number} breaths breaths a minute
 * @param {number} sec seconds into the ride
 * @returns {number[]}
 */
export function demoRr(hr, breaths, sec) {
  const out = [];
  const base = 60000 / hr;
  let t = sec * 1000;
  while (t < (sec + 1) * 1000) {
    const rr = base * (1 + 0.035 * Math.sin((2 * Math.PI * breaths * t) / 60000));
    out.push(Math.round(rr));
    t += rr;
  }
  return out;
}
