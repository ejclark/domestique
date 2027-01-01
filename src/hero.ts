/**
 * The Focus view's big panel: heart rate or power, one number huge on its
 * zone dial. Each phase picks which (focus.ts); tap it (or the small heart
 * rate tile) to swap the two until the next step.
 * Cadence and resistance live on the output map (output-map.ts) beside it.
 *
 * This module also fills the explaining numbers the All view shows: time in
 * zones (zone-panel.ts), breathing (est.), the ride-so-far chips (reserve
 * above FTP and how long you can hold it, load in plain words, ride vs FTP,
 * VO2 work, the stroke when the pedals send angles: stroke.ts), the
 * cadence sweet-spot track with torque, and distance and average speed.
 */

import { renderStroke } from './stroke.ts';
import { buzz } from './haptics.ts';
import { setupZones, renderZones, resetZones } from './zone-panel.ts';
import { pickHero, resetFocus } from './focus.ts';
import { ran } from './kit/time/clock.ts';
import { NONE } from './kit/read/reading.ts';

export const HEROES = ['hr', 'power'];
export const TILE: Record<string, string> = { hr: 'tile-hr', power: 'tile-watts' };
const SWEET = [80, 95]; // rpm
const CAD_SCALE: [number, number] = [50, 120];
const $ = (id) => document.getElementById(id);

/**
 * Torque at the crank, in newton-metres: power over angular speed.
 * */
export function torqueNm(watts: number|null, rpm: number|null): number|null {
  if (!watts || !rpm || rpm < 20) return null;
  return watts / ((2 * Math.PI * rpm) / 60);
}

/**
 * Position 0 to 100 of a value on a scale, clamped.
 * */

export const pos = (v: number, [min, max]: [number, number]) => Math.min(100, Math.max(0, ((v - min) / (max - min)) * 100));

let miles = 0;
let lastAt = null;

/** Distance so far, in miles (from the wheel sensor, or estimated from power). */
export const rideMiles = () => miles;
/** Held seconds that turned out to have been ridden (auto-resume.ts). @param samples one a second */
export const giveBackMiles = (samples: {mph?: number|null}[]) => { for (const s of samples) miles += (s.mph ?? 0) / 3600; };

/** Start a new ride: distance, zone times, the lead dial and the pillar traces. */
export function resetHero() {
  miles = 0;
  lastAt = null;
  resetZones();
  resetFocus();
}

/** Mark which tile is the big panel (body data-hero plus an is-hero class the layout keys on). */
function markHero(hero: string) {
  document.body.dataset.hero = hero;
  for (const [h, id] of Object.entries(TILE)) $(id)?.classList.toggle('is-hero', h === hero);
}

/**
 * Bring a tile up as the big panel: at a ride's start, and when a new
 * phase leads with another metric (focus.ts).
 * @param animate play the rise-in, for a change mid-ride
 */
export function heroOn(hero: string, animate: boolean = false) {
  if (!HEROES.includes(hero) || document.body.dataset.hero === hero) return;
  markHero(hero);
  if (!animate) return;
  const tile = $(TILE[hero]);
  tile?.classList.remove('hero-enter');
  void tile?.offsetWidth; // restart the animation
  tile?.classList.add('hero-enter');
}

/**
 * Wire taps: the big panel cycles, a small tile comes up. A tap is the
 * rider's pick, and holds until the workout's next step (focus.ts).
 * @param initial hero to start on
 */
export function setupHero(initial: string) {
  markHero(HEROES.includes(initial) ? initial : 'hr');
  setupZones();
  const PILLAR = { hr: 'pl-hr', power: 'pl-power' };
  for (const [hero, id] of [...Object.entries(TILE), ...Object.entries(PILLAR)]) {
    $(id)?.addEventListener('click', () => {
      if (document.body.dataset.view !== 'focus' || document.body.dataset.riding !== 'true') return;
      const cur = document.body.dataset.hero;
      if (id.startsWith('pl-') && hero === cur) return; // a pillar tap only brings its metric up
      const next = hero === cur ? HEROES[(HEROES.indexOf(cur) + 1) % HEROES.length] : hero;
      pickHero(next);
      heroOn(next, true);
      buzz('ui');
    });
  }
}

const set = (id, text) => {
  const el = $(id);
  if (el && el.textContent !== text) el.textContent = text;
};
const fmt = (v, d = 0) => (v === null || v === undefined || Number.isNaN(v) ? NONE : v.toFixed(d));

/**
 * Fill every tile's explaining numbers (once a second).
 * */
export function renderHero({ live, snap, coach, breaths, now, held = false }: {live: Loose, snap: Loose, coach: Loose, breaths: number|null, now: number; held?: boolean }) {
  if (live.mph && !held) miles += (live.mph * ran(now, lastAt)) / 3600000;
  lastAt = now;
  const maxHr = coach.anchors.hr;

  renderZones({ live, snap, coach, now });

  // heart rate
  set('m-breath', fmt(breaths));
  set('m-drift', snap.driftPct === null || snap.driftPct === undefined ? NONE : `${snap.driftPct.toFixed(1)}%`);

  // power
  const torque = torqueNm(live.watts, live.rpm);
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
  // indoors the Peloton doesn't send speed, so distance and speed come from power: say so
  const est = live.speedSource === 'power' ? ' est.' : '';
  set('m-dist-k', `miles${est}`);
  set('m-avgmph-k', `avg mph${est}`);
  const hours = snap.movingMs / 3600000;
  set('m-avgmph', hours > 0.005 ? (miles / hours).toFixed(1) : NONE);
}
