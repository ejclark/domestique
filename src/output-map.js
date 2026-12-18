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
/** Default plot box: what tests and an unmeasured map use. */
const BOX = { x: 0, y: 0, w: 300, h: 140 };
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

/** Map coordinates for a cadence and torque inside a plot box, clamped to it. */
export function xy(rpm, nm, tq, box = BOX) {
  const fx = (Math.min(CAD[1], Math.max(CAD[0], rpm)) - CAD[0]) / (CAD[1] - CAD[0]);
  const fy = Math.min(tq[1], Math.max(tq[0], nm)) / tq[1];
  return [box.x + fx * box.w, box.y + box.h - fy * box.h];
}

/**
 * The plot box inside an SVG of a given pixel size, leaving a strip on the
 * left for resistance numbers and one at the bottom for cadence numbers.
 * @param {number} w svg width in CSS px
 * @param {number} h svg height in CSS px
 */
export const frame = (w, h) => ({ x: 22, y: 4, w: Math.max(10, w - 28), h: Math.max(10, h - 18) });

/** Resistance tick values: at most four, in steps of 10 or 20, above zero. */
export function torqueTicks(top) {
  const step = top / 10 <= 4 ? 10 : 20;
  const out = [];
  for (let v = step; v < top; v += step) out.push(v);
  return out;
}

/** Cadence tick values across the map. */
export const CAD_TICKS = [60, 80, 100];

/**
 * Round-watt guide curves to draw and label (100, 200, 300 W...), leaving
 * out any so close to the target stripe that its label would crowd it.
 * @param {number} ftp
 * @param {[number, number]|null} band
 */
export function guideWatts(ftp, band) {
  const mid = band ? (band[0] + band[1]) / 2 : null;
  const out = [];
  for (let w = 100; w <= ftp * 1.6; w += 100) {
    if (mid !== null && Math.abs(w - mid) < Math.max(35, mid * 0.18)) continue;
    out.push(w);
  }
  return out;
}

/**
 * SVG path of an equal-power curve across the map.
 * @param {number} watts
 * @param {[number, number]} tq torque scale
 * @param {boolean} [reverse] right to left, to close a stripe
 * @param {object} [box] plot box
 */
function curve(watts, tq, reverse = false, box = BOX) {
  const pts = [];
  for (let rpm = CAD[0]; rpm <= CAD[1]; rpm += 2.5) pts.push(xy(rpm, isoTorque(watts, rpm), tq, box));
  if (reverse) pts.reverse();
  return pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(' L');
}

/**
 * The target stripe between two equal-power curves.
 * @param {number} low watts
 * @param {number} high watts
 * @param {[number, number]} tq torque scale
 * @param {object} [box] plot box
 * @returns {string} SVG path
 */
