/**
 * Live trend chart: the last 10 minutes of heart rate and power, each in
 * its own lane with its own scale, the coach's band shaded behind the
 * metric it's coaching. Redrawn once a second, not every frame.
 */

import { HR_ZONES } from './zones.ts';
import { HR_COLORS } from './ring.ts';

const COLORS = { hr: '#ff4d6d', power: '#a78bfa', band: 'rgba(61, 220, 132, 0.14)', grid: 'rgba(255, 255, 255, 0.06)', label: '#8592a6' };

/**
 * Value to canvas y, top = max.
 * @param h canvas height
 * @param pad top/bottom padding
 * */
export function yFor(v: number, min: number, max: number, h: number, pad: number = 6): number {
  const f = (Math.min(Math.max(v, min), max) - min) / (max - min);
  return pad + (1 - f) * (h - 2 * pad);
}

/**
 * Axis range for a series that keeps the band and every point on screen.
 * @param floorCeil smallest range to show
 * */
export function rangeFor(values: number[], [lo, hi]: [number, number], band: [number, number]|null = null): [number, number] {
  const all = values.concat(band ?? []).filter((v) => v !== null && v !== undefined);
  const min = Math.min(lo, ...all);
  const max = Math.max(hi, ...all);
  const pad = (max - min) * 0.08;
  return [Math.floor(min - pad), Math.ceil(max + pad)];
}

/**
 * Heart rate that power alone would predict, for drift shading. Fits
 * heart rate against 30 s power from about 25 s earlier (heart rate lags)
 * over the first half of the window, then predicts the whole window.
 * Where real heart rate runs above the prediction, the heart is working
 * harder for the same power: drift.
 * @param lag seconds heart rate trails power
 * @returns null until there is enough steady riding
 */
export function expectedHr(points: Array<{hr: number|null, watts: number|null}>, lag: number = 25): Array<number|null>|null {
  const w30 = [];
  const q = [];
  let sum = 0;
  let cnt = 0;
  for (const p of points) {
    q.push(p.watts);
    if (p.watts !== null && p.watts !== undefined) (sum += p.watts), cnt++;
    if (q.length > 30) {
      const o = q.shift();
      if (o !== null && o !== undefined) (sum -= o), cnt--;
    }
    w30.push(cnt ? sum / cnt : null);
  }
  const x = (i) => (i >= lag ? w30[i - lag] : null);
  const pairs = [];
  for (let i = lag; i < Math.floor(points.length / 2); i++) {
    const hr = points[i].hr;
    if (hr && x(i) > 40) pairs.push([x(i), hr]);
  }
  if (pairs.length < 60) return null;
  const mx = pairs.reduce((a, [w]) => a + w, 0) / pairs.length;
  const my = pairs.reduce((a, [, h]) => a + h, 0) / pairs.length;
  const cov = pairs.reduce((a, [w, h]) => a + (w - mx) * (h - my), 0);
  const vr = pairs.reduce((a, [w]) => a + (w - mx) ** 2, 0);
  if (!vr || cov <= 0) return null;
  const b = cov / vr;
  const a = my - b * mx;
  return points.map((_, i) => (x(i) > 40 ? a + b * x(i) : null));
}

export class LiveChart {
  declare canvas: any; declare windowSec: number; declare points: any[]; declare band: any; declare maxHr: number;
  constructor(canvas: HTMLCanvasElement, { windowSec = 600 }: {windowSec?: number} = {}) {
    this.canvas = canvas;
    this.windowSec = windowSec;
    this.points = []; // {hr, watts}, one per second
    this.band = null; // {mode, low, high}
  }

  push(p: {hr: number|null, watts: number|null}) {
    this.points.push({ hr: p.hr ?? null, watts: p.watts ?? null });
    if (this.points.length > this.windowSec) this.points.shift();
  }

  clear() {
    this.points = [];
  }

