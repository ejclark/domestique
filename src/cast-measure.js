/**
 * How smoothly pictures followed each other on a TV, and what that means for the 3D lifter (cast-tv.html). Numbers and words only: no page, no clock.
 */

/** Slower than this on average, ms, and the workout page gives up its 3D lifter (strength/in3d.js SLOW_MS): 29 pictures a second. */
export const SLOW_MS = 1000 / 29;
/** A picture this late is one the eye catches, ms (strength/in3d.js LATE_MS). */
export const LATE_MS = 50;
/** Up to this many late pictures in a hundred still count as smooth. Our own pick for this test, no published number: about one hitch in three seconds at 30 a second. */
export const LATE_SHARE = 1;

/**
 * @param {number[]} at when each picture came up, ms, in order
 * @returns {{fps: number, longest: number, late: number, pictures: number}|null} pictures a second, the longest gap in ms, late ones in a hundred; null: too few to say
 */
export function smoothness(at) {
  if (at.length < 3) return null;
  const gaps = at.slice(1).map((t, i) => t - at[i]), whole = at.at(-1) - at[0];
  if (!(whole > 0)) return null;
  return { fps: (gaps.length * 1000) / whole, longest: Math.max(...gaps), late: (100 * gaps.filter((g) => g > LATE_MS).length) / gaps.length, pictures: at.length };
}

/** Smooth by the workout page's own rule. The recording has 30 pictures a second, so a hair under that isn't slow. @param {ReturnType<smoothness>} m */
export const smooth = (m) => Boolean(m) && 1000 / m.fps <= SLOW_MS && m.late <= LATE_SHARE;

/**
 * What the two runs come to, for someone across the room.
 * @param {{live: ReturnType<smoothness>, clip: ReturnType<smoothness>, no3d?: boolean, soft?: boolean}} seen no3d: the browser has no 3D at all; soft: it has, but the processor draws it
 * @returns {{head: string, use: 'live'|'clip'|'neither'}}
 */
export function verdict({ live, clip, no3d = false, soft = false }) {
  const film = smooth(clip), why = no3d ? 'This device has no 3D' : !live ? '3D didn’t start' : soft && !smooth(live) ? 'No graphics chip draws the 3D here' : '3D is too slow here';
  if (smooth(live)) return { head: '3D runs smoothly here', use: 'live' };
  return film ? { head: `${why}. The clip is smooth`, use: 'clip' } : { head: `${why}, and the clip ${clip ? 'stutters too' : 'didn’t play'}`, use: 'neither' };
}

/** The numbers as they stand on the TV. @param {ReturnType<smoothness>} m @param {number|null} ready ms until the first picture */
export const rows = (m, ready) => ({
  fps: m ? (m.fps < 9.95 ? m.fps.toFixed(1) : String(Math.round(m.fps))) : '–',
  longest: m ? `${Math.round(m.longest)} ms` : '–',
  late: m ? `${m.late > 0 && m.late < 1 ? 'under 1' : Math.round(m.late)} in 100` : '–',
  ready: ready == null ? '–' : `${(ready / 1000).toFixed(1)} s`,
});

/** What the device says it is: its kind, its Chrome. "CrKey" is Google's word for a Cast device. @param {string} ua */
export function deviceOf(ua) {
  const kind = /DeviceType\/([\w-]+)/.exec(ua)?.[1], cast = /CrKey(?:\/([\d.]+))?/.exec(ua), chrome = /Chrome\/(\d+)/.exec(ua)?.[1];
  return [cast ? `Cast device${kind ? `, ${kind}` : ''}${cast[1] ? `, firmware ${cast[1]}` : ''}` : 'Not a Cast device', chrome && `Chrome ${chrome}`].filter(Boolean).join(' · ');
}

/** Drawn by the processor, not a graphics chip? @param {string} card the graphics card's name */
export const isSoft = (card) => /swiftshader|llvmpipe|software/i.test(card);
