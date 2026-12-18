/**
 * The inner gauge: the second pillar's zones, layered inside the lead's.
 *
 *   lead     outer zone bezel, sweep and needle (ring.js)
 *   second   inner zone bezel, sweep and dot: heart rate when power leads,
 *            power when heart rate leads (in rests the dial follows heart rate)
 *   cadence  a readout at the gauge's open right end, with its arrow
 *
 * The inner ring is drawn the way the outer one is: thin zone segments in
 * the zones' own colors (the live zone lit), a sweep in that zone's color up
 * to a dot at the reading, and the target lit in lime when that pillar is
 * the one being coached. So both pillars read against their zones in one
 * place. The second pillar's own number, unit, zone and arrow sit under the
 * ring's open left end, mirroring cadence at the right, so the Focus view
 * shows each reading exactly once.
 *
 * innerKey, zoneArcs and ringItem are pure and tested; drawInner fills the svg.
 */

import { ringArc, ringAngle, scaleTicks, ZONE_COLORS, HR_COLORS } from './ring.js';
import { meterScale, meterBand, frac } from './meters.js';
import { HR_ZONES, POWER_ZONES, zoneIndex } from './zones.js';
import { svgIcon, setIcon, ICON_OF } from './icons.js';

const NS = 'http://www.w3.org/2000/svg';
const C = 100;
const SPAN = 210;
/** Radii of the inner gauge: its zone segments, then its band and dot. */
export const INNER_R = [76, 69];
const UNIT_OF = { hr: 'bpm', power: 'W' };
const UNIT = [0, 1];
const GAP = 0.012; // share of the ring left dark between zone segments
const GLYPH = { up: '▲', down: '▼', hold: '' };

/**
 * The pillar inside the lead's ring.
 * @param {'hr'|'power'} lead
 * @returns {'hr'|'power'}
 */
export function innerKey(lead) {
  return lead === 'hr' ? 'power' : 'hr';
}

/**
 * The pillar's zones as stretches of its ring, 0 to 1 along the sweep.
 * @param {'hr'|'power'} k
 * @param {{anchors: {hr: number, power: number}}} coach
 * @returns {{lo: number, hi: number, color: string, i: number}[]} only zones on the scale
 */
export function zoneArcs(k, coach) {
  const zones = k === 'hr' ? HR_ZONES : POWER_ZONES;
  const colors = k === 'hr' ? HR_COLORS : ZONE_COLORS;
  const scale = meterScale(k, coach);
  const anchor = coach.anchors[k];
  return zones
    .map((z, i) => ({ lo: frac(z.lo * anchor, scale), hi: frac(Math.min(z.hi, 9) * anchor, scale), color: colors[i], i }))
    .filter((a) => a.hi > a.lo);
}

/**
 * What the inner ring shows.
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

/** A point on the ring at a share of the sweep, for labels. */
function at(f, r, dy = 0) {
  const a = (ringAngle(f, UNIT) * Math.PI) / 180;
  return { x: (C + r * Math.sin(a)).toFixed(1), y: (C - r * Math.cos(a) + dy).toFixed(1) };
}

/** Build the gauge once, under the lead ring's needle so it stays on top. */
function build(svg) {
  const g = document.createElementNS(NS, 'g');
  g.setAttribute('class', 'zr-inner');
  if (svg.insertBefore && svg.ring?.dot) svg.insertBefore(g, svg.ring.dot);
  else svg.appendChild(g);
  const [rz, rb] = INNER_R;
  const zones = el('g', { class: 'zi-zones' }, g);
  const nums = el('g', { class: 'zi-nums' }, g);
  el('path', { class: 'zi-track', d: ringArc(-SPAN / 2, SPAN / 2, rb) }, g);
  const sweep = el('path', { class: 'zi-sweep', d: '' }, g);
  const band = el('path', { class: 'zi-band', d: '' }, g);
  const dot = el('circle', { class: 'zi-dot', cx: C, cy: C - rb, r: 3.4 }, g);
  dot.style.transformOrigin = `${C}px ${C}px`;
  // The two side readings stand under the ring's ends, big enough to read
  // from the saddle (persona audit: 32 px at 75 cm), unit and zone below.
  const l = at(0, rb, 26);
  const label = el('text', { class: 'zi-label', x: l.x, y: l.y, 'text-anchor': 'middle' }, g);
  const labelV = el('tspan', { class: 'zi-v' }, label);
  const labelU = el('tspan', { class: 'zi-u', x: l.x, dy: '11' }, label);
  const labelZ = el('tspan', { class: 'zi-z', dx: '2' }, label);
  const c = at(1, rb, 26);
  const cad = el('text', { class: 'zi-cad', x: c.x, y: c.y, 'text-anchor': 'middle' }, g);
  const cadV = el('tspan', { class: 'zi-cad-v' }, cad);
  const cadU = el('tspan', { class: 'zi-cad-u', x: c.x, dy: '11' }, cad);
  // An icon on the outer side of each reading names it at a glance: the
  // heart beats and the crank turns at the reading itself (icons.js).
  const icon = svgIcon(g, 'heart', Number(l.x) - 27, Number(l.y) - 7.5, 13, 'zi-icon');
  svgIcon(g, 'crank', Number(c.x) + 27, Number(c.y) - 7.5, 13, 'zi-icon');
  svg.inner = { g, zones, nums, sweep, band, dot, label, labelV, labelU, labelZ, cad, cadV, cadU, icon, rz, rb, sig: '', segs: [] };
}

