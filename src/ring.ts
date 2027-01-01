/**
 * The zone dial drawn around the big number, built like a tachometer:
 *
 *   bezel    a thin strip of zone colors just outside the band, live zone lit,
 *            with fine ticks every 2.5% of the sweep, longer every quarter
 *   numbers  the scale in watts or bpm around the outside, like the
 *            figures on a speedometer, so the ring reads without a legend
 *   sweep    the band fills from the start to the live value in the live
 *            zone's color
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
export const VIEW = '-16 -20 232 154';
const GAP = 1.6; // degrees between zone segments

/** Zone colors, low to high. Heart rate uses the first four plus red. */
// zone 4 is yellow, not the amber that means 'act now' (round 11: one colour carried both)
export const ZONE_COLORS = ['#7c8db5', '#3b82f6', '#3ddc84', '#fde12d', '#ff6a3d', '#ff4d6d', '#c084fc'];
export const HR_COLORS = ['#7c8db5', '#3b82f6', '#3ddc84', '#fde12d', '#ff4d6d'];

/**
 * Ring angle for a value on a scale, clamped to the ring.
 * @param f value as a fraction of the anchor
 * @param scale fractions at the ring's two ends
 */
export function ringAngle(f: number, [min, max]: [number, number]) {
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


/** A short radial line at a ring angle, from r0 out to r1. */
function spoke(deg, r0, r1) {
  const [x0, y0] = pt(deg, r0);
  const [x1, y1] = pt(deg, r1);
  return `M${x0.toFixed(2)} ${y0.toFixed(2)}L${x1.toFixed(2)} ${y1.toFixed(2)}`;
}

/** A dial's drawing, and the parts of it that move. */
export type Dial = SVGElement & {ring?: {segs: SVGElement[], band: SVGElement, sweep: SVGElement, caps: SVGElement, next: SVGElement, dot: SVGElement, scale: [number, number], colors: string[], nums: SVGElement, numSig: string}};

/**
 * Draw the bezel, sweep, target window and needle into an empty svg.
 * @param zones fractions of the anchor
 * @param scale fractions at the ring's ends
 * */
export function buildRing(svg: Dial, zones: {lo: number, hi: number}[], scale: [number, number], colors: string[]) {
  svg.setAttribute('viewBox', VIEW);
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
  const nums = el('g', { class: 'zr-nums' }, svg);
  const band = el('path', { class: 'zr-band', d: '' }, svg);
  const sweep = el('path', { class: 'zr-sweep', d: '' }, svg);
  const caps = el('path', { class: 'zr-caps', d: '' }, svg);
  const next = el('path', { class: 'zr-next', d: '' }, svg);
  const dot = el('g', { class: 'zr-dot' }, svg);
  el('path', { class: 'zr-needle', d: `M${C} ${C - R + 12}L${C} ${C - R - 12}` }, dot);
  el('circle', { cx: C, cy: C - R - 12, r: 2.6 }, dot);
  dot.style.transformOrigin = `${C}px ${C}px`;
  dot.style.transform = `rotate(${-SPAN / 2}deg)`;
  svg.ring = { segs, band, sweep, caps, next, dot, scale, colors, nums, numSig: '' };
}

/**
 * Round figures for the scale: a step of 10, 20, 25, 50 or 100 that puts
 * four to six figures on the ring, skipping the two ends, where the
 * figures would crowd the labels under the ring.
 * @param anchor max heart rate or FTP
 * @param scale fractions of the anchor at the ring's ends
 * @returns value and its fraction of the anchor
 */
export function scaleTicks(anchor: number, scale: [number, number]): {v: number, f: number}[] {
  if (!(anchor > 0)) return [];
  const lo = scale[0] * anchor;
  const hi = scale[1] * anchor;
  const step = [10, 20, 25, 50, 100, 200].find((s) => (hi - lo) / s <= 6) ?? 500;
  const pad = (hi - lo) * 0.04;
  const out = [];
  for (let v = Math.ceil((lo + pad) / step) * step; v <= hi - pad; v += step) out.push({ v, f: v / anchor });
  return out;
}

/**
 * Write the scale figures around the ring for this anchor (once per change).
 * */
export function setRingScale(svg: Dial, anchor: number) {
  const ring = svg?.ring;
  if (!ring?.nums || ring.numSig === String(anchor)) return;
  ring.numSig = String(anchor);
  ring.nums.textContent = '';
  for (const t of scaleTicks(anchor, ring.scale)) {
    const [x, y] = pt(ringAngle(t.f, ring.scale), R + 24);
    el('text', { class: 'zr-num', x: x.toFixed(1), y: y.toFixed(1), 'text-anchor': 'middle', 'dominant-baseline': 'middle' }, ring.nums).textContent = String(t.v);
  }
}

/**
 * Move the ring to a live value.
 * @param f value as a fraction of the anchor, null when none
 * @param zone live zone index, -1 for none
 * @param band target band as fractions, or null
 */
export function updateRing(svg: Dial, f: number|null, zone: number, band: [number, number]|null) {
  const ring = svg?.ring;
  if (!ring) return;
  ring.segs.forEach((s, i) => s?.setAttribute('data-on', i === zone ? 'true' : 'false'));
  if (ring.colors[zone]) svg.style.setProperty('--zc', ring.colors[zone]);
  ring.dot.style.opacity = f ? '1' : '0';
  const a = f ? ringAngle(f, ring.scale) : -SPAN / 2;
  if (f) ring.dot.style.transform = `rotate(${a.toFixed(1)}deg)`;
  const fill = f && a > -SPAN / 2 + 0.5 ? ringArc(-SPAN / 2, a) : '';
  ring.sweep.setAttribute('d', fill);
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
 * The next step's band, ghosted inside the ring in the seconds before it
 * starts. (The countdown itself is spoken, and written under the number and
 * on the workout strip, so the ring keeps to zones.)
 * @param _frac unused; kept so callers need not change
 * @param next next band as fractions, or null
 */
export function updateRingTime(svg: Dial, _frac: number|null, next: [number, number]|null) {
  const ring = svg?.ring;
  if (!ring) return;
  ring.next.setAttribute('d', next ? ringArc(ringAngle(next[0], ring.scale), ringAngle(next[1], ring.scale), R - 10) : '');
}
