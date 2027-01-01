/**
 * Effort dial: one control for "a bit harder / a bit easier".
 *
 * A half-circle gauge scaled in percent of the rider's anchor (max heart
 * rate when coaching by heart rate, FTP when coaching by power). The
 * coach's band is the bright arc; the needle is where the rider is right
 * now; the big number in the middle is the effort, the band's center as a
 * percent. Drag sideways anywhere on the dial to move it 1% per notch, or
 * tap its left or right half for one notch. The band keeps its width.
 *
 * The pure helpers at the top are what the tests cover; the Gauge class
 * draws SVG and handles the pointer.
 */

import { buzz } from './haptics.ts';
import { phone } from './saved.ts';
import { K } from './saved-keys.ts';

/** Dial scale, in percent of the anchor. */
export const SCALE = { hr: [50, 100], power: [40, 140] };
const NOTCH_PX = 10; // drag distance per 1% step
const TAP_SLOP_PX = 8;
const GRIP_GAP = 0.15; // radians past the band's round cap
const DRAGGED = K.dragged; // once set, the grips stop teaching
const store = () => phone;

/**
 * Effort percent for a band: its center as a share of the anchor.
 * @param anchor max HR or FTP
 * @returns whole percent
 */
export function effortPct(low: number, high: number, anchor: number): number {
  return Math.round(((low + high) / 2 / anchor) * 100);
}

/**
 * Band of the same width centered on an effort percent.
 * @param width high - low
 * */
export function bandAt(pct: number, width: number, anchor: number): [number, number] {
  const center = (pct / 100) * anchor;
  const low = Math.round(center - width / 2);
  return [low, low + width];
}

/**
 * Angle on the half circle, in radians: PI at the left end, 0 at the right.
 * */
export function angleFor(pct: number, [min, max]: [number, number]): number {
  const f = Math.min(Math.max((pct - min) / (max - min), 0), 1);
  return Math.PI * (1 - f);
}

const NS = 'http://www.w3.org/2000/svg';
const CX = 150;
const CY = 150;
const R = 118;
const ZONES = ['#3b82f6', '#22b8cf', '#3ddc84', '#fde12d', '#ff5a5a'];

const point = (a, r = R) => [CX + r * Math.cos(a), CY - r * Math.sin(a)];

/** SVG path for an arc between two angles (a0 > a1, drawn clockwise). */
function arcPath(a0, a1, r = R) {
  const [x0, y0] = point(a0, r);
  const [x1, y1] = point(a1, r);
  return `M ${x0.toFixed(1)} ${y0.toFixed(1)} A ${r} ${r} 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`;
}

function el(tag, attrs, parent) {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  parent?.appendChild(n);
  return n;
}

export class Gauge {
  declare host: any; declare onStep: any; declare onSettle: any; declare state: any; declare svg: any; declare zones: any;
  declare ticks: any; declare band: any; declare grips: any[]; declare needle: any; declare big: any; declare sub: any;
  declare hint: any; declare drawnScale: string; declare settleTimer: ReturnType<typeof setTimeout>;
  /**
   * @param handlers
   *   onStep on every notch, onSettle once the rider stops adjusting
   */
  constructor(host: HTMLElement, { onStep, onSettle }: {onStep: (pct: number) => void, onSettle: (pct: number) => void}) {
    this.host = host;
    this.onStep = onStep;
    this.onSettle = onSettle;
    this.state = { mode: 'hr', low: 0, high: 0, anchor: 190, value: null };
    this.svg = el('svg', { viewBox: '0 0 300 172', class: 'gauge-svg', role: 'slider', 'aria-label': 'Effort' }, host);
    this.zones = el('g', {}, this.svg);
    this.ticks = el('g', {}, this.svg);
    this.band = el('path', { class: 'gauge-band', fill: 'none' }, this.svg);
    // Grips at the band's ends point the way it slides, so the drag shows.
    this.grips = [-1, 1].map((dir) => {
      const g = el('g', { class: 'gauge-grip', 'data-dir': dir }, this.svg);
      el('path', { d: 'M -3.5 -6 L 4.5 0 L -3.5 6 Z' }, g);
      return g;
    });
    // The needle points right and turns as a whole, so CSS can spring it.
    this.needle = el('g', { class: 'gauge-needle-g' }, this.svg);
    el('line', { class: 'gauge-needle', x1: CX, y1: CY, x2: CX + R - 8, y2: CY }, this.needle);
    this.needle.style.transformOrigin = `${CX}px ${CY}px`;
    this.needle.style.transform = 'rotate(-180deg)';
    el('circle', { class: 'gauge-hub', cx: CX, cy: CY, r: 7 }, this.svg);
    this.big = el('text', { class: 'gauge-pct', x: CX, y: 118, 'text-anchor': 'middle' }, this.svg);
    this.sub = el('text', { class: 'gauge-sub', x: CX, y: 140, 'text-anchor': 'middle' }, this.svg);
    this.hint = el('text', { class: 'gauge-hint', x: CX, y: 168, 'text-anchor': 'middle' }, this.svg);
    this.hint.textContent = '◂ drag ▸';
    this.drawnScale = null;
    this.wirePointer();
  }