/** Draw the zone segments again when the pillar or its anchor changes. */
function paintZones(inner, k, coach) {
  const sig = `${k}:${coach.anchors[k]}`;
  if (inner.sig === sig) return;
  inner.sig = sig;
  inner.zones.textContent = '';
  inner.segs = zoneArcs(k, coach).map((a) => {
    const lo = a.lo + (a.lo > 0 ? GAP / 2 : 0);
    const hi = a.hi - (a.hi < 1 ? GAP / 2 : 0);
    const seg = el('path', { class: 'zi-seg', d: ringArc(ringAngle(lo, UNIT), ringAngle(hi, UNIT), inner.rz), stroke: a.color }, inner.zones);
    return { seg, ...a };
  });
  paintScale(inner, k, coach);
}

/** How far either side of the top the inner figures go, in degrees. */
const SCALE_REACH = 65;
/** Radius of the inner figures, and of their unit under the top one. */
const SCALE_R = [57, 43];

/**
 * The inner ring's own scale, like km/h inside mph on a speedometer: round
 * figures in the inner pillar's unit just inside its ring, with the unit
 * under them. Kept to the ring's upper part, clear of the big number and
 * the readings under the ring's ends.
 * @returns {{v: number, a: number}[]} figure and its angle in degrees
 */
export function innerTicks(k, coach) {
  const [lo, hi] = meterScale(k, coach);
  const anchor = coach.anchors[k];
  return scaleTicks(anchor, [lo / anchor, hi / anchor])
    .map((t) => ({ v: t.v, a: ringAngle(frac(t.v, [lo, hi]), UNIT) }))
    .filter((t) => Math.abs(t.a) <= SCALE_REACH);
}

function paintScale(inner, k, coach) {
  inner.nums.textContent = '';
  const ticks = innerTicks(k, coach);
  const xy = (a, r) => [(C + r * Math.sin((a * Math.PI) / 180)).toFixed(1), (C - r * Math.cos((a * Math.PI) / 180)).toFixed(1)];
  for (const t of ticks) {
    const [x, y] = xy(t.a, SCALE_R[0]);
    el('text', { class: 'zi-num', x, y, 'text-anchor': 'middle', 'dominant-baseline': 'middle' }, inner.nums).textContent = String(t.v);
  }
  if (!ticks.length) return;
  const mid = ticks.reduce((m, t) => (Math.abs(t.a) < Math.abs(m.a) ? t : m));
  const [x, y] = xy(mid.a, SCALE_R[1]);
  el('text', { class: 'zi-num-u', x, y, 'text-anchor': 'middle', 'dominant-baseline': 'middle' }, inner.nums).textContent = UNIT_OF[k];
}

/**
 * Show the inner gauge on the lead dial, or hide it (show false).
 * @param {SVGElement|null} svg the lead's zring svg (after buildRing)
 * @param {boolean} show
 * @param {{k: 'hr'|'power', v: number|null, f: number|null, band: [number, number]|null, dir?: string, act?: boolean, calm?: boolean}} [item]
 * @param {{v: number|null, dir?: string, act?: boolean, inBand?: boolean}} [cad]
 * @param {object} [coach]
 */
export function drawInner(svg, show, item, cad, coach) {
  if (!svg?.ring) return;
  if (!svg.inner) build(svg);
  const inner = svg.inner;
  inner.g.style.display = show ? '' : 'none';
  if (!show || !item || !coach) return;
  paintZones(inner, item.k, coach);
  setIcon(inner.icon, ICON_OF[item.k]);
  const z = zoneIndex(item.v, coach.anchors[item.k], item.k === 'hr' ? HR_ZONES : POWER_ZONES);
  const lit = inner.segs.find((s) => s.i === z);
  inner.segs.forEach((s) => s.seg.setAttribute('data-on', String(s === lit)));
  inner.g.dataset.k = item.k;
  inner.g.dataset.act = String(!!item.act);
  inner.g.dataset.calm = String(!!item.calm);
  inner.g.style.setProperty('--zi', lit ? lit.color : 'var(--muted)');

  const a0 = -SPAN / 2;
  inner.sweep.setAttribute('d', item.f ? ringArc(a0, ringAngle(item.f, UNIT), inner.rb) : '');
  inner.band.setAttribute('d', item.band ? ringArc(ringAngle(item.band[0], UNIT), ringAngle(Math.max(item.band[1], item.band[0] + 0.01), UNIT), inner.rb) : '');
  inner.dot.style.opacity = item.f === null ? '0' : '1';
  if (item.f !== null) inner.dot.style.transform = `rotate(${ringAngle(item.f, UNIT).toFixed(1)}deg)`;
  // Its own number at the ring's start, mirroring cadence at the end:
  // "151 bpm Z3 ▲" names the ring by its unit, so it needs no legend.
  const iv = item.v ? String(Math.round(item.v)) : '--';
  if (inner.labelV.textContent !== iv) inner.labelV.textContent = iv;
  const iu = `${UNIT_OF[item.k]}${item.dir && GLYPH[item.dir] ? ` ${GLYPH[item.dir]}` : ''}`;
  if (inner.labelU.textContent !== iu) inner.labelU.textContent = iu;
  // The zone in its own color beside the unit; the number stays in plain
  // text so it keeps its contrast in day mode (yellow on white reads 1.8:1).
  const iz = lit ? `Z${lit.i + 1}` : '';
  if (inner.labelZ.textContent !== iz) inner.labelZ.textContent = iz;

  const v = cad?.v ? String(Math.round(cad.v)) : '--';
  if (inner.cadV.textContent !== v) inner.cadV.textContent = v;
  const u = `rpm${cad?.dir && GLYPH[cad.dir] ? ` ${GLYPH[cad.dir]}` : ''}`;
  if (inner.cadU.textContent !== u) inner.cadU.textContent = u;
  inner.cad.dataset.state = !cad?.v ? '' : cad.act ? 'act' : cad.inBand ? 'in' : 'out';
}
