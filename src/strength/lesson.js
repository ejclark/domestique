/**
 * A lift's lesson: how it is done, once, large, in the rest before it (or while the first lift is set up). After it, and in
 * every set, only the lift itself at its pace (Eric, Dec 25: the technique out of the way first, then "just the lift").
 *
 * The screens know a lesson only as parts that follow one another, so a drawn clip can take the place of the stills for one
 * lift at a time, here and nowhere else:
 *   { sec, parts: [{ sec, say, core, svg: (t) => string }] }   t: seconds into the part; core: kept when time is short
 */
import { stillsOf } from './teach.js';
import { teachingFor } from './teaching/index.js';
import { moveFor } from './technique.js';
import { cardSvg, cropBox } from './card.js';

/** One still, large: time to read five words and look. Our own number. */
export const STILL_SEC = 3.5;
/** Left over at the end of a rest for clean reps, seconds. */
export const REPS_AFTER_SEC = 12;

const drawn = new Map();
/** Every part of a lift's lesson, or null for a lift with none written. @param {string} ex */
function partsOf(ex) {
  if (!drawn.has(ex)) {
    const stills = stillsOf(ex);
    const move = moveFor(ex);
    const first = teachingFor(ex)?.first.say;
    const as = (s) => ({ mode: 'still', ring: s.on });
    const box = stills && move && cropBox(move, 'stills', stills.map((s) => [s.at, as(s)]));
    let pics = null;
    drawn.set(ex, box ? stills.map((s, n) => ({ sec: STILL_SEC, say: s.say, core: s.say === first, svg: () => (pics ??= stills.map((x) => cardSvg(move, x.at, { ...as(x), box })))[n] })) : null);
  }
  return drawn.get(ex);
}

const whole = (parts) => ({ sec: parts.reduce((t, p) => t + p.sec, 0), parts });

/**
 * The lesson there is time for. A lift taught less, or a rest too short for all of it, gets the one part that matters most; a
 * rest too short for that gets none, because the rest is never made longer for it.
 * @param {string} ex @param {{level?: number, room?: number}} [o] level: teach.js; room: seconds there are
 * @returns {{sec: number, parts: {sec: number, say: string, core: boolean, svg: (t: number) => string}[]}|null}
 */
export function lessonOf(ex, { level = 1, room = Infinity } = {}) {
  const parts = partsOf(ex);
  if (!parts) return null;
  const core = parts.filter((p) => p.core);
  const short = whole(core.length ? core : parts.slice(0, 1));
  const all = whole(parts);
  if (level === 1 && all.sec <= room) return all;
  return short.sec <= room ? short : null;
}

/** Where a lesson is after this many seconds: its part, and how far into it; null once it is over. */
export function partAt(lesson, sec) {
  let t = sec;
  for (const part of lesson?.parts ?? []) {
    if (t < part.sec) return { part, t };
    t -= part.sec;
  }
  return null;
}
