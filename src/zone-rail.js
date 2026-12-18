/**
 * The zone rail: heart rate and power share one shape everywhere, a reading
 * against its zones. On the dial that's a zone bezel (ring.js, rings.js); on
 * a pillar card it's this rail, a thin column of the same zone colors up the
 * left edge of the trace, on the trace's own scale, with the zone you're in
 * lit. Cadence has no zones, so its rail is its sweet spot, lit while you're
 * in it. So a glance at either pillar reads the same way as the dial.
 *
 * railBands is pure and tested; drawRail fills the svg.
 */

import { zoneArcs } from './rings.js';
import { HR_ZONES, POWER_ZONES, zoneIndex } from './zones.js';
import { meterScale, frac } from './meters.js';

const NS = 'http://www.w3.org/2000/svg';
const H = 28; // the trace's height (spark.js)
const y = (f) => H - 2 - f * (H - 4);

/**
 * The rail's bands, bottom to top, on the trace's scale.
 * @param {'hr'|'power'|'cadence'} k
 * @param {object} coach anchors
 * @param {[number, number]} sweet the cadence sweet spot
 * @returns {{y0: number, y1: number, color: string|null, i: number}[]} y1 above y0; color null means the lime target
 */
export function railBands(k, coach, sweet) {
  if (k === 'cadence') {
    const s = meterScale('cadence', coach);
    return [{ y0: y(frac(sweet[0], s)), y1: y(frac(sweet[1], s)), color: null, i: 0 }];
  }
  return zoneArcs(k, coach).map((a) => ({ y0: y(a.lo), y1: y(a.hi), color: a.color, i: a.i }));
}

/**
 * Draw or refresh the rail on a pillar's trace svg.
 * @param {SVGElement|null} svg the trace (after drawSpark built it)
 * @param {'hr'|'power'|'cadence'} k
 * @param {object} coach
 * @param {number|null} v the live reading
 * @param {[number, number]} sweet
 */
export function drawRail(svg, k, coach, v, sweet) {
  if (!svg) return;
  const sig = `${k}:${coach.anchors.hr}:${coach.anchors.power}`;
  if (!svg.rail || svg.rail.sig !== sig) {
    svg.rail?.g.remove?.();
    const g = document.createElementNS(NS, 'g');
    g.setAttribute('class', 'pz');
    const bars = railBands(k, coach, sweet).map((b) => {
      const r = document.createElementNS(NS, 'rect');
      r.setAttribute('x', '-5');
      r.setAttribute('width', '2.4');
      r.setAttribute('y', (b.y1 + 0.4).toFixed(2));
      r.setAttribute('height', Math.max(0.4, b.y0 - b.y1 - 0.8).toFixed(2));
      r.setAttribute('class', b.color ? 'pz-zone' : 'pz-sweet');
      if (b.color) r.setAttribute('fill', b.color);
      g.appendChild(r);
      return { r, i: b.i };
    });
    svg.appendChild(g);
    svg.rail = { g, bars, sig };
  }
  const on = k === 'cadence'
    ? (v && v >= sweet[0] && v <= sweet[1] ? 0 : -1)
    : zoneIndex(v, coach.anchors[k], k === 'hr' ? HR_ZONES : POWER_ZONES);
  svg.rail.bars.forEach((b) => b.r.setAttribute('data-on', String(b.i === on)));
}
