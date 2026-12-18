/**
 * The output map: power is cadence times resistance, drawn as a picture.
 *
 * Across: cadence (how fast your legs turn). Up: resistance, measured as
 * torque at the crank in newton-metres (how hard each turn pushes, which
 * the Peloton knob sets). Every point on the map is a power; points of
 * equal power make a curve, so the watts target is a curved stripe:
 *
 *   watts = torque x 2 pi x rpm / 60
 *
 * Your dot sits where your legs are now, with a short trail behind it, so
 * you can see that 230 W at 97 rpm and 230 W at 75 rpm are the same work
 * done two ways. Under it, one line says which control closes the gap:
 * spin faster or slower, or turn the resistance up or down.
 *
 * Pure helpers at the top are tested in node; renderOutputMap draws.
 */

import { torqueNm } from './hero.js';

const NS = 'http://www.w3.org/2000/svg';
const $ = (id) => document.getElementById(id);
const K = 60 / (2 * Math.PI); // torque = K * watts / rpm

/** Cadence range across the map, and the comfortable spin range shaded on it. */
export const CAD = [50, 120];
export const SWEET = [80, 95];
const W = 300;
const H = 140;
const TRAIL = 20; // seconds of trail

/**
 * Torque that makes a power at a cadence: one point on an equal-power curve.
 * @param {number} watts
 * @param {number} rpm
 */
export const isoTorque = (watts, rpm) => (K * watts) / rpm;

/**
 * Resistance scale for a rider: room for 150% of FTP at 60 rpm, in steps of 10.
 * @param {number} ftp watts
 * @returns {[number, number]} torque at the bottom and top of the map
 */
export function torqueScale(ftp) {
  return [0, Math.max(30, Math.ceil(isoTorque(ftp * 1.5, 60) / 10) * 10)];
}

/** Map coordinates for a cadence and torque, clamped to the plot. */
export function xy(rpm, nm, tq) {
  const x = ((Math.min(CAD[1], Math.max(CAD[0], rpm)) - CAD[0]) / (CAD[1] - CAD[0])) * W;
  const y = H - (Math.min(tq[1], Math.max(tq[0], nm)) / tq[1]) * H;
  return [x, y];
}

/**
 * SVG path of an equal-power curve across the map.
 * @param {number} watts
 * @param {[number, number]} tq torque scale
 * @param {boolean} [reverse] right to left, to close a stripe
 */
function curve(watts, tq, reverse = false) {
  const pts = [];
  for (let rpm = CAD[0]; rpm <= CAD[1]; rpm += 5) pts.push(xy(rpm, isoTorque(watts, rpm), tq));
  if (reverse) pts.reverse();
  return pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(' L');
}

/**
 * The target stripe between two equal-power curves.
 * @param {number} low watts
 * @param {number} high watts
 * @param {[number, number]} tq torque scale
 * @returns {string} SVG path
 */
export function bandPath(low, high, tq) {
  return `M${curve(high, tq)} L${curve(low, tq, true)} Z`;
}

/**
 * Which control closes the gap to a watts band, in plain words.
 * Spinning stays inside a sensible 70 to 105 rpm; past that, only the
 * resistance is suggested.
 * @param {number|null} watts
 * @param {number|null} rpm
 * @param {number} low
 * @param {number} high
 * @returns {string} '' when on target or unknown
 */
export function fixHint(watts, rpm, low, high) {
  if (!watts || !rpm || rpm < 30) return '';
  if (watts >= low && watts <= high) return '';
  const target = watts < low ? low : high;
  const need = Math.round((rpm * target) / watts); // same resistance, new cadence
  const d = need - rpm;
  if (watts < low) return need <= 105 && d >= 1 ? `${d} rpm faster, or add resistance` : 'Add resistance';
  return need >= 70 && d <= -1 ? `${-d} rpm slower, or ease resistance` : 'Ease the resistance';
}

/** The power band the map draws: the coach's when coaching power, else the workout step's. */
function powerBand(coach, plan, bandOf) {
  if (coach.mode === 'power') return [coach.low, coach.high];
  const step = plan && !plan.done ? plan.current() : null;
  return step ? bandOf(step, 'power', coach.anchors.power) : null;
}

let built = null;
let trail = [];
let ftpAt = null;

function el(tag, attrs, parent) {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  parent.appendChild(n);
  return n;
}

/** Draw the map's fixed parts once (per FTP). */
function build(svg, ftp) {
  svg.textContent = '';
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.setAttribute('preserveAspectRatio', 'none');
  const tq = torqueScale(ftp);
  const [s0] = xy(SWEET[0], 0, tq);
  const [s1] = xy(SWEET[1], 0, tq);
  el('rect', { class: 'om-sweet', x: s0, y: 0, width: s1 - s0, height: H }, svg);
  for (const f of [0.5, 1]) el('path', { class: 'om-iso', d: `M${curve(ftp * f, tq)}` }, svg);
  const band = el('path', { class: 'om-band', d: '' }, svg);
  const line = el('polyline', { class: 'om-trail', points: '' }, svg);
  const dot = el('circle', { class: 'om-dot', r: 5, cx: -20, cy: -20 }, svg);
  return { tq, band, line, dot, bandKey: '' };
}

/**
 * Once a second: move the dot, the trail and the target stripe, and fill
 * the equation and the hint. Does nothing if the page has no map.
 * @param {object} coach
 * @param {object|null} plan
 * @param {{watts: number|null, rpm: number|null}} live
 * @param {(step: object, mode: string, anchor: number) => [number, number]} bandOf
 */
export function renderOutputMap(coach, plan, live, bandOf) {
  const svg = $('om-map');
  if (!svg) return;
  const ftp = coach.anchors.power;
  if (!built || ftpAt !== ftp) {
    built = build(svg, ftp);
    ftpAt = ftp;
  }
  const { tq } = built;
  const nm = torqueNm(live.watts, live.rpm);
  const band = powerBand(coach, plan, bandOf);
  const key = band ? band.join('-') : '';
  if (key !== built.bandKey) {
    built.band.setAttribute('d', band ? bandPath(band[0], band[1], tq) : '');
    built.bandKey = key;
  }
  if (nm !== null) trail.push(xy(live.rpm, nm, tq));
  if (trail.length > TRAIL) trail = trail.slice(-TRAIL);
  built.line.setAttribute('points', trail.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' '));
  const [x, y] = nm === null ? [-20, -20] : trail[trail.length - 1];
  built.dot.setAttribute('cx', x.toFixed(1));
  built.dot.setAttribute('cy', y.toFixed(1));

  const fmt = (v) => (v === null || v === undefined || Number.isNaN(v) ? '--' : String(Math.round(v)));
  const set = (id, text) => {
    const n = $(id);
    if (n && n.textContent !== text) n.textContent = text;
  };
  set('om-rpm', fmt(live.rpm));
  set('om-nm', fmt(nm));
  set('om-w', fmt(live.watts));
  const where = !band || !live.watts ? '' : live.watts < band[0] ? 'below' : live.watts > band[1] ? 'above' : 'in';
  const tile = $('tile-out');
  if (tile) tile.dataset.zone = where;
  set('om-hint', band ? fixHint(live.watts, live.rpm, band[0], band[1]) : '');
}