  /**
   * @param maxHr draws heart rate zone stripes behind the lines
   */
  setBand(mode: 'hr'|'power', low: number, high: number, maxHr?: number) {
    this.band = { mode, low, high };
    if (maxHr) this.maxHr = maxHr;
  }

  /** Faint heart rate zone stripes, labeled at the left edge. */
  zoneStripes(g, range: [number, number], w, h) {
    if (!this.maxHr) return;
    g.font = '10px system-ui, sans-serif';
    HR_ZONES.forEach((z, i) => {
      const lo = Math.max(z.lo * this.maxHr, range[0]);
      const hi = Math.min(z.hi * this.maxHr, range[1]);
      if (hi <= lo) return;
      const top = yFor(hi, ...range, h);
      const bottom = yFor(lo, ...range, h);
      g.fillStyle = HR_COLORS[i] + '14';
      g.fillRect(0, top, w, bottom - top);
      g.fillStyle = HR_COLORS[i] + '99';
      // left edge: the newest point lives at the right, so labels stay clear of it;
      // a band tucked under the lane title gets its label just after the title
      if (bottom - top > 12) {
        if (bottom > 30) g.fillText(`Z${i + 1}`, 6, bottom - 3);
        else g.fillText(`Z${i + 1}`, 110, 13);
      }
    });
  }

  /**
   * Two lanes, each with its own scale, so no line sits on another's
   * numbers: heart rate on top over its zone stripes, power below with
   * its watts. The right gutter holds each lane's scale.
   */
  draw() {
    const c = this.canvas;
    const dpr = globalThis.devicePixelRatio || 1;
    const w = c.clientWidth;
    const h = c.clientHeight;
    if (!w || !h) return;
    if (c.width !== w * dpr) {
      c.width = w * dpr;
      c.height = h * dpr;
    }
    const g = c.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);

    const hrs = this.points.map((p) => p.hr);
    const watts = this.points.map((p) => p.watts);
    const b = this.band;
    const hrRange = rangeFor(hrs, [90, 180], b?.mode === 'hr' ? [b.low, b.high] : null);
    const [wLo, wHi] = rangeFor(watts, [0, 250], b?.mode === 'power' ? [b.low, b.high] : null);
    const wRange: [number, number] = [Math.max(0, wLo), wHi]; // watts never go below zero
    const expected = expectedHr(this.points);
    const drifting = !!expected && hrs.some((v, i) => v !== null && expected[i] !== null && v > expected[i]);

    const head = 20;
    const gap = 8;
    const gutter = 34;
    const pw = w - gutter;
    const hrH = Math.round((h - head - gap) * 0.55);
    const wH = h - head - gap - hrH;
    const lanes: { top: number, h: number, range: [number, number], name: string, unit: string, color: string }[] = [
      { top: head, h: hrH, range: hrRange, name: 'HEART RATE', unit: 'bpm', color: COLORS.hr },
      { top: head + hrH + gap, h: wH, range: wRange, name: 'POWER', unit: 'W', color: COLORS.power },
    ];

