/**
 * The zone dial drawn around the big number, built like a tachometer:
 *
 *   bezel    a thin strip of zone colors just outside the band, live zone lit,
 *            with fine ticks every 2.5% of the sweep, longer every quarter
 *   sweep    the band fills from the start to the live value in the live
 *            zone's color, glowing, with angled stripes running through it
 *            (the Echelon slant), drifting like air past the bars
 *   window   the target as a lime arc on the band with bracket caps
 *   pointer  a slim needle that springs to the live value
 *
 * rings.js nests the other two pillars inside it as thinner rings, so one
 * instrument reads all three. A workout adds a time ring outside the bezel
 * that runs down with the step, and ghosts the next band before it starts.
 *
 * Built once into an empty <svg> with buildRing, then moved each second
 * with updateRing. Angles run clockwise from the top; the ring spans
 * -105 to +105 degrees, open at the bottom. The arc is wider than it is
 * tall (VIEW is about 3:2), so it fills a short, wide panel instead of
 * sitting small in the middle of it.
 */

const NS = 'http://www.w3.org/2000/svg';
const C = 100;
const R = 86;
const SPAN = 210;
/** viewBox that just holds the arc, bezel, time ring and needle; about 3:2. */
export const VIEW = '-8 -12 216 146';
const GAP = 1.6; // degrees between zone segments

/** Zone colors, low to high. Heart rate uses the first four plus red. */
export const ZONE_COLORS = ['#7c8db5', '#3b82f6', '#3ddc84', '#ffb020', '#ff6a3d', '#ff4d6d', '#c084fc'];
export const HR_COLORS = ['#7c8db5', '#3b82f6', '#3ddc84', '#ffb020', '#ff4d6d'];

/**
 * Ring angle for a value on a scale, clamped to the ring.
 * @param {number} f value as a fraction of the anchor
 * @param {[number, number]} scale fractions at the ring's two ends
 */
export function ringAngle(f, [min, max]) {
  const t = Math.min(1, Math.max(0, (f - min) / (max - min)));
  return -SPAN / 2 + SPAN * t;
}

const pt = (deg, r) => {
  const a = (deg * Math.PI) / 180;
  return [C + r * Math.sin(a), C - r * Math.cos(a)];
};

