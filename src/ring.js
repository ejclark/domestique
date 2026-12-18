/**
 * The zone dial drawn around the big number: a 210-degree arc split into
 * zone colors, the live zone lit and glowing, a dot that springs to the
 * live value, and (when the coach is on this metric) the target band as a
 * lime arc just inside the ring. rings.js adds the other two pillars as
 * thinner rings inside it, so one instrument reads all three. A workout adds a time ring outside that
 * runs down with the step, and ghosts the next band before it starts.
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
/** viewBox that just holds the arc, its time ring and the dot; about 3:2. */
export const VIEW = '0 -2 200 134';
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

/**
 * Draw the zone segments, band arc and dot into an empty svg.
 * @param {SVGElement} svg
 * @param {{lo: number, hi: number}[]} zones fractions of the anchor
 * @param {[number, number]} scale fractions at the ring's ends
 * @param {string[]} colors
 */
export function buildRing(svg, zones, scale, colors) {
  svg.setAttribute('viewBox', VIEW);
  el('path', { class: 'zr-track', d: ringArc(-SPAN / 2, SPAN / 2) }, svg);
  const segs = zones.map((z, i) => {
    const a0 = ringAngle(Math.max(z.lo, scale[0]), scale) + (i ? GAP / 2 : 0);
    const a1 = ringAngle(Math.min(z.hi, scale[1]), scale) - (i < zones.length - 1 ? GAP / 2 : 0);
    if (a1 <= a0) return null;
    return el('path', { class: 'zr-seg', d: ringArc(a0, a1), stroke: colors[i], style: `color: ${colors[i]}` }, svg);
  });
  const band = el('path', { class: 'zr-band', d: '' }, svg);
  const next = el('path', { class: 'zr-next', d: '' }, svg);
  const time = el('path', { class: 'zr-time', d: '' }, svg);
  const dot = el('g', { class: 'zr-dot' }, svg);
  el('circle', { cx: C, cy: C - R, r: 9 }, dot);
  dot.style.transformOrigin = `${C}px ${C}px`;
  dot.style.transform = `rotate(${-SPAN / 2}deg)`;
  svg.ring = { segs, band, next, time, dot, scale };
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
  ring.dot.style.opacity = f ? '1' : '0';
  if (f) ring.dot.style.transform = `rotate(${ringAngle(f, ring.scale).toFixed(1)}deg)`;
  ring.band.setAttribute('d', band ? ringArc(ringAngle(band[0], ring.scale), ringAngle(band[1], ring.scale), R - 10) : '');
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
  ring.time.setAttribute('d', frac ? ringArc(-SPAN / 2, -SPAN / 2 + SPAN * frac, R + 12) : '');
  ring.next.setAttribute('d', next ? ringArc(ringAngle(next[0], ring.scale), ringAngle(next[1], ring.scale), R - 10) : '');
}
