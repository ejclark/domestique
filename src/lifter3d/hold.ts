/**
 * The geometry to hold: the one line or angle a lift asks you to keep, drawn thin and dotted over the picture, one at a time
 * and only in the rest lesson (Eric, Dec 25: "it's mainly the angles that you're trying to uphold"; dotted lines, not a trail
 * behind the weight). The set itself stays clean. Every shape is worked out from the solved body, so it is where he really is.
 */
import { add, sub, mul, unit, mix, rad } from './maths.ts';

const mid = (a, b) => mul(add(a, b), 0.5);
/** A straight up-and-down line through where the weight goes, a little past both ends. words: see spots.ts. */
export const plumb = (high, low, words) => { const x = (high[0] + low[0]) / 2, z = (high[2] + low[2]) / 2; return { holds: [[[x, high[1] + 0.02, z], [x, low[1] - 0.16, z]]], label: [x, mix(low[1], high[1], 0.35), z], words }; };
/** A line through a point that is level in the room and drawn level too: it lies across the picture, so seeing it from a little above can't tilt it. */
export const levelAt = (middle, round, half, words?) => { const r = rad(round), v = [Math.cos(r) * half, 0, Math.sin(r) * half], ends = [sub(middle, v), add(middle, v)]; return { holds: [ends], label: ends[words ? 0 : 1], words }; };
/** An angle at a joint: two dotted arms and a faint slice between them. */
export const angle = (at, one, other, r = 0.23) => {
  const a = unit(one), b = unit(other), arc = Array.from({ length: 13 }, (_, i) => add(at, mul(unit(add(mul(a, 1 - i / 12), mul(b, i / 12))), r)));
  return { slice: [at, ...arc], holds: [[at, add(at, mul(a, r + 0.09))], [at, add(at, mul(b, r + 0.09))]] };
};

/** Where the dumbbell or the bar is held, middle of both hands when there are two. */
const weight = (s, gear) => gear.bell?.at ?? mid(s.grip.L.at, s.grip.R.at);
const BOTTOM = { rep: 'last', part: 'bottom' }, DOWN = { rep: 'first', part: 'down' };
/** What is drawn in the main view while he moves: goes = the whole rep at both ends, { start, far, gear: { start, far } }; round: the main view's (swing.ts). */
const straightDown = { ...DOWN, line: 'Weight straight down', mark: (goes) => { const [high, low] = [weight(goes.start, goes.gear.start), weight(goes.far, goes.gear.far)].sort((a, b) => b[1] - a[1]); return plumb(high, low, [-0.72, -0.05]); } };
const thighsLevel = { ...BOTTOM, line: 'Thighs level', mark: ({ far }, round?) => { const { hip, knee } = far.joints.L; return levelAt(mid(hip, knee), round, 0.36, [-0.4, -0.05]); } };

/**
 * What to hold, a lift. keep: the line or the angle, in words. measure and at: the check on its technique sheet that says so
 * (the number is read from there, never typed here; `ours` or no sheet: no number). show: drawn in the lesson's main view.
 * A lift whose angle can't be seen in the main view has it at its camera pause instead (spots.ts).
 */
