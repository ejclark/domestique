/**
 * The Focus view's big panel: one number huge, with the numbers that
 * explain it right underneath, so you can correct by feel mid-ride.
 * Tap the big panel to cycle heart rate, power, cadence and speed; tap a
 * small tile to bring it up.
 *
 * - heart rate: where it sits in your band, % of max, drift, breathing (est.)
 * - power: left/right watts, stroke angles (stroke.js), torque, % of FTP, NP
 * - cadence: a sweet-spot track (80 to 95 rpm) with a live marker, torque
 * - speed: distance and average speed this ride
 */

import { renderStroke } from './stroke.js';

export { noteStroke, demoStroke } from './stroke.js';
export const HEROES = ['hr', 'power', 'cadence', 'speed'];
export const TILE = { hr: 'tile-hr', power: 'tile-watts', cadence: 'tile-rpm', speed: 'tile-mph' };
const SWEET = [80, 95]; // rpm
const CAD_SCALE = [50, 120];
const $ = (id) => document.getElementById(id);

/**
 * Torque at the crank, in newton-metres: power over angular speed.
 * @param {number|null} watts
 * @param {number|null} rpm
 * @returns {number|null}
 */
export function torqueNm(watts, rpm) {
  if (!watts || !rpm || rpm < 20) return null;
  return watts / ((2 * Math.PI * rpm) / 60);
}

/**
 * Position 0 to 100 of a value on a scale, clamped.
 * @param {number} v
 * @param {[number, number]} scale
 */
export const pos = (v, [min, max]) => Math.min(100, Math.max(0, ((v - min) / (max - min)) * 100));

let miles = 0;
let lastAt = null;

/** Start a new ride's distance. */
export function resetHero() {
  miles = 0;
  lastAt = null;
}

/**
 * Wire taps: the big panel cycles, a small tile comes up.
 * @param {string} initial hero to start on
 */
export function setupHero(initial) {
  document.body.dataset.hero = HEROES.includes(initial) ? initial : 'hr';
  for (const [hero, id] of Object.entries(TILE)) {
    $(id)?.addEventListener('click', () => {
      if (document.body.dataset.view !== 'focus' || document.body.dataset.riding !== 'true') return;
      const cur = document.body.dataset.hero;
      document.body.dataset.hero = hero === cur ? HEROES[(HEROES.indexOf(cur) + 1) % HEROES.length] : hero;
      navigator.vibrate?.(8);
      const tile = $(TILE[document.body.dataset.hero]);
      tile?.classList.remove('hero-enter');
      void tile?.offsetWidth;
      tile?.classList.add('hero-enter');
    });
  }
}

const set = (id, text) => {
  const el = $(id);
  if (el && el.textContent !== text) el.textContent = text;
};
const fmt = (v, d = 0) => (v === null || v === undefined || Number.isNaN(v) ? '--' : v.toFixed(d));

/**
 * Fill every tile's explaining numbers (once a second).
 * @param {{live: object, snap: object, coach: object, breaths: number|null, now: number}} s
 */
export function renderHero({ live, snap, coach, breaths, now }) {
  if (lastAt !== null && live.mph) miles += (live.mph * Math.min(now - lastAt, 5000)) / 3600000;
  lastAt = now;
  const maxHr = coach.anchors.hr;
  const ftp = coach.anchors.power;

  // heart rate
  const hrBand = coach.mode === 'hr' ? [coach.low, coach.high] : null;
  const hrScale = [Math.round(maxHr * 0.5), maxHr];
  const hrTile = $('tile-hr');
  if (hrTile) {
    hrTile.style.setProperty('--mb0', hrBand ? pos(hrBand[0], hrScale).toFixed(1) : '0');
    hrTile.style.setProperty('--mb1', hrBand ? pos(hrBand[1], hrScale).toFixed(1) : '0');
    hrTile.style.setProperty('--mv', live.hr ? pos(live.hr, hrScale).toFixed(1) : '-5');
  }
  set('m-hrmax', live.hr ? `${Math.round((live.hr / maxHr) * 100)}%` : '--');
  set('m-breath', fmt(breaths));
  set('m-drift', snap.driftPct === null || snap.driftPct === undefined ? '10 min' : `${snap.driftPct.toFixed(1)}%`);

  // power
  const torque = torqueNm(live.watts, live.rpm);
  const left = live.leftPct !== null && live.watts ? (live.watts * live.leftPct) / 100 : null;
  set('m-left', fmt(left));
  set('m-right', left === null ? '--' : fmt(live.watts - left));
  set('m-torque', fmt(torque));
  set('m-ftp', live.watts ? `${Math.round((live.watts / ftp) * 100)}%` : '--');
  set('m-np', fmt(snap.np));
  renderStroke(now);

  // cadence
  const rpmTile = $('tile-rpm');
  if (rpmTile) {
    rpmTile.style.setProperty('--mb0', pos(SWEET[0], CAD_SCALE).toFixed(1));
    rpmTile.style.setProperty('--mb1', pos(SWEET[1], CAD_SCALE).toFixed(1));
    rpmTile.style.setProperty('--mv', live.rpm ? pos(live.rpm, CAD_SCALE).toFixed(1) : '-5');
    rpmTile.dataset.sweet = !live.rpm ? '' : live.rpm < SWEET[0] ? 'low' : live.rpm > SWEET[1] ? 'high' : 'in';
  }
  set('m-torque2', fmt(torque));
  set('m-rpmavg', fmt(snap.avgRpm));

  // speed
  set('m-dist', miles.toFixed(2));
  const hours = snap.movingMs / 3600000;
  set('m-avgmph', hours > 0.005 ? (miles / hours).toFixed(1) : '--');
}
