/**
 * Where in the pedal stroke the power goes, drawn on a crank circle.
 *
 * Some power meters send stroke angles over Bluetooth: the crank angle of
 * peak force, and the top and bottom dead spots where power turns positive
 * and negative. When they arrive, the big power panel draws the power arc
 * and a peak dot, with a faint guide where riders usually peak (about 80 to
 * 120 degrees past the top), as a Lab readout that only shows while angles
 * arrive and the Pedal stroke experiment is on. Settings says what the pedals do send, so you know it's the
 * pedals and not the app.
 *
 * Angles are crank degrees: 0 at the top, increasing with the pedal stroke.
 */

const $ = (id) => document.getElementById(id);
export const PEAK_GUIDE = [80, 120];
const STALE_MS = 5000;
const R = 38;

let last = null;
let lastAt = 0;
let sends = null;

/**
 * Remember the latest stroke angles and which fields the pedals send.
 * @param {object|null} stroke from parseCyclingPower
 * @param {string[]} fields
 * @param {number} now
 */
export function noteStroke(stroke, fields, now = Date.now()) {
  if (stroke) {
    last = stroke;
    lastAt = now;
  }
  sends = fields;
}

/**
 * A point on the crank circle (100 by 100 box) at a crank angle.
 * @param {number} deg
 * @returns {[number, number]}
 */
export function crankPoint(deg) {
  const a = (deg * Math.PI) / 180;
  return [50 + R * Math.sin(a), 50 - R * Math.cos(a)];
}

/**
 * SVG path for the arc from one crank angle forward to another.
 * @param {number} from
 * @param {number} to
 */
export function arcPath(from, to) {
  const sweep = (((to - from) % 360) + 360) % 360;
  const [x0, y0] = crankPoint(from);
  const [x1, y1] = crankPoint(to);
  return `M${x0.toFixed(2)} ${y0.toFixed(2)} A${R} ${R} 0 ${sweep > 180 ? 1 : 0} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
}

/** Plain words for the fields a power meter sends. @param {string[]|null} fields */
export function sendsText(fields) {
  if (!fields) return 'Stroke angles show here if your pedals send them.';
  const names = { 'pedal-balance': 'balance', 'crank-revs': 'cadence', 'accumulated-torque': 'torque' };
  const got = fields.map((f) => names[f]).filter(Boolean);
  return `Your pedals send power${got.length ? `, ${got.join(', ')}` : ''} over Bluetooth, but no stroke angles.`;
}

/**
 * The stroke chip's words: where the push peaks, and whether that's in the
 * usual range, so the number has something to be judged against.
 * @param {number|undefined} angle
 */
export function strokeNote(angle) {
  if (angle === undefined) return 'pedal stroke';
  const [lo, hi] = PEAK_GUIDE;
  const verdict = angle >= lo && angle <= hi ? 'in the usual range' : angle > hi ? 'later than most' : 'earlier than most';
  return `push peaks ${angle}° past top · ${verdict} (${lo}–${hi}°)`;
}

/** Draw the crank circle (once a second, from the hero renderer). @param {number} now */
export function renderStroke(now = Date.now()) {
  const svg = $('m-stroke');
  const chip = $('chip-stroke');
  const note = $('m-stroke-note');
  const fresh = Boolean(last && now - lastAt < STALE_MS);
  const sendsEl = $('pedal-sends');
  if (sendsEl) {
    const text = fresh ? 'Your pedals send stroke angles. They show on the power panel.' : sendsText(sends);
    if (sendsEl.textContent !== text) sendsEl.textContent = text;
  }
  if (!svg || !chip || !note) return;
  const labOn = globalThis.document?.body?.dataset?.labStroke === 'on';
  chip.hidden = !fresh || !labOn; // a Lab experiment: shows only once switched on
  svg.dataset.live = fresh ? 'true' : 'false';
  if (!fresh) return;
  const { maxAngle, topDead, bottomDead } = last;
  $('m-phase')?.setAttribute('d', topDead !== undefined && bottomDead !== undefined ? arcPath(topDead, bottomDead) : '');
  const peak = $('m-peak');
  if (peak && maxAngle !== undefined) {
    const [x, y] = crankPoint(maxAngle);
    peak.setAttribute('cx', x.toFixed(2));
    peak.setAttribute('cy', y.toFixed(2));
    svg.dataset.peak = maxAngle >= PEAK_GUIDE[0] && maxAngle <= PEAK_GUIDE[1] ? 'in' : 'out';
  }
  note.textContent = strokeNote(maxAngle);
}

/**
 * Made-up stroke angles for the demo ride: the peak drifts late when the
 * rider grinds a low cadence.
 * @param {number} sec
 * @param {number|null} rpm
 */
export function demoStroke(sec, rpm) {
  const late = rpm && rpm < 75 ? 30 : 0;
  return {
    maxAngle: Math.round(100 + late + 6 * Math.sin(sec / 7)),
    topDead: Math.round(352 + 4 * Math.sin(sec / 11)) % 360,
    bottomDead: Math.round(178 + late / 2),
  };
}
