/**
 * One instrument for all three pillars. The big dial's zone ring belongs
 * to the lead pillar; rings.js nests the other two inside it as thinner
 * rings on the same 210-degree sweep, cadence always innermost:
 *
 *   lead     zone ring, outer (ring.js)
 *   second   middle ring: heart rate, or power when heart rate leads
 *   cadence  inner ring
 *
 * Each inner ring has a faint track, its target lit in lime (amber when
 * it is the one to act on, cyan when the change is already under way),
 * a dot at the reading, and a short label under one of its open ends. So one glance
 * at one place says how every system is doing: dots on lime are good.
 *
 * innerKeys and ringItem are pure and tested; drawInner fills the svg.
 */

import { ringArc, ringAngle } from './ring.js';
import { meterScale, meterBand, frac } from './meters.js';

const NS = 'http://www.w3.org/2000/svg';
const C = 100;
const SPAN = 210;
/** Radii of the two inner rings, middle then innermost. */
export const INNER_R = [72, 63];
const LABEL = { hr: 'HR', power: 'W', cadence: 'RPM' };
const UNIT = [0, 1];

/**
 * The two pillars that ride inside the lead's ring, in order out to in.
 * @param {'hr'|'power'} lead
 * @returns {['hr'|'power', 'cadence']}
 */
export function innerKeys(lead) {
  return [lead === 'hr' ? 'power' : 'hr', 'cadence'];
}

/**
 * What one inner ring shows.
 * @param {'hr'|'power'|'cadence'} k
 * @param {object} coach mode, low, high, anchors, ceilingOnly
 * @param {number|null} v the live reading
 * @param {[number, number]} sweet the cadence sweet spot
 * @returns {{f: number|null, band: [number, number]|null}} places 0 to 1
 */
export function ringItem(k, coach, v, sweet) {
  const scale = meterScale(k, coach);
  const band = meterBand(k, coach, sweet);
  return { f: frac(v || null, scale), band: band && [frac(band[0], scale), frac(band[1], scale)] };
}

function el(tag, attrs, parent) {
  const n = document.createElementNS(NS, tag);
  for (const [a, v] of Object.entries(attrs)) n.setAttribute(a, v);
  parent.appendChild(n);
  return n;
}

/** Build the two rings once, under the lead ring's dot so it stays on top. */
function build(svg) {
  const g = document.createElementNS(NS, 'g');
  g.setAttribute('class', 'zr-inner');
  if (svg.insertBefore && svg.ring?.dot) svg.insertBefore(g, svg.ring.dot);
  else svg.appendChild(g);
  const rings = INNER_R.map((r, i) => {
    const ring = el('g', { class: 'zi' }, g);
    el('path', { class: 'zi-track', d: ringArc(-SPAN / 2, SPAN / 2, r) }, ring);
    for (let t = 1; t < 10; t++) {
      const a = -SPAN / 2 + (SPAN * t) / 10;
      el('path', { class: 'zi-tick', d: ringArc(a - 0.3, a + 0.3, r) }, ring);
    }
    const band = el('path', { class: 'zi-band', d: '' }, ring);
    const dot = el('circle', { class: 'zi-dot', cx: C, cy: C - r, r: 3.4 }, ring);
    dot.style.transformOrigin = `${C}px ${C}px`;
    // Labels sit under the rings' open ends, the middle ring's on the left and
    // the inner ring's on the right, so the two never touch.
    const side = i ? 1 : -1;
    const a = ((side * SPAN) / 2 * Math.PI) / 180;
    const label = el('text', { class: 'zi-label', x: (C + r * Math.sin(a)).toFixed(1), y: (C - r * Math.cos(a) + 11).toFixed(1), 'text-anchor': 'middle' }, ring);
    return { ring, band, dot, label, r };
  });
  svg.inner = { g, rings };
}

/**
 * Show the two inner rings on the lead dial, or hide them (show false).
 * @param {SVGElement|null} svg the lead's zring svg (after buildRing)
 * @param {boolean} show
 * @param {{k: string, f: number|null, band: [number, number]|null, dir: string, act: boolean, calm: boolean}[]} items
 */
export function drawInner(svg, show, items = []) {
  if (!svg?.ring) return;
  if (!svg.inner) build(svg);
  svg.inner.g.style.display = show ? '' : 'none';
  if (!show) return;
  items.forEach((it, i) => {
    const r = svg.inner.rings[i];
    if (!r) return;
    r.ring.dataset.k = it.k;
    r.ring.dataset.dir = it.dir || '';
    r.ring.dataset.act = String(!!it.act);
    r.ring.dataset.calm = String(!!it.calm);
    if (r.label.textContent !== LABEL[it.k]) r.label.textContent = LABEL[it.k];
    r.band.setAttribute('d', it.band ? ringArc(ringAngle(it.band[0], UNIT), ringAngle(Math.max(it.band[1], it.band[0] + 0.01), UNIT), r.r) : '');
    r.dot.style.opacity = it.f === null ? '0' : '1';
    if (it.f !== null) r.dot.style.transform = `rotate(${ringAngle(it.f, UNIT).toFixed(1)}deg)`;
  });
}
