/**
 * Power, a trial view (Eric, Dec 21: "knowing our FTP and current power, we
 * know how long we can sustain. A pulse-like update of this number ... Lets
 * organize same information type ... power zones. A graphic to represent
 * that, as well as time in zones"). Everything on it is power:
 * - centre: how long you could hold this power, inside a ring that is your
 *   reserve above FTP (W', the critical-power model in zones.js Reserve),
 *   beating once a second; an estimate, with the FTP it uses named;
 * - the seven zones as a staircase, your power as a marker on it;
 * - time in each zone so far.
 * Works with or without a plan (a free ride on the Peloton). Smooths the
 * reading over ~5 s so the number breathes instead of jumping.
 */
import { POWER_ZONES, zoneIndex } from './zones.js';
import { gone, ran } from './kit/time/clock.js';
import { NONE, SILENT, whole } from './kit/read/reading.js';
import { ZONE_COLORS } from './ring.js';
import { morph } from './svg-morph.js';

const W = 412;
const f1 = (n) => (Math.round(n * 10) / 10).toString();
const esc = (t) => String(t ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;');

/**
 * How long this power could be held, in words, from the reserve model.
 * Under FTP: "60+ min" (FTP is about an hour's power, Coggan; no false
 * precision below it). Above: the reserve left over the watts above FTP.
 * @param {number|null} watts smoothed @param {number} ftp @param {{left: number, max: number}} reserve
 * @returns {{text: string, unit: string, state: 'none'|'rest'|'long'|'limited'|'empty', secs: number|null}}
 */
export function sustain(watts, ftp, reserve) {
  if (!Number.isFinite(watts)) return { text: NONE, unit: '', state: 'none', secs: null }; // no reading is not an easy one
  if (!watts || watts < 0.3 * ftp) return { text: 'Easy', unit: 'spinning', state: 'rest', secs: null };
  if (watts <= ftp) return { text: '60+', unit: 'min', state: 'long', secs: null };
  const secs = reserve.left / (watts - ftp);
  if (secs < 5) return { text: '0', unit: 's', state: 'empty', secs: 0 };
  if (secs < 120) return { text: String(Math.round(secs)), unit: 's', state: 'limited', secs };
  return { text: String(Math.min(60, Math.round(secs / 60))), unit: 'min', state: 'limited', secs };
}

/** Exponential smoothing with a ~5 s time constant; null readings decay to the last value. */
export class Smooth {
  constructor(tauSec = 5) {
    this.tau = tauSec;
    this.v = null;
  }

  /** @param {number|null} x @param {number} dtSec */
  add(x, dtSec) {
    if (!Number.isFinite(x)) return this.v;
    if (this.v === null || dtSec <= 0) this.v = x;
    else this.v += (x - this.v) * (1 - Math.exp(-dtSec / this.tau));
    return this.v;
  }
}

/** Everything the Power view draws this second. */
export function powerModel({ watts, ftp, reserve, zonesMs }) {
  const w = whole(watts);
  const z = w ? zoneIndex(w, ftp, POWER_ZONES) : -1;
  const total = zonesMs.reduce((a, b) => a + b, 0);
  return {
    watts: w, ftp, pct: w ? Math.round((w / ftp) * 100) : null, zone: z,
    hold: sustain(w, ftp, reserve), tank: reserve.max ? reserve.left / reserve.max : 1,
    zonesMs, totalMs: total,
  };
}

/** The x of a power on the zone staircase (0 to 160% FTP across the width). */
const sx = (frac) => 24 + Math.min(1, Math.max(0, frac / 1.6)) * (W - 48);

/** The Power view as SVG, viewBox matched to the glance band (412 x 625 from y 80). */
export function powerSvg(m) {
  const p = [];
  const cx = 206;
  const cy = 268;
  const r = 142;
  const col = m.zone >= 0 ? ZONE_COLORS[m.zone] : '#6f81a3';
  // centrepiece: the reserve ring, full when fresh, draining above FTP; the hold time inside it
  p.push(`<circle class="pw-ring-bg" cx="${cx}" cy="${cy}" r="${r}"/>`);
  p.push(`<circle class="pw-ring" cx="${cx}" cy="${cy}" r="${r}" pathLength="100" transform="rotate(-90 ${cx} ${cy})" style="stroke:${col};stroke-dasharray:${f1(m.tank * 100)} 100"/>`);
  p.push(`<circle class="pw-pulse" data-state="${m.hold.state}" cx="${cx}" cy="${cy}" r="${r - 28}" style="stroke:${col}"/>`);
  p.push(`<text class="pw-k" x="${cx}" y="${cy - 58}" text-anchor="middle">${m.hold.state === 'none' ? SILENT.power : m.hold.state === 'rest' ? 'resting' : `${m.hold.unit === 's' ? 'seconds' : 'minutes'} you could hold this`}</text>`);
  p.push(`<text class="pw-big" x="${cx}" y="${cy + 28}" text-anchor="middle" font-size="${m.hold.text.length > 2 ? 78 : 96}">${esc(m.hold.text)}</text>`);
  p.push(`<text class="pw-w" x="${cx}" y="${cy + 68}" text-anchor="middle">${m.watts ?? NONE} W · ${m.pct ?? NONE}% FTP</text>`);
  p.push(`<text class="pw-est" x="${cx}" y="${cy + r + 28}" text-anchor="middle">estimate from FTP ${m.ftp} W and a 20 kJ reserve</text>`);
  // zone staircase: each zone a step, taller as it gets harder, coloured; your power a marker on it
  const base = 520;
  POWER_ZONES.forEach((zn, i) => {
    const x0 = sx(zn.lo);
    const x1 = sx(Math.min(zn.hi, 1.6));
    const h = 14 + i * 7;
    p.push(`<rect class="pw-step" data-on="${i === m.zone}" x="${f1(x0 + 1)}" y="${base - h}" width="${f1(Math.max(2, x1 - x0 - 2))}" height="${h}" rx="3" fill="${ZONE_COLORS[i]}"/>`);
    p.push(`<text class="pw-zl" x="${f1((x0 + x1) / 2)}" y="${base + 18}" text-anchor="middle">Z${i + 1}</text>`);
  });
  const mx = m.watts ? sx(m.watts / m.ftp) : 24;
  p.push(`<g class="pw-marker" style="transform:translate(${f1(mx)}px,0px);opacity:${m.watts ? 1 : 0}"><line x1="0" y1="${base - 70}" x2="0" y2="${base + 2}"/><path d="M -8 ${base - 80} h 16 l -8 10 z"/></g>`);
  p.push(`<line class="pw-ftp" x1="${f1(sx(1))}" y1="${base - 64}" x2="${f1(sx(1))}" y2="${base + 4}"/><text class="pw-ftp-t" x="${f1(sx(1))}" y="${base - 68}" text-anchor="middle">FTP</text>`);
  // time in zones: one bar, zone colours in order, with the minutes of the biggest
  let x = 24;
  const tw = W - 48;
  const y = 572;
  m.zonesMs.forEach((ms, i) => {
    const w = m.totalMs ? (ms / m.totalMs) * tw : 0;
    p.push(`<rect class="pw-tz" x="${f1(x)}" y="${y}" width="${f1(w)}" height="18" fill="${ZONE_COLORS[i]}"/>`);
    x += w;
  });
  const top = m.zonesMs.map((ms, i) => [ms, i]).filter(([ms]) => ms >= 1000).sort((a, b) => b[0] - a[0]).slice(0, 3);
  p.push(`<text class="pw-k" x="24" y="${y - 10}">time in zones</text>`);
  p.push(`<text class="pw-tzt" x="24" y="${y + 44}">${top.length ? top.map(([ms, i]) => `Z${i + 1} ${gone(ms)}`).join('   ') : 'starts when you pedal'}</text>`);
  const label = `You could hold this ${m.hold.text} ${m.hold.unit}. ${m.watts ?? 'no'} watts, ${m.pct ?? NONE}% of FTP ${m.ftp}, zone ${m.zone + 1}.`;
  return `<svg class="pw-svg" viewBox="0 80 ${W} 625" role="img" aria-label="${esc(label)}">${p.join('')}</svg>`;
}

const smooth = new Smooth(5);
let last = null;

/** Draw the Power view each second while riding with it showing. */
export function renderPower({ live, coach, reserve, zonesMs, now }) {
  const el = typeof document !== 'undefined' ? document.getElementById('power-view') : null;
  const dt = ran(now, last) / 1000;
  last = now;
  if (!Number.isFinite(live.watts)) smooth.v = null; // silent pedals: no reading, and the first one back stands as it is
  const w = smooth.add(live.watts, dt);
  if (!el || document.body.dataset.lens !== 'power' || !reserve) return;
  morph(el, powerSvg(powerModel({ watts: w, ftp: coach.anchors.power, reserve, zonesMs })));
}
