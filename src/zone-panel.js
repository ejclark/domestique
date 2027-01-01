/**
 * Zones on the heart rate and power tiles: the zone dial around the big
 * number, the zone badge on every view, time in each zone this ride, and
 * for power the reserve above FTP (with how long you can hold this),
 * training stress so far, and VO2 work (time at VO2 max effort).
 *
 * Each tile gets data-z (z1..z7) and --zc (the zone color), so the tile's
 * glow, badge and number all speak the zone's color.
 */

import { HR_ZONES, POWER_ZONES, zoneIndex, Reserve, holdText, stress, ZoneClock, vo2Time } from './zones.js';
import { MOVING_WATTS } from './metrics.js';
import { ZONE_COLORS, HR_COLORS } from './ring.js';
import { gone, ran } from './kit/time/clock.js';
import { NONE } from './kit/read/reading.js';

const $ = (id) => document.getElementById(id);
const HR_SCALE = [0.5, 1.0];
const POWER_SCALE = [0, 1.6];

const hrClock = new ZoneClock(HR_ZONES.length);
const powerClock = new ZoneClock(POWER_ZONES.length);
let reserve = null;
let lastAt = null;
let lastMoving = 0;

const set = (id, text) => {
  const el = $(id);
  if (el && el.textContent !== text) el.textContent = text;
};

/** Reserve above FTP left, 0 to 100 (100 before the ride starts). */
export const reservePct = () => (reserve ? reserve.pct() : 100);

/** Time in each zone so far, ms, power and heart rate (copies, for the Data feed: data-feed.js). */
/** The reserve above FTP this ride (W' model), for the Power view. */
export const reserveNow = () => reserve;
export const zoneMs = () => ({ power: [...powerClock.ms], hr: [...hrClock.ms] });

/** VO2 work so far this ride, in ms. */
export const vo2Ms = () => vo2Time(powerClock.ms, hrClock.ms);

/** A held second that turned out to have been ridden (auto-resume.js): its time goes to the zones it was ridden in, not to the zone of the second the pause ended. @param {{hr?: number|null, watts?: number|null}} s @param {number} movedMs @param {{hr: number, power: number}} anchors */
export function giveBackZone(s, movedMs, anchors) {
  hrClock.add(zoneIndex(s.hr, anchors.hr, HR_ZONES), movedMs);
  powerClock.add(zoneIndex(s.watts, anchors.power, POWER_ZONES), movedMs);
  lastMoving += movedMs;
}

/** Nothing to draw up front since the zone dials were retired (Dec 19); kept so callers stay simple. */
export function setupZones() {}

/** Start a new ride's zone clocks and reserve. */
export function resetZones() {
  hrClock.reset();
  powerClock.reset();
  reserve?.reset();
  lastAt = null;
  lastMoving = 0;
}

/**
 * The seconds ridden before this page opened, for a ride that goes on: without them the whole ride so far landed in the zone
 * of the first second back.
 * @param {{watts?: number|null, hr?: number|null, held?: boolean}[]} samples one a second @param {{hr: number, power: number}} anchors @param {number} movingMs the ride's moving time so far (metrics.js)
 */
export function catchUpZones(samples, { hr: maxHr, power: ftp }, movingMs) {
  reserve = new Reserve(ftp);
  for (const s of samples) {
    reserve.tick(s.held ? 0 : s.watts, 1);
    if (s.held || !(Number.isFinite(s.watts) ? s.watts >= MOVING_WATTS : s.hr > 0)) continue;
    hrClock.add(zoneIndex(s.hr, maxHr, HR_ZONES), 1000);
    powerClock.add(zoneIndex(s.watts, ftp, POWER_ZONES), 1000);
  }
  lastMoving = movingMs;
}

/**
 * Fill one tile's zone dial, badge and time-in-zone bar.
 * @param {string} kind 'hr' or 'power'
 * @param {{tile: string, value: number|null, anchor: number, zones: object[], colors: string[],
 *   clock: ZoneClock, band: [number, number]|null, extra: string}} o
 */
function paint(kind, { tile, value, anchor, zones, colors, clock: zc, band, extra }) {
  const z = zoneIndex(value, anchor, zones);
  const el = $(tile);
  if (el) {
    el.dataset.z = z >= 0 ? zones[z].key : '';
    el.style.setProperty('--zc', z >= 0 ? colors[z] : 'transparent');
  }
  const bar = $(`zb-${kind}`);
  zc.shares().forEach((s, i) => bar?.style.setProperty(`--s${i}`, s.toFixed(1)));
  // The caption under the zone bar names the zone and how long you've spent in it
  // "Z5 VO2 max, 0:36 so far": the time reads as time spent, never as time left (round 8 review)
  const inZone = z >= 0 && zc.ms[z] > 0 ? `, ${gone(zc.ms[z])} so far` : '';
  set(`zt-${kind}`, z >= 0 ? `now Z${z + 1} ${zones[z].name}${inZone}` : 'time in zones');
}

/**
 * Update zones once a second while riding.
 * @param {{live: object, snap: object, coach: object, now: number}} s
 */
export function renderZones({ live, snap, coach, now }) {
  const maxHr = coach.anchors.hr;
  const ftp = coach.anchors.power;
  if (!reserve || reserve.ftp !== ftp) reserve = new Reserve(ftp);
  const dt = ran(now, lastAt);
  lastAt = now;
  reserve.tick(live.watts, dt / 1000);
  const movedMs = Math.max(0, snap.movingMs - lastMoving);
  lastMoving = snap.movingMs;
  hrClock.add(zoneIndex(live.hr, maxHr, HR_ZONES), movedMs);
  powerClock.add(zoneIndex(live.watts, ftp, POWER_ZONES), movedMs);

  const band = [coach.low, coach.high];
  paint('hr', {
    tile: 'tile-hr', value: live.hr, anchor: maxHr, zones: HR_ZONES, colors: HR_COLORS,
    clock: hrClock, band: coach.mode === 'hr' ? band : null,
    extra: live.hr ? ` · now ${Math.round((live.hr / maxHr) * 100)}% of max HR` : '',
  });
  paint('power', {
    tile: 'tile-watts', value: live.watts, anchor: ftp, zones: POWER_ZONES, colors: ZONE_COLORS,
    clock: powerClock, band: coach.mode === 'power' ? band : null,
    extra: live.watts ? ` · now ${Math.round((live.watts / ftp) * 100)}% FTP` : '',
  });

  const pct = reserve.pct();
  const tank = $('tank');
  tank?.style.setProperty('--t', pct.toFixed(1));
  if (tank) tank.dataset.level = pct < 25 ? 'low' : pct < 60 ? 'mid' : 'full';
  if (tank) tank.dataset.draining = live.watts > ftp ? 'true' : 'false';
  set('m-reserve', `${Math.round(pct)}%`);
  set('m-hold', holdText(live.watts, ftp, reserve));
  const { tss, ifactor } = stress(snap.np, ftp, snap.movingMs);
  set('m-tss', tss === null ? NONE : Math.round(tss).toString());
  // the bar fills toward 100, an hour at FTP, so the number has a scale to sit on
  const bar = $('load-bar');
  if (bar) bar.style.setProperty('--l', String(Math.min(100, Math.max(0, Math.round(tss ?? 0)))));
  set('m-if', ifactor === null ? NONE : `${Math.round(ifactor * 100)}%`);
  set('m-vo2', gone(vo2Ms()));
  const vo2 = $('m-vo2');
  if (vo2) vo2.dataset.zero = vo2Ms() > 0 ? 'false' : 'true'; // grey until there is some, so 0:00 doesn't read as an alert
}
