/**
 * Track: a velodrome view (sketch B2; Eric, Dec 21: "the lap is a super nice
 * visual"), a pilot beside the sky. One lap of the oval is one step: your
 * rider goes round as the step's time passes, and how high you ride up the
 * banking is your watts (or bpm) on the ride's fixed scale, so the cyan
 * target lane is a place on the track. It draws the same model as the sky
 * (sky-view.js skyModel) and shares its fixed top rows, so time left and what
 * to do read the same in both; only the picture differs (riders in the first
 * sketch round missed the target on B2, so the lane is named in the middle).
 *
 * Pure SVG (tested); renderTrack only writes the DOM.
 */
import { headerParts, esc } from './sky-view.js';

const W = 400;
const H = 520;
const CX = 200;
const CY = 352;
const RX = 186;
const RY = 148;
const R_MIN = 0.42; // the infield edge: the bottom of the ride's scale

/** Fraction of the track's radius for a value on the ride's fixed scale. */
export function radiusOf(v, [b0, b1]) {
  const t = Math.min(1, Math.max(0, (v - b0) / (b1 - b0)));
  return R_MIN + t * (1 - R_MIN);
}

/** A point on the oval at a share of the lap (0 = the finish line, bottom centre) and a radius share. */
export function pointAt(frac, r) {
  const a = Math.PI / 2 - frac * 2 * Math.PI; // round anticlockwise from the bottom, as riders do
  return [CX + Math.cos(a) * RX * r, CY + Math.sin(a) * RY * r];
}

const ring = (r, cls) => `<ellipse class="${cls}" cx="${CX}" cy="${CY}" rx="${(RX * r).toFixed(1)}" ry="${(RY * r).toFixed(1)}"/>`;

/** An arc of the lap from share f0 to f1 at radius share r. */
function arc(f0, f1, r, cls) {
  if (f1 - f0 < 0.002) return '';
  const pts = [];
  for (let f = f0; f <= f1 + 1e-9; f += 0.01) pts.push(pointAt(Math.min(f, f1), r));
  return `<polyline class="${cls}" points="${pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ')}"/>`;
}

/** The track as an SVG string (viewBox 400 x 520). @param {object} m a sky model */
export function trackSvg(m) {
  const parts = headerParts(m);
  const rLo = radiusOf(m.band[0], m.scale);
  const rHi = radiusOf(m.band[1], m.scale);
  parts.push(ring(1, 'tk-edge'), ring(R_MIN, 'tk-infield'));
  // the target lane: a band of the banking between its edges
  parts.push(`<path class="tk-lane" fill-rule="evenodd" d="${lanePath(rHi)} ${lanePath(rLo)}"/>`);
  // the next step's lane edge, dashed
  if (m.next?.band) parts.push(ring(radiusOf(m.next.ceiling ? m.next.band[1] : m.next.band[0], m.scale), 'tk-next'));
  // the finish line, the lap done and to come
  const [fx1, fy1] = pointAt(0, R_MIN + 0.1); // starts past the infield words
  const [fx2, fy2] = pointAt(0, 1);
  parts.push(`<line class="tk-finish" x1="${fx1.toFixed(1)}" y1="${fy1.toFixed(1)}" x2="${fx2.toFixed(1)}" y2="${fy2.toFixed(1)}"/>`);
  const rNow = m.value === null ? (rLo + rHi) / 2 : radiusOf(m.value, m.scale);
  parts.push(arc(0, m.frac, rNow, 'tk-done'));
  parts.push(arc(m.frac, 1, (rLo + rHi) / 2, 'tk-ahead'));
  const [x, y] = pointAt(m.frac, rNow);
  parts.push(`<circle class="tk-rider" data-state="${m.state}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="13"/>`);
  // the middle names the number and the lane, so the target reads at a glance
  parts.push(`<text class="tk-v" data-state="${m.state}" x="${CX}" y="${CY + 10}" text-anchor="middle">${m.value ?? '--'}</text>`);
  parts.push(`<text class="tk-k" x="${CX}" y="${CY + 36}" text-anchor="middle">${esc(`${m.unit} · lane ${m.bandText}`)}</text>`);
  parts.push(`<text class="tk-other" x="${CX}" y="${CY + 62}" text-anchor="middle">${esc(`${m.other} · ${m.rpm}`)}</text>`);
  return `<svg class="tk-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(`${m.say}. Target lane ${m.bandText}.`)}">${parts.join('')}</svg>`;
}

/** An oval path at a radius share, for the lane's even-odd fill. */
function lanePath(r) {
  const rx = (RX * r).toFixed(1);
  const ry = (RY * r).toFixed(1);
  return `M ${CX - RX * r} ${CY} a ${rx} ${ry} 0 1 0 ${(2 * RX * r).toFixed(1)} 0 a ${rx} ${ry} 0 1 0 ${(-2 * RX * r).toFixed(1)} 0 Z`;
}

/**
 * Draw the track when its view shows; with no model (no plan step, lost
 * sensor) it says what it needs instead of drawing an empty oval.
 * @param {object|null} m a sky model
 */
export function renderTrack(m) {
  const el = document.getElementById('track');
  if (!el || document.body.dataset.lens !== 'lap') return;
  el.innerHTML = m ? trackSvg(m) : '<p class="tk-none">The track draws a workout\u2019s steps as laps. Pick a workout to ride it here.</p>';
}
