/**
 * A small gauge on each pillar, the way a car shows oil temperature or
 * boost beside the speedometer: a half-circle track, the target lit on it,
 * and a needle for where you are. Every system gets a reading you can take
 * in at a glance without reading a number.
 *
 * Scales: heart rate 50–100% of max, power 40–140% of FTP (the big dial's
 * scales), cadence 50–120 rpm. The lit stretch is the coached band (from
 * zero for a rest's ceiling) or the cadence sweet spot.
 *
 * meterScale, meterBand and frac are pure and tested; drawMeter fills an SVG.
 */

const NS = 'http://www.w3.org/2000/svg';
const CX = 50;
const CY = 46;
const R = 38;

/**
 * The range a pillar's gauge spans.
 * @param {'hr'|'power'|'cadence'} k
 * @param {{anchors: {hr: number, power: number}}} coach
 * @returns {[number, number]}
 */
export function meterScale(k, coach) {
  if (k === 'hr') return [Math.round(coach.anchors.hr * 0.5), coach.anchors.hr];
  if (k === 'power') return [Math.round(coach.anchors.power * 0.4), Math.round(coach.anchors.power * 1.4)];
  return [50, 120];
}

/**
 * The stretch to light: the coached band on its own pillar, the sweet
 * spot on cadence, nothing on the other.
 * @param {'hr'|'power'|'cadence'} k
 * @param {{mode: string, low: number, high: number, ceilingOnly?: boolean}} coach
 * @param {[number, number]} sweet
 * @returns {[number, number]|null}
 */
export function meterBand(k, coach, sweet) {
  if (k === 'cadence') return sweet;
  if (k !== coach.mode) return null;
  return [coach.ceilingOnly ? 0 : coach.low, coach.high];
}

/**
 * Where a value sits on a scale, 0 to 1, clamped; null with no value.
 * @param {number|null} v
 * @param {[number, number]} scale
 */
export function frac(v, [min, max]) {
  if (v === null || v === undefined || Number.isNaN(v)) return null;
  return Math.min(1, Math.max(0, (v - min) / (max - min)));
}

const pt = (f, r = R) => {
  const a = Math.PI * (1 - f);
  return [CX + r * Math.cos(a), CY - r * Math.sin(a)];
};
const arc = (f0, f1) => {
  const [x0, y0] = pt(f0);
  const [x1, y1] = pt(f1);
  return `M${x0.toFixed(1)} ${y0.toFixed(1)} A${R} ${R} 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`;
};

function el(tag, attrs, parent) {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  parent.appendChild(n);
  return n;
}

/**
 * Draw (once) and move a pillar's gauge.
 * @param {Element} svg an empty <svg> to fill
 * @param {number|null} f the value's place, 0 to 1
 * @param {[number, number]|null} band the lit stretch, as places 0 to 1
 */
export function drawMeter(svg, f, band) {
  if (!svg.meter) {
    svg.setAttribute('viewBox', '0 0 100 50');
    el('path', { class: 'pm-track', d: arc(0, 1) }, svg);
    const lit = el('path', { class: 'pm-band', d: '' }, svg);
    const needle = el('line', { class: 'pm-needle', x1: CX + R - 12, y1: CY, x2: CX + R + 5, y2: CY }, svg);
    needle.style.transformOrigin = `${CX}px ${CY}px`;
    svg.meter = { lit, needle, key: null };
  }
  const m = svg.meter;
  const key = band ? band.map((v) => v.toFixed(3)).join() : '';
  if (m.key !== key) {
    m.lit.setAttribute('d', band && band[1] > band[0] ? arc(band[0], band[1]) : '');
    m.key = key;
  }
  m.needle.style.opacity = f === null ? '0' : '1';
  if (f !== null) m.needle.style.transform = `rotate(${(-180 * (1 - f)).toFixed(1)}deg)`;
}
