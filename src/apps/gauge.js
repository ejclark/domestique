/**
 * The bike coach's picture on the front door: the ride's own gauge (cluster-draw.js), playing a few moments of a made-up
 * ride. Its numbers are left out: all eight simulated visitors who saw watts and zone names on the sketch called them the
 * most confusing thing there (Dec 22), so the needle, the arc and three plain words say it.
 */
import { gaugeFan } from '../cluster-draw.js';
import { POWER_ZONES, zoneIndex } from '../zones.js';

const FTP = 200;
const BAND = { lo: 212, hi: 240 };
/** Watts of a made-up rider, and what the coach would have you do. */
export const MOMENTS = [[226, 'Right on it'], [264, 'Ease off a little'], [232, 'Right on it'], [178, 'Push a little']];
const zoneOf = (w) => zoneIndex(w, FTP, POWER_ZONES);

/** One moment as an SVG. @param {number} [i] which of MOMENTS */
export function gaugeSvg(i = 0) {
  const [value, words] = MOMENTS[i % MOMENTS.length];
  const on = value >= BAND.lo && value <= BAND.hi;
  const m = { kind: 'power', value, ftp: FTP, zone: zoneOf(value), aim: zoneOf((BAND.lo + BAND.hi) / 2), band: BAND, ask: { state: on ? 'on' : 'over' } };
  return `<svg class="cl ap-gauge" data-on="${on}" viewBox="0 0 412 190" role="img" aria-label="The coach's gauge: a needle for how hard you push, a bright arc for where to be">${gaugeFan(m)}<text class="ap-what" x="206" y="112" text-anchor="middle">How hard you push</text><text class="ap-word" x="206" y="150" text-anchor="middle">${words}</text></svg>`;
}