export function bandPath(low, high, tq, box = BOX) {
  return `M${curve(high, tq, false, box)} L${curve(low, tq, true, box)} Z`;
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

/**
 * The same fix as fixHint, as arrows for the map's two pills: cadence when
 * a spin between 70 and 105 rpm does it, otherwise resistance. Empty when
 * on target or with no reading.
 * @param {number|null} watts
 * @param {number|null} rpm
 * @param {number} low
 * @param {number} high
 * @returns {{rpm: ''|'up'|'down', nm: ''|'up'|'down'}}
 */
export function fixArrows(watts, rpm, low, high) {
  if (!watts || !rpm || rpm < 30 || (watts >= low && watts <= high)) return { rpm: '', nm: '' };
  const need = Math.round((rpm * (watts < low ? low : high)) / watts);
  if (watts < low) return need <= 105 && need > rpm ? { rpm: 'up', nm: '' } : { rpm: '', nm: 'up' };
  return need >= 70 && need < rpm ? { rpm: 'down', nm: '' } : { rpm: '', nm: 'down' };
}

const ARROW = { up: '▲', down: '▼', '': '' };

/** The power band the map draws: the coach's when coaching power, else the workout step's. */
function powerBand(coach, plan, bandOf) {
  if (coach.mode === 'power') return [coach.low, coach.high];
  const step = plan && !plan.done ? plan.current() : null;
  return step ? bandOf(step, 'power', coach.anchors.power) : null;
}

let built = null;
let trail = []; // [rpm, nm] for the last TRAIL seconds

function el(tag, attrs, parent, text) {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  if (text !== undefined) n.textContent = text;
  parent.appendChild(n);
  return n;
}

const f1 = (v) => v.toFixed(1);

/**
 * Draw the map's fixed parts at the SVG's real pixel size, so text and
 * curves are never stretched: grid, axis numbers and titles, the sweet
 * spot column and labelled round-watt curves. Redrawn when the size, the
 * FTP or the target band changes.
 */
function build(svg, ftp, w, h, band) {
  svg.textContent = '';
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  const tq = torqueScale(ftp);
  const box = frame(w, h);
  const g = el('g', { class: 'om-axes' }, svg);
  const ticks = { x: [], y: [] }; // hidden where a live-value pill sits on them
  const [s0] = xy(SWEET[0], 0, tq, box);
  const [s1] = xy(SWEET[1], 0, tq, box);
  el('rect', { class: 'om-sweet', x: f1(s0), y: box.y, width: f1(s1 - s0), height: box.h }, g);
  el('text', { class: 'om-tag', x: f1((s0 + s1) / 2), y: box.y + 9, 'text-anchor': 'middle' }, g, 'sweet spot');
  for (const r of CAD_TICKS) {
    const [x] = xy(r, 0, tq, box);
    el('line', { class: 'om-grid', x1: f1(x), x2: f1(x), y1: box.y, y2: box.y + box.h }, g);
    ticks.x.push([x, el('text', { class: 'om-tick', x: f1(x), y: h - 4, 'text-anchor': 'middle' }, g, String(r))]);
  }
  for (const v of torqueTicks(tq[1])) {
    const [, y] = xy(CAD[0], v, tq, box);
    el('line', { class: 'om-grid', x1: box.x, x2: box.x + box.w, y1: f1(y), y2: f1(y) }, g);
    ticks.y.push([y, el('text', { class: 'om-tick', x: box.x - 4, y: f1(y + 3), 'text-anchor': 'end' }, g, String(v))]);
  }
  el('line', { class: 'om-axis', x1: box.x, x2: box.x, y1: box.y, y2: box.y + box.h }, g);
  el('line', { class: 'om-axis', x1: box.x, x2: box.x + box.w, y1: box.y + box.h, y2: box.y + box.h }, g);
  el('text', { class: 'om-title', x: box.x + 4, y: box.y + 9 }, g, 'Resistance N·m');
  el('text', { class: 'om-title', x: box.x + box.w - 2, y: box.y + box.h - 4, 'text-anchor': 'end' }, g, 'Cadence rpm');
  for (const watts of guideWatts(ftp, band)) {
    el('path', { class: 'om-iso', d: `M${curve(watts, tq, false, box)}` }, g);
    const rpm = CAD[1] - 6;
    const [x, y] = xy(rpm, isoTorque(watts, rpm), tq, box);
    if (y > box.y + 12 && y < box.y + box.h - 14) el('text', { class: 'om-iso-k', x: f1(x), y: f1(y - 3), 'text-anchor': 'end' }, g, `${watts} W`);
  }
  const bandEl = el('path', { class: 'om-band', d: band ? bandPath(band[0], band[1], tq, box) : '' }, svg);
  let bandK = null;
  if (band) {
    const rpm = 66; // left of the sweet spot, below the axis title
    const [x, y] = xy(rpm, isoTorque(band[1], rpm), tq, box);
    bandK = el('text', { class: 'om-band-k', x: f1(x), y: f1(Math.max(box.y + 22, y - 4)), 'text-anchor': 'middle' }, svg, `target ${Math.round(band[0])}–${Math.round(band[1])} W`);
  }
  const cross = el('path', { class: 'om-cross', d: '' }, svg);
  const line = el('polyline', { class: 'om-trail', points: '' }, svg);
  const dot = el('circle', { class: 'om-dot', r: 5, cx: -20, cy: -20 }, svg);
  const pillX = el('g', { class: 'om-pill' }, svg);
  el('rect', { x: -14, y: -7, width: 28, height: 13, rx: 6 }, pillX);
  const tX = el('text', { y: 3, 'text-anchor': 'middle' }, pillX, '');
  const aX = el('text', { class: 'om-pa', x: 17, y: 4 }, pillX, '');
  const pillY = el('g', { class: 'om-pill' }, svg);
  el('rect', { x: -21, y: -7, width: 20, height: 13, rx: 6 }, pillY);
  const tY = el('text', { x: -11, y: 3, 'text-anchor': 'middle' }, pillY, '');
  const aY = el('text', { class: 'om-pa', x: 2, y: 4 }, pillY, '');
  return { tq, box, w, h, ftp, ticks, band: bandEl, bandK, cross, line, dot, pillX, tX, aX, pillY, tY, aY, key: band ? band.join('-') : '' };
}

/**
 * Move the dot, its trail, the crosshair and the two axis pills to the
 * rider's latest point; an arrow beside a pill says which one to change.
 */
function placeDot(b, rpm, nm, fix) {
  b.line.setAttribute('points', trail.map(([r, n]) => xy(r, n, b.tq, b.box).map(f1).join(',')).join(' '));
  const show = nm !== null;
  for (const n of [b.cross, b.pillX, b.pillY]) n.style.display = show ? '' : 'none';
  if (!show) {
    for (const [, n] of [...b.ticks.x, ...b.ticks.y]) n.style.opacity = '';
    b.dot.setAttribute('cx', -20);
    b.dot.setAttribute('cy', -20);
    return;
  }
  const [x, y] = xy(rpm, nm, b.tq, b.box);
  const bottom = b.box.y + b.box.h;
  b.dot.setAttribute('cx', f1(x));
  b.dot.setAttribute('cy', f1(y));
  b.cross.setAttribute('d', `M${f1(b.box.x)} ${f1(y)} H${f1(x)} V${f1(bottom)}`);
  b.pillX.setAttribute('transform', `translate(${f1(Math.min(b.box.x + b.box.w - 26, Math.max(b.box.x + 14, x)))} ${f1(b.h - 7)})`);
  b.tX.textContent = String(Math.round(rpm));
  b.aX.textContent = ARROW[fix.rpm];
  b.aY.textContent = ARROW[fix.nm];
  b.pillY.setAttribute('transform', `translate(${f1(b.box.x)} ${f1(Math.max(b.box.y + 7, Math.min(bottom - 7, y)))})`);
  b.tY.textContent = String(Math.round(nm));
  for (const [tx, n] of b.ticks.x) n.style.opacity = Math.abs(tx - x) < 20 ? '0' : '';
  for (const [ty, n] of b.ticks.y) n.style.opacity = Math.abs(ty - y) < 11 ? '0' : '';
}

/**
 * Once a second: redraw the map if its size, FTP or target changed, then
 * move the dot and fill the equation and the hint (read aloud by screen
 * readers; on screen the pill arrows say it). Does nothing if the page
 * has no map; skips the drawing while the map is hidden.
 * @param {object} coach
 * @param {object|null} plan
 * @param {{watts: number|null, rpm: number|null}} live
 * @param {(step: object, mode: string, anchor: number) => [number, number]} bandOf
 */
export function renderOutputMap(coach, plan, live, bandOf) {
  const svg = $('om-map');
  if (!svg) return;
  const ftp = coach.anchors.power;
  const nm = torqueNm(live.watts, live.rpm);
  const band = powerBand(coach, plan, bandOf);
  if (nm !== null) trail.push([live.rpm, nm]);
  if (trail.length > TRAIL) trail = trail.slice(-TRAIL);
  const w = Math.round(svg.clientWidth || 0);
  const h = Math.round(svg.clientHeight || 0);
  if (w > 40 && h > 30) {
    const key = band ? band.join('-') : '';
    if (!built || built.w !== w || built.h !== h || built.ftp !== ftp || built.key !== key) built = build(svg, ftp, w, h, band);
    placeDot(built, live.rpm, nm, band ? fixArrows(live.watts, live.rpm, band[0], band[1]) : { rpm: '', nm: '' });
  }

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