    for (const [i, lane] of lanes.entries()) {
      g.save();
      g.translate(0, lane.top);
      g.beginPath();
      g.rect(0, 0, w, lane.h);
      g.clip();
      g.fillStyle = 'rgba(255, 255, 255, 0.025)';
      g.fillRect(0, 0, pw, lane.h);
      // minute grid lines
      g.strokeStyle = COLORS.grid;
      g.lineWidth = 1;
      for (let m = 1; m < this.windowSec / 60; m++) {
        const x = Math.round(pw - (m * 60 * pw) / this.windowSec) + 0.5;
        g.beginPath();
        g.moveTo(x, 0);
        g.lineTo(x, lane.h);
        g.stroke();
      }
      if (i === 0) this.zoneStripes(g, hrRange, pw, lane.h);
      if (b && (b.mode === 'hr') === (i === 0)) {
        const top = yFor(b.high, ...lane.range, lane.h);
        g.fillStyle = COLORS.band;
        g.fillRect(0, top, pw, yFor(b.low, ...lane.range, lane.h) - top);
      }
      if (i === 0) {
        this.drift(hrs, expected, hrRange, pw, lane.h);
        this.line(hrs, hrRange, COLORS.hr, pw, lane.h, 2.5);
      } else {
        this.line(watts, wRange, COLORS.power, pw, lane.h, 2);
      }
      // the lane's own name and scale
      g.font = '600 10px system-ui, sans-serif';
      g.fillStyle = lane.color;
      g.fillText(`${lane.name} · ${lane.unit}`, 6, 13);
      g.font = '11px system-ui, sans-serif';
      g.fillStyle = COLORS.label;
      g.textAlign = 'right';
      g.fillText(String(lane.range[1]), w - 4, 11);
      g.fillText(String(lane.range[0]), w - 4, lane.h - 3);
      g.textAlign = 'left';
      g.restore();
    }

    g.font = '12px system-ui, sans-serif';
    g.fillStyle = COLORS.label;
    g.fillText(`last ${this.windowSec / 60} min`, 6, 14);
    if (drifting) {
      g.fillStyle = 'rgba(255, 77, 109, 0.85)';
      g.textAlign = 'right';
      g.fillText('▮ heart rate higher than usual for this power', w - 6, 14);
      g.textAlign = 'left';
    }
  }

  /**
   * Shade between heart rate and what power predicts: red where heart
   * rate runs above it (drift), faint green below; the prediction dashed.
   */
  drift(hrs, expected, range: [number, number], w, h) {
    if (!expected) return;
    const g = this.canvas.getContext('2d');
    const step = w / (this.windowSec - 1);
    const x0 = w - (hrs.length - 1) * step;
    for (let i = 1; i < hrs.length; i++) {
      const [h0, h1, e0, e1] = [hrs[i - 1], hrs[i], expected[i - 1], expected[i]];
      if (h0 === null || h1 === null || e0 === null || e1 === null) continue;
      const xa = x0 + (i - 1) * step;
      const xb = x0 + i * step;
      g.fillStyle = h1 > e1 ? 'rgba(255, 77, 109, 0.32)' : 'rgba(61, 220, 132, 0.10)';
      g.beginPath();
      g.moveTo(xa, yFor(h0, ...range, h));
      g.lineTo(xb, yFor(h1, ...range, h));
      g.lineTo(xb, yFor(e1, ...range, h));
      g.lineTo(xa, yFor(e0, ...range, h));
      g.fill();
    }
    g.setLineDash([4, 4]);
    this.line(expected, range, 'rgba(255, 255, 255, 0.35)', w, h, 1);
    g.setLineDash([]);
  }

  /** Draw one series, right-aligned so the newest point is at the right edge. */
  line(values, range: [number, number], color, w, h, width) {
    const g = this.canvas.getContext('2d');
    const step = w / (this.windowSec - 1);
    const x0 = w - (values.length - 1) * step;
    g.strokeStyle = color;
    g.lineWidth = width;
    g.lineJoin = 'round';
    g.shadowColor = color; // neon glow on the line
    g.shadowBlur = 8;
    g.beginPath();
    let pen = false;
    let last = null;
    values.forEach((v, i) => {
      if (v === null) {
        pen = false;
        return;
      }
      const x = x0 + i * step;
      const y = yFor(v, ...range, h);
      if (pen) g.lineTo(x, y);
      else g.moveTo(x, y);
      pen = true;
      last = [x, y];
    });
    g.stroke();
    if (last) {
      // a bright dot marks "now" at the right edge
      g.fillStyle = color;
      g.beginPath();
      g.arc(last[0] - width, last[1], width + 2, 0, Math.PI * 2);
      g.fill();
    }
    g.shadowBlur = 0;
  }
}