export const HOLD = {
  'db-bench': { keep: 'the angle between ribs and upper arm; both weights on one line beside the chest', measure: 'armToTorso' },
  'floor-press': { keep: 'the angle between ribs and upper arm' },
  'incline-press': { keep: 'the angle between ribs and upper arm', measure: 'armToTorso' },
  'close-press': { keep: 'the angle between ribs and upper arm', measure: 'armToTorso' },
  'cs-row': { keep: 'the angle between ribs and upper arm', measure: 'armToTorso' },
  'goblet-squat': { keep: 'the weight goes straight up and down; thighs level at the bottom', measure: 'thighOverLevel', show: [straightDown, thighsLevel] },
  'bodyweight-squat': { keep: 'thighs level at the bottom', measure: 'thighOverLevel', show: [thighsLevel] },
  'split-squat': { keep: 'front thigh level at the bottom', measure: 'thighOverLevel' },
  'reverse-lunge': { keep: 'front thigh level at the bottom', measure: 'thighOverLevel' },
  'rfe-split-squat': { keep: 'front thigh level at the bottom', measure: 'thighOverLevel' },
  'rfe-1half': { keep: 'front thigh level at the bottom', measure: 'thighOverLevel' },
  rdl: { keep: 'one straight line from hips to head', measure: 'backBend' },
  'ez-rdl': { keep: 'one straight line from hips to head', measure: 'backBend' },
  'sl-rdl': { keep: 'one straight line from hips to head', measure: 'backBend' },
  row: { keep: 'the lean of the trunk', measure: 'torsoLean' },
  'ez-row': { keep: 'the lean of the trunk', measure: 'torsoLean' },
  'band-row': { keep: 'the trunk upright', measure: 'torsoLean' },
  curl: { keep: 'the upper arm hanging straight down', measure: 'armOffHang' },
  'ez-curl': { keep: 'the upper arm hanging straight down', measure: 'armOffHang' },
  'hammer-curl': { keep: 'the upper arm hanging straight down', measure: 'armOffHang' },
  'incline-curl': { keep: 'the upper arm hanging straight down', measure: 'armOffHang' },
  kickback: { keep: 'the upper arm along the trunk', measure: 'armToTorso' },
  triceps: { keep: 'the upper arm straight up', measure: 'armOffHang' },
  'lateral-raise': { keep: 'arms level with the shoulders at the top', measure: 'armToTorso' },
  'rear-delt-fly': { keep: 'arms straight out from the shoulders', measure: 'armToTorso' },
  'face-pull': { keep: 'upper arms straight out from the shoulders', measure: 'armToTorso' },
  'band-pull-apart': { keep: 'arms long, in one line across', measure: 'elbowBend' },
  ohp: { keep: 'forearms upright, hands over elbows' },
  'seated-ohp': { keep: 'forearms upright, hands over elbows' },
  'db-hip-thrust': { keep: 'one straight line from shoulders to knees at the top', measure: 'hipBend' },
  'dead-bug': { keep: 'the thigh that waits, straight up', measure: 'hipBend' },
  'reverse-crunch': { keep: 'the bend at the knees', measure: 'kneeBend' },
  'leg-curl': { keep: 'hips flat on the pad', measure: 'hipBend' },
  'leg-extension': { keep: 'the thigh level on the seat', measure: 'thighOverLevel' },
  'calf-raise': { keep: 'the knee straight', measure: 'kneeBend' },
  'calf-raise-bw': { keep: 'the knee straight', measure: 'kneeBend' },
  'db-squat': { keep: 'thighs level at the bottom', show: [thighsLevel] },
  // written for the lifts the motion job is adding, so they have it the day they land
  'band-curl': { keep: 'the upper arm hanging straight down', measure: 'armOffHang' },
  'ez-reverse-curl': { keep: 'the upper arm hanging straight down', measure: 'armOffHang' },
  'preacher-curl': { keep: 'the upper arm flat along the pad' },
  'skull-crusher': { keep: 'the upper arm still while the elbow bends' },
  'band-lateral-raise': { keep: 'arms level with the shoulders at the top', measure: 'armToTorso' },
  'lean-lateral-raise': { keep: 'the lean, and the arm level with the shoulder at the top' },
  'ez-floor-press': { keep: 'the angle between ribs and upper arm' },
  'ez-ohp': { keep: 'forearms upright, hands over elbows' },
  'pull-up': { keep: 'the body still under the bar, no swing', measure: 'torsoSway' },
  'chin-up': { keep: 'the body still under the bar, no swing', measure: 'torsoSway' },
  'push-up': { keep: 'one straight line from heels to head' },
  'glute-bridge': { keep: 'one straight line from shoulders to knees at the top', measure: 'hipBend' },
  'ez-hip-thrust': { keep: 'one straight line from shoulders to knees at the top', measure: 'hipBend' },
};
/** Seconds of the lift during which a line is up: down to the far end of the first rep, or round the far end of the last one. */
export function holdTime({ rep: which, part }, { rep, far, reps }) {
  const start = which === 'last' ? (reps - 1) * rep : 0; return part === 'down' ? { from: start, to: start + far } : { from: start + far - 1.3, to: start + far + 0.9 };
}
/** The range on a sheet for what is held, if a source gives it: { aim, min, max } or null. */
export function sourcedRange(id, sheet) {
  const m = HOLD[id]?.measure, c = m && sheet?.checks.find((x) => x.measure === m && !(typeof x.at === 'string') && x.backing !== 'ours' && x.src.length); return c ? { aim: c.aim, min: c.min, max: c.max, at: c.at } : null;
}
