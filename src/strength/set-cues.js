/**
 * Technique inside the reps (Eric, Dec 26: "weaving technique into the lift reps", without a coach that talks all the time). One cue a set, on the screen only,
 * lit at the moment of the rep it is about. It reminds and never judges: nobody sees how they move, so no "good" and no "your heels came up".
 *
 *   SET_CUES        a lift's cues in the order of its sets, the last one for the last set: the thing that goes first when they are tired
 *   setCueOf(step)  the one for this set, or null
 *   repsWith(...)   the reps it lights in: twice early, once late; in the last set once early, twice late. A lift they are getting to know: once. A known one: never
 *   cueNow(...)     how lit it is right now, null for not at all
 *
 * The number changes as a rep ends, half a second before the next begins. The cue comes up after that and is gone before the next change, so there is only ever one
 * thing that changes on the screen. Between its moments it stands where it always does, quiet. Pure: set-ring.js draws it, ../lifter3d/set-spots.js knows where on him it is.
 */
const clamp = (v) => Math.max(0, Math.min(1, v)), ease = (v) => { const x = clamp(v); return x * x * (3 - 2 * x); };

/**
 * say: two to four words, taken from the lift's checked cues, never written here (a test holds them to it): `from` is the whole line, as the rest's list has it;
 * spot: where on him (set-spots.js). Bodyweight squat, the last set: people cut the depth short when they are worn out. Our own judgement: a study of six people
 * going to exhaustion says so, one of 21 trained men saw no loss of range (docs/strength.md).
 */
export const SET_CUES = {
  'bodyweight-squat': [
    { say: 'Heels down', from: 'Heels stay on the floor', spot: 'heel' },
    { say: 'Knees over your toes', from: 'Knees over your toes', spot: 'knee' },
    { say: 'Thighs level', from: 'Thighs level with the floor', spot: 'thigh' },
  ],
};

/** @param {{ex: string, kind: string, set: number, of: number}} step */
export function setCueOf({ ex, kind, set, of }) {
  const all = SET_CUES[ex];
  if (!all || kind !== 'work') return null;
  return set === of && of > 1 ? all.at(-1) : all[(set - 1) % (all.length - 1)];
}

/** The reps the cue lights in, counted from 1: never the first, which is for finding the pace, and never the very last. @param {number} level teach.js: 1 new, 2 learning, 3 known */
export function repsWith({ reps, set, of }, level = 1) {
  const last = set === of && of > 1;
  const want = level >= 3 ? [] : level === 2 ? [last ? reps - 2 : 2] : last ? [2, reps - 4, reps - 2] : [2, 3, reps - 3];
  return [...new Set(want)].filter((r) => r >= 2 && r < reps).sort((a, b) => a - b);
}

/** Seconds: from the start of the rep until the words come up; how long before the far end the ring begins to close, and takes to; how long after he turns back it stays, and takes to go. */
export const TIMES = { words: 0.35, before: 0.6, close: 0.45, stay: 0.1, leave: 0.5 };
/** The stop at each end of a rep, seconds (count.js). */
const HOLD = 0.5;

/**
 * @param {object} step @param {{state: string, reps?: number, at: number}|null} v count.js view() @param {{down: number, up: number}} tempo @param {{level?: number, starts?: string}} [o]
 * @returns {{cue: object, land: number, power: number}|null} land: how far the ring has closed on the spot, 0..1; power: 1 lit .. 0 gone
 */
export function cueNow(step, v, tempo, { level = 1, starts = 'top' } = {}) {
  const cue = setCueOf(step);
  if (!cue || v?.state !== 'follow' || !repsWith(step, level).includes(Math.floor(v.reps + 1e-9) + 1)) return null;
  const out = starts === 'bottom' ? tempo.up : tempo.down, land = out - TIMES.before, end = out + HOLD + TIMES.stay, t = v.at;
  if (t < TIMES.words || t >= end + TIMES.leave) return null;
  return { cue, land: ease((t - land) / TIMES.close), power: ease((t - TIMES.words) / 0.25) * (1 - ease((t - end) / TIMES.leave)) };
}

/**
 * What is drawn on him of a cue: a ring that closes on the spot, then the line, whole at once. It never grows: on its way down the knee's line hung beside his ankle and said
 * something else than the words. And it goes before the words do, as he leaves the bottom, since the knee is over the toes only there.
 * @param {{land: number, power: number}} now @returns {{ring: number, line: number}} how strong each is, 0..1
 */
export const markOf = ({ land, power }) => ({ ring: Math.sin(Math.PI * land) * power, line: Math.max(0, (land - 0.7) / 0.3) * Math.max(0, power * 3 - 2) });
