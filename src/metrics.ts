/**
 * Ride metrics, built up one 1 Hz sample at a time so the page can show
 * them live and the same code can summarize a saved log afterwards.
 *
 * - average power: over moving time only (stops don't drag it down)
 * - normalized power (NP): 4th-power mean of the 30 s rolling average,
 *   the usual measure of how hard a variable ride really was
 * - kilojoules: total work, watts x seconds / 1000
 * - efficiency factor (EF): NP / average heart rate, watts per heartbeat;
 *   it rises as aerobic fitness improves
 * - heart rate drift: Pw:HR decoupling, the drop in watts per heartbeat
 *   from the first half of the ride to the second; above about 5% the
 *   rider is fading at that effort
 */

export const MOVING_WATTS = 15;
const MIN_DRIFT_MS = 10 * 60 * 1000; // drift needs at least 10 moving minutes

export class RideStats {
  declare elapsedMs: number; declare heldMs: number; declare movingMs: number; declare joules: number; declare watts: any;
  declare hr: any; declare rpm: any; declare left: any; declare window: any[]; declare np4: any; declare pairs: any[];
  declare lastT: number; declare powerSeen: boolean;
  constructor() {
    this.elapsedMs = 0;
    this.heldMs = 0; // paused: the clock on the ride bar waits for it (paused.ts)
    this.movingMs = 0;
    this.joules = 0;
    this.watts = { sum: 0, n: 0 };
    this.hr = { sum: 0, n: 0, max: null };
    this.rpm = { sum: 0, n: 0 };
    this.left = { sum: 0, n: 0 }; // left pedal share while pedaling
    this.window = []; // last 30 s of watts, for NP
    this.np4 = { sum: 0, n: 0 };
    this.pairs = []; // [watts, hr] per moving second, for drift
    this.lastT = null;
    this.powerSeen = false; // any power reading at all: without one, power numbers are missing, not zero
  }

  /**
   * Add one sample.
   * @param s
   *   held: the rider paused; the clock runs, nothing else counts
   */
  add({ t, hr = null, watts = null, rpm = null, leftPct = null, held = false }: {t: number, hr?: number|null, watts?: number|null, rpm?: number|null, leftPct?: number|null, held?: boolean}) {
    const dt = this.lastT === null ? 1000 : Math.min(Math.max(t - this.lastT, 0), 5000);
    this.lastT = t;
    this.elapsedMs += dt;
    if (held) this.heldMs += dt;
    else this.count({ hr, watts, rpm, leftPct }, dt);
  }

  /** A held second that turns out to have been ridden (auto-resume.ts): everything but the elapsed time, which ran. */
  giveBack({ hr = null, watts = null, rpm = null, leftPct = null }: Loose, dt: number) {
    this.heldMs = Math.max(0, this.heldMs - dt);
    this.count({ hr, watts, rpm, leftPct }, dt);
  }

  /** What a ridden second adds. */
  count({ hr, watts, rpm, leftPct }, dt) {
    if (Number.isFinite(watts)) this.powerSeen = true;
    const w = watts ?? 0;
    this.joules += (w * dt) / 1000;
    const moving = w >= MOVING_WATTS;
    // no power reading at all (a heart-rate-only ride): a live heart rate counts as riding;
    // with power, 0 W is a stop whatever the heart rate (Pause covers a stop on a strap-only ride)
    if (!Number.isFinite(watts) && hr > 0) this.movingMs += dt;
    if (moving) {
      this.movingMs += dt;
      this.watts.sum += w;
      this.watts.n += 1;
      if (rpm) {
        this.rpm.sum += rpm;
        this.rpm.n += 1;
      }
      if (hr) this.pairs.push([w, hr]);
      if (leftPct !== null) {
        this.left.sum += leftPct;
        this.left.n += 1;
      }
    }
    if (hr) {
      this.hr.sum += hr;
      this.hr.n += 1;
      this.hr.max = Math.max(this.hr.max ?? 0, hr);
    }
    this.window.push(w);
    if (this.window.length > 30) this.window.shift();
    if (this.window.length === 30) {
      const avg = this.window.reduce((a, b) => a + b, 0) / 30;
      this.np4.sum += avg ** 4;
      this.np4.n += 1;
    }
  }

  /** @returns current values; null where there's not enough data yet */
  snapshot(): Loose {
    const mean = (x) => (x.n ? x.sum / x.n : null);
    const np = this.np4.n && this.powerSeen ? (this.np4.sum / this.np4.n) ** 0.25 : null;
    const avgHr = mean(this.hr);
    return {
      elapsedMs: this.elapsedMs,
      heldMs: this.heldMs,
      movingMs: this.movingMs,
      avgWatts: mean(this.watts),
      np,
      kj: this.powerSeen ? this.joules / 1000 : null,
      avgHr,
      maxHr: this.hr.max,
      avgRpm: mean(this.rpm),
      avgLeftPct: mean(this.left),
      ef: np && avgHr ? np / avgHr : null,
      driftPct: this.drift(),
    };
  }

  /** Pw:HR decoupling in percent, or null under 10 moving minutes. */
  drift() {
    if (this.pairs.length * 1000 < MIN_DRIFT_MS) return null;
    const half = Math.floor(this.pairs.length / 2);
    const ratio = (rows) => {
      const w = rows.reduce((a, r) => a + r[0], 0);
      const h = rows.reduce((a, r) => a + r[1], 0);
      return w / h;
    };
    const first = ratio(this.pairs.slice(0, half));
    const second = ratio(this.pairs.slice(half));
    return ((first - second) / first) * 100;
  }
}

/**
 * Metrics for a whole saved ride.
 * @returns RideStats snapshot
 */
export function summarize(samples: Array<{t: number, hr?: number|null, watts?: number|null, rpm?: number|null}>): Loose {
  const stats = new RideStats();
  for (const s of samples) stats.add(s);
  return stats.snapshot();
}

/**
 * h:mm:ss or m:ss.
 * */
export function clock(ms: number): string {
  const total = Math.floor(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}

