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
 * going to exhaustion says so, one of 21 trained men saw no loss of range (docs/strength.md). Curl: twelve people curling until they were
 * tired moved more at the shoulder (arXiv 2402.11421), so "Only your forearms move" is one of its three. The other last ones are our own judgement.
 * Never one that nobody has shown them: the first is a step of the rest before the lift, and the rest before a later set shows that set's own (../lifter3d/rounds.js).
 * No spot: the chalk beside him shows that one already (../lifter3d/drawn.js), in the first two reps, so the words light there with it and no second mark is drawn.
 */
export const SET_CUES = {
  'bodyweight-squat': [
    { say: 'Heels down', from: 'Heels stay on the floor', spot: 'heel' },
    { say: 'Knees over your toes', from: 'Knees over your toes', spot: 'knee' },
    { say: 'Thighs level', from: 'Thighs level with the floor', spot: 'thigh' },
  ],
  /* Not "Wrist over elbow": from high over his feet one hides the other. Not "Beside mid-chest": in the picture the weights come down a little lower than that. */
  'db-bench': [
    { say: 'Shoulders back and down', from: 'Shoulders back and down', spot: 'blades' },
    { say: 'Feet flat', from: 'Feet flat', spot: 'foot' },
    { say: 'Elbows halfway out', from: 'Elbows halfway out', spot: 'elbow' },
  ],
  'incline-press': [
    { say: 'Shoulders back and down', from: 'Shoulders back and down', spot: 'blades' },
    { say: 'Wrist over elbow', from: 'Wrist over elbow', spot: 'forearm' },
    { say: 'Elbows halfway out', from: 'Elbows halfway out', spot: 'elbow' },
  ],
  row: [
    { say: 'Back flat', from: 'Back flat as the bench', spot: 'back' },
    { say: 'Elbow to back pocket', from: 'Elbow to your back pocket', spot: null },
    { say: 'Chest faces the floor', from: 'Chest faces the floor', spot: 'shoulders' },
  ],
  curl: [
    { say: 'Only your forearms move', from: 'Only your forearms move', spot: 'arm' },
    { say: 'Wrists straight', from: 'Wrists straight', spot: 'forearm' },
    { say: 'Body still', from: 'Body still', spot: 'trunk' },
  ],
};

/** @param {{ex: string, kind: string, set: number, of: number}} step */
export function setCueOf({ ex, kind, set, of }) {
  const all = SET_CUES[ex];
  if (!all || kind !== 'work') return null;
  return set === of && of > 1 ? all.at(-1) : all[(set - 1) % (all.length - 1)];
}

/**
 * The reps the cue lights in, counted from 1: never the first, which is for finding the pace, and never the very last. @param {number} level teach.js: 1 new, 2 learning, 3 known
 * begin: the first rep it may have: 4 on a lift the camera watches from the side for two reps and then goes round (spots.js OPENS), when the picture stands still again.
 */
export function repsWith({ reps, set, of }, level = 1, begin = 2) {
  const last = set === of && of > 1, first = Math.min(begin, reps - 2);
  const want = level >= 3 ? [] : level === 2 ? [last ? reps - 2 : first] : last ? [first, Math.max(first, reps - 4), reps - 2] : [first, first + 1, Math.max(first, reps - 3)];
  return [...new Set(want)].filter((r) => r >= 2 && r < reps).sort((a, b) => a - b);
}

/** Seconds: from the start of the rep until the words come up; how long before the far end the ring begins to close, and takes to; how long after he turns back it stays, and takes to go. */
export const TIMES = { words: 0.35, before: 0.6, close: 0.45, stay: 0.1, leave: 0.5 };
/** The stop at each end of a rep, seconds (count.js). */
const HOLD = 0.5;

/**
 * @param {object} step @param {{state: string, reps?: number, at: number}|null} v count.js view() @param {{down: number, up: number}} tempo @param {{level?: number, starts?: string, begin?: number}} [o]
 * @returns {{cue: object, land: number, power: number}|null} land: how far the ring has closed on the spot, 0..1; power: 1 lit .. 0 gone
 */
export function cueNow(step, v, tempo, { level = 1, starts = 'top', begin = 2 } = {}) {
  const cue = setCueOf(step);
  if (!cue || v?.state !== 'follow') return null;
  // a lift that starts with the pull is at its far end after one second: there the words come up in the stop before the rep, once the number has been read
  const whole = tempo.down + tempo.up + 2 * HOLD, early = v.at > whole - 0.1, t = early ? v.at - whole : v.at, rep = Math.floor(v.reps + 1e-9) + 1 + (early ? 1 : 0), from = starts === 'bottom' ? -0.1 : TIMES.words;
  if (!repsWith(step, level, cue.spot ? begin : 2).includes(rep)) return null;
  const out = starts === 'bottom' ? tempo.up : tempo.down, land = out - TIMES.before + (starts === 'bottom' ? 0.15 : 0), end = out + HOLD + TIMES.stay + (starts === 'bottom' ? 0.4 : 0);
  if (t < from || t >= end + TIMES.leave) return null;
  return { cue, land: ease((t - land) / TIMES.close), power: ease((t - from) / 0.25) * (1 - ease((t - end) / TIMES.leave)) };
}

/**
 * What is drawn on him of a cue: a ring that closes on the spot, then the line in its place, whole at once. It never grows: on its way down the knee's line hung beside his ankle and
 * said something else than the words. And it goes before the words do, as he leaves the far end, since what it shows is true only there.
 * @param {{land: number, power: number}} now @returns {{ring: number, line: number}} how strong each is, 0..1
 */
export const markOf = ({ land, power }) => { const line = Math.max(0, (land - 0.7) / 0.3); return { ring: Math.min(1, land * 3) * (1 - line) * power, line: line * Math.max(0, power * 3 - 2) }; };