/** SVG arc from one ring angle to a later one. */
export function ringArc(a0, a1, r = R) {
  const [x0, y0] = pt(a0, r);
  const [x1, y1] = pt(a1, r);
  return `M${x0.toFixed(2)} ${y0.toFixed(2)} A${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
}

function el(tag, attrs, parent) {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  parent.appendChild(n);
  return n;
}

let uid = 0;

/** A short radial line at a ring angle, from r0 out to r1. */
function spoke(deg, r0, r1) {
  const [x0, y0] = pt(deg, r0);
  const [x1, y1] = pt(deg, r1);
  return `M${x0.toFixed(2)} ${y0.toFixed(2)}L${x1.toFixed(2)} ${y1.toFixed(2)}`;
}

/**
 * Draw the bezel, sweep, target window and needle into an empty svg.
 * @param {SVGElement} svg
 * @param {{lo: number, hi: number}[]} zones fractions of the anchor
 * @param {[number, number]} scale fractions at the ring's ends
 * @param {string[]} colors
 */
export function buildRing(svg, zones, scale, colors) {
  svg.setAttribute('viewBox', VIEW);
  const id = `zh${++uid}`;
  const defs = el('defs', {}, svg);
  const pat = el('pattern', { id, width: 9, height: 9, patternUnits: 'userSpaceOnUse', patternTransform: 'skewX(-14)' }, defs);
  el('rect', { class: 'zr-hatch', x: 0, y: 0, width: 4, height: 9 }, pat);
  // The stripes move one stripe per pedal stroke, so the sweep turns with
  // your legs and stands still when you stop (setRingCadence). Still too
  // when the rider asks for less motion.
  const stride = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? null
    : el('animateTransform', { attributeName: 'patternTransform', type: 'translate', from: '0 0', to: '0 0', dur: '1s', repeatCount: 'indefinite', additive: 'sum' }, pat);
  el('path', { class: 'zr-track', d: ringArc(-SPAN / 2, SPAN / 2) }, svg);
  const segs = zones.map((z, i) => {
    const a0 = ringAngle(Math.max(z.lo, scale[0]), scale) + (i ? GAP / 2 : 0);
    const a1 = ringAngle(Math.min(z.hi, scale[1]), scale) - (i < zones.length - 1 ? GAP / 2 : 0);
    if (a1 <= a0) return null;
    return el('path', { class: 'zr-seg', d: ringArc(a0, a1, R + 10), stroke: colors[i], style: `color: ${colors[i]}` }, svg);
  });
  let ticks = '';
  for (let t = 0; t <= 40; t++) ticks += spoke(-SPAN / 2 + (SPAN * t) / 40, R + 13, R + (t % 10 ? 15 : 17.5));
  el('path', { class: 'zr-ticks', d: ticks }, svg);
  const band = el('path', { class: 'zr-band', d: '' }, svg);
  const sweep = el('path', { class: 'zr-sweep', d: '' }, svg);
  const flow = el('path', { class: 'zr-flow', d: '', stroke: `url(#${id})` }, svg);
  const caps = el('path', { class: 'zr-caps', d: '' }, svg);
  const next = el('path', { class: 'zr-next', d: '' }, svg);
  const time = el('path', { class: 'zr-time', d: '' }, svg);
  const dot = el('g', { class: 'zr-dot' }, svg);
  el('path', { class: 'zr-needle', d: `M${C} ${C - R + 12}L${C} ${C - R - 12}` }, dot);
  el('circle', { cx: C, cy: C - R - 12, r: 2.6 }, dot);
  dot.style.transformOrigin = `${C}px ${C}px`;
  dot.style.transform = `rotate(${-SPAN / 2}deg)`;
  svg.ring = { segs, band, sweep, flow, caps, next, time, dot, scale, colors, stride, strideDur: null };
}

/**
 * Seconds for one stripe of the sweep to pass: one pedal stroke, with the
 * cadence rounded to 5 rpm so small wobbles don't restart the motion.
 * @param {number|null} rpm
 * @returns {number|null} null below 20 rpm: the stripes stand still
 */
export function strideSec(rpm) {
  if (!rpm || rpm < 20) return null;
  return Math.round((60 / (Math.round(rpm / 5) * 5)) * 1000) / 1000;
}

/**
 * Turn the sweep's stripes at the rider's cadence.
 * @param {SVGElement} svg
 * @param {number|null} rpm
 */
export function setRingCadence(svg, rpm) {
  const ring = svg?.ring;
  if (!ring?.stride) return;
  const sec = strideSec(rpm);
  if (sec === ring.strideDur) return;
  ring.strideDur = sec;
  ring.stride.setAttribute('to', sec ? '9 0' : '0 0');
  if (sec) ring.stride.setAttribute('dur', `${sec}s`);
}

/**
 * Move the ring to a live value.
 * @param {SVGElement} svg
 * @param {number|null} f value as a fraction of the anchor, null when none
 * @param {number} zone live zone index, -1 for none
 * @param {[number, number]|null} band target band as fractions, or null
 */
export function updateRing(svg, f, zone, band) {
  const ring = svg?.ring;
  if (!ring) return;
  ring.segs.forEach((s, i) => s?.setAttribute('data-on', i === zone ? 'true' : 'false'));
  if (ring.colors[zone]) svg.style.setProperty('--zc', ring.colors[zone]);
  ring.dot.style.opacity = f ? '1' : '0';
  const a = f ? ringAngle(f, ring.scale) : -SPAN / 2;
  if (f) ring.dot.style.transform = `rotate(${a.toFixed(1)}deg)`;
  const fill = f && a > -SPAN / 2 + 0.5 ? ringArc(-SPAN / 2, a) : '';
  ring.sweep.setAttribute('d', fill);
  ring.flow.setAttribute('d', fill);
  if (band) {
    const b0 = ringAngle(band[0], ring.scale);
    const b1 = ringAngle(band[1], ring.scale);
    ring.band.setAttribute('d', ringArc(b0, b1));
    ring.caps.setAttribute('d', spoke(b0, R - 10, R + 8) + spoke(b1, R - 10, R + 8));
  } else {
    ring.band.setAttribute('d', '');
    ring.caps.setAttribute('d', '');
  }
}

/**
 * The workout on the ring: a thin outer arc that runs down with the step,
 * and the next step's band ghosted inside the ring before it starts.
 * @param {SVGElement} svg
 * @param {number|null} frac share of the step left, 0 to 1, or null for none
 * @param {[number, number]|null} next next band as fractions, or null
 */
export function updateRingTime(svg, frac, next) {
  const ring = svg?.ring;
  if (!ring) return;
  ring.time.setAttribute('d', frac ? ringArc(-SPAN / 2, -SPAN / 2 + SPAN * frac, R + 23) : '');
  ring.next.setAttribute('d', next ? ringArc(ringAngle(next[0], ring.scale), ringAngle(next[1], ring.scale), R - 10) : '');
}