  update(s: {mode: 'hr'|'power', low: number, high: number, anchor: number, value: number|null, zone?: string|null}) {
    this.state = { ...this.state, ...s };
    const { mode, low, high, anchor, value } = this.state;
    const scale = SCALE[mode];
    if (this.drawnScale !== `${mode}`) this.drawScale(scale);
    const lowPct = (low / anchor) * 100;
    const highPct = (high / anchor) * 100;
    const [aLow, aHigh] = [angleFor(lowPct, scale), angleFor(highPct, scale)];
    this.band.setAttribute('d', arcPath(aLow, aHigh));
    this.placeGrip(this.grips[0], aLow + GRIP_GAP, true);
    this.placeGrip(this.grips[1], aHigh - GRIP_GAP, false);
    const pct = effortPct(low, high, anchor);
    this.big.textContent = `${pct}%`;
    this.sub.textContent = `${mode === 'hr' ? 'HR' : 'Power'} ${low}–${high}${mode === 'power' ? ' W' : ''}`;
    this.svg.setAttribute('aria-valuenow', pct);
    this.svg.dataset.zone = value === null || value === undefined ? '' : this.state.zone ?? '';
    if (value === null || value === undefined) {
      this.needle.style.opacity = 0;
    } else {
      const deg = (angleFor((value / anchor) * 100, scale) * 180) / Math.PI;
      this.needle.style.transform = `rotate(${(-deg).toFixed(1)}deg)`;
      this.needle.style.opacity = 1;
    }
  }

  /**
   * Put a grip just past one end of the band, pointing along the arc:
   * outward from the low end (easier) or the high end (harder).
   */
  placeGrip(g, a, easier) {
    const [x, y] = point(a);
    const deg = (Math.atan2(Math.cos(a), Math.sin(a)) * 180) / Math.PI + (easier ? 180 : 0);
    g.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${deg.toFixed(1)}deg)`;
  }

  /** Nudge the grips outward a few times, until the rider has dragged once. */
  teach() {
    if (store()?.getItem(DRAGGED)) return;
    this.svg.classList.remove('gauge-teach');
    void this.svg.getBoundingClientRect(); // restart the animation
    this.svg.classList.add('gauge-teach');
  }

  /** Colored zone track and 10% tick labels for a scale. */
  drawScale(scale) {
    this.zones.replaceChildren();
    this.ticks.replaceChildren();
    const n = ZONES.length;
    for (let i = 0; i < n; i++) {
      const a0 = Math.PI * (1 - i / n);
      const a1 = Math.PI * (1 - (i + 1) / n);
      el('path', { d: arcPath(a0, a1), stroke: ZONES[i], class: 'gauge-zone', fill: 'none' }, this.zones);
    }
    for (let p = scale[0]; p <= scale[1]; p += 10) {
      const a = angleFor(p, scale);
      const [x0, y0] = point(a, R + 12);
      const [x1, y1] = point(a, R + 18);
      el('line', { x1: x0, y1: y0, x2: x1, y2: y1, class: 'gauge-tick' }, this.ticks);
      if ((p - scale[0]) % 20 === 0) {
        const [tx, ty] = point(a, R - 26);
        const t = el('text', { x: tx, y: ty + 4, class: 'gauge-label', 'text-anchor': 'middle' }, this.ticks);
        t.textContent = p;
      }
    }
    this.drawnScale = `${this.state.mode}`;
  }

  /** Current effort percent. */
  pct() {
    return effortPct(this.state.low, this.state.high, this.state.anchor);
  }

  /** Move to a percent: buzz, report the step, and settle after a pause. */
  stepTo(pct) {
    if (pct === this.pct()) return;
    buzz('ui');
    this.onStep(pct);
    clearTimeout(this.settleTimer);
    this.settleTimer = setTimeout(() => this.onSettle(this.pct()), 1200);
  }

  /** One notch easier (-1) or harder (+1), for the big tap buttons. */
  nudge(dir) {
    this.stepTo(this.pct() + dir);
  }

  /** Drag sideways for 1% notches; a tap on either half is one notch. */
  wirePointer() {
    let start = null;
    const current = () => this.pct();
    const step = (pct) => this.stepTo(pct);
    this.svg.addEventListener('pointerdown', (e) => {
      this.svg.setPointerCapture?.(e.pointerId);
      start = { x: e.clientX, pct: current(), moved: false };
    });
    this.svg.addEventListener('pointermove', (e) => {
      if (!start) return;
      const dx = e.clientX - start.x;
      if (Math.abs(dx) > TAP_SLOP_PX) start.moved = true;
      if (start.moved) {
        step(start.pct + Math.round(dx / NOTCH_PX));
        this.svg.classList.remove('gauge-teach');
        store()?.setItem(DRAGGED, '1');
      }
    });
    const end = (e) => {
      if (!start) return;
      if (!start.moved && e.type === 'pointerup') {
        const box = this.svg.getBoundingClientRect();
        step(current() + (e.clientX < box.left + box.width / 2 ? -1 : 1));
      }
      start = null;
    };
    this.svg.addEventListener('pointerup', end);
    this.svg.addEventListener('pointercancel', end);
  }
}
