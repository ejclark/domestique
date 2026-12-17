/**
 * The workout strip: the whole plan in one band. Each step is a block in
 * its zone color with its target range drawn bright; your actual effort is
 * traced over it as a line that turns red when a rest is ridden too hard
 * and amber when an interval falls short. A cursor marks now, and a dashed
 * line marks FTP. Data over time, targets and zones, layered in one place.
 *
 * Effort is power as a share of FTP when there's power, else heart rate
 * as a share of max mapped onto the same scale.
 */

import { targetOf } from './plan.js';
import { POWER_ZONES, zoneIndex } from './zones.js';
import { ZONE_COLORS } from './ring.js';

const TOP = 1.4; // share of FTP at the top of the strip

/** Zone color for a step, from the middle of its power target. @param {object} step */
export function stepColor(step) {
  const [lo, hi] = targetOf(step, 'power');
  return ZONE_COLORS[zoneIndex((lo + hi) / 2, 1, POWER_ZONES)];
}

/**
 * Color of the trace at one point.
 * @param {object} step
 * @param {number} f effort as a share of FTP
 * @returns {string}
 */
export function traceColor(step, f) {
  const [lo, hi] = targetOf(step, 'power');
  if (step.kind === 'rest' && f > hi * 1.15) return '#ff4d6d';
  if (step.kind === 'work' && f < lo * 0.9) return '#ffb020';
  return '#ffffff';
}

export class PlanStrip {
  /** @param {HTMLCanvasElement} canvas */
  constructor(canvas) {
    this.canvas = canvas;
  }

  /**
   * @param {import('./plan.js').Plan} plan
   * @param {{t: number, f: number, step: number}[]} trace effort by plan time
   */
  draw(plan, trace) {
    const c = this.canvas;
    const dpr = globalThis.devicePixelRatio || 1;
    const w = c.clientWidth;
    const h = c.clientHeight;
    if (!w || !h || !plan) return;
    if (c.width !== w * dpr) {
      c.width = w * dpr;
      c.height = h * dpr;
    }
    const g = c.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    const total = plan.total() || 1;
    const x = (t) => (t / total) * w;
    const y = (f) => h - (Math.min(f, TOP) / TOP) * (h - 4);

    let t0 = 0;
    plan.steps.forEach((step, i) => {
      const x0 = x(t0);
      const x1 = x(t0 + step.ms);
      const [lo, hi] = targetOf(step, 'power');
      const col = stepColor(step);
      const past = i < plan.idx;
      g.globalAlpha = past ? 0.18 : 0.28;
      g.fillStyle = col;
      g.fillRect(x0 + 1, y(lo), x1 - x0 - 2, h - y(lo));
      g.globalAlpha = past ? 0.45 : 0.85;
      g.fillRect(x0 + 1, y(hi), x1 - x0 - 2, y(lo) - y(hi));
      t0 += step.ms;
    });
    g.globalAlpha = 1;

    g.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    g.setLineDash([4, 4]);
    g.beginPath();
    g.moveTo(0, y(1));
    g.lineTo(w, y(1));
    g.stroke();
    g.setLineDash([]);

    g.lineWidth = 2;
    g.lineJoin = 'round';
    for (let i = 1; i < trace.length; i++) {
      const a = trace[i - 1];
      const b = trace[i];
      g.strokeStyle = traceColor(plan.steps[b.step], b.f);
      g.beginPath();
      g.moveTo(x(a.t), y(a.f));
      g.lineTo(x(b.t), y(b.f));
      g.stroke();
    }

    const now = x(plan.elapsed());
    g.strokeStyle = '#ffffff';
    g.shadowColor = 'rgba(255, 255, 255, 0.9)';
    g.shadowBlur = 8;
    g.beginPath();
    g.moveTo(now, 0);
    g.lineTo(now, h);
    g.stroke();
    const last = trace[trace.length - 1];
    if (last) {
      g.fillStyle = traceColor(plan.steps[last.step], last.f);
      g.beginPath();
      g.arc(now, y(last.f), 4, 0, Math.PI * 2);
      g.fill();
    }
    g.shadowBlur = 0;
  }
}
