/**
 * Where on him a set's one cue is (../strength/set-cues.js), in the set's own view: the camera holds still in a set, so every spot is one that shows from there.
 * at(s): the point the light comes to, or a list of them; line(s): what it draws there, a short line of points on the thing the words name, or a list of lines. s: him as he is in the picture now. Metres.
 */
import { add, mul, rad, sub, unit } from './maths.js';
import { sign } from './rig.js';
import { facingOf } from './spots.js';

const j = (s, d, name) => s.joints[d][name];
/** How far his toes are turned out in the squats, degrees (lifts/bodyweight-squat.js TOES). */
const OUT = 16;
/** On the floor by a shoe, this far along it from under the ankle and this far to its outside; 0: under the middle of it. */
const sole = (s, d, along, aside = 0, turned = OUT) => {
  const { ahead, left } = facingOf(s), out = mul(left, sign(d) * Math.sign(left[2])), [c, n] = [Math.cos(rad(turned)), Math.sin(rad(turned))];
  const p = add(j(s, d, 'ankle'), add(mul(add(mul(ahead, c), mul(out, n)), along), mul(add(mul(ahead, -n), mul(out, c)), aside)));
  return [p[0], 0.004, p[2]];
};
/** The set's view goes round him this far from his front (spots.js). A mark that lies level in the picture runs across it on the floor, a little nearer than the shoe, so it is under it and not on it. */
const VIEW = 38;
const under = (s, p, [from, to], nearer) => {
  const { ahead, left } = facingOf(s), [c, n] = [Math.cos(rad(VIEW)), Math.sin(rad(VIEW))], across = add(mul(ahead, -c), mul(left, n)), front = add(mul(ahead, n), mul(left, c));
  return [from, to].map((m) => add(p, add(mul(across, m), mul(front, nearer))));
};

const BOTH = ['R', 'L'];
const mid = (p, q, u) => add(mul(p, 1 - u), mul(q, u));
const PRESS = {
  chest: { at: (s) => mid(s.grip.R.at, s.grip.L.at, 0.5), line: (s) => [mid(s.grip.R.at, s.grip.L.at, 0.34), mid(s.grip.R.at, s.grip.L.at, 0.66)] }, // on his chest only: from weight to weight it was a barbell
  forearm: { at: (s) => j(s, 'R', 'elbow'), line: (s) => [j(s, 'R', 'elbow'), j(s, 'R', 'wrist')] },
  /** The way both shoulders go, away from his ears: an arrow each. A line from one to the other was a bar lying on him. */
  blades: { at: (s) => BOTH.map((d) => j(s, d, 'shoulder')), line: (s) => BOTH.flatMap((d) => {
    const from = j(s, d, 'shoulder'), down = unit(sub(s.joints.hips, s.joints.neck)), across = unit(sub(j(s, d === 'R' ? 'L' : 'R', 'shoulder'), from)), to = add(from, mul(down, 0.07)), wing = (m) => add(to, add(mul(down, -0.035), mul(across, m)));
    return [[add(from, mul(down, -0.05)), to], [wing(-0.032), to, wing(0.032)]]; // short: down to his weights it said to lower them
  }) },
  /** On the floor round both shoes: the whole sole is on it. A line beside one of them said nothing. */
  foot: { at: (s) => BOTH.map((d) => sole(s, d, 0.1)), line: (s) => BOTH.map((d) => Array.from({ length: 25 }, (_, i) => { const a = (i / 24) * 2 * Math.PI; return sole(s, d, 0.1 + 0.135 * Math.cos(a), 0.068 * Math.sin(a), 0); })) },
  /** Both arms: together they show how far out, and one alone was a stick. */
  elbow: { at: (s) => BOTH.map((d) => j(s, d, 'elbow')), line: (s) => BOTH.map((d) => [j(s, d, 'shoulder'), j(s, d, 'elbow')]) },
};
/**
 * The squat is seen from the front of his left. Heels: the far foot, which shows from the side, so the mark lies flat right under its heel; the near one points at the camera, and
 * there it looked like a stick lying beside the shoe. Knees: the near one, down to the top of the toes of the same foot, with the toes left in sight. Thighs: they open a little, so
 * only the far one looks level from there. Its line stops short of his hip, which is behind the near knee: all the way, it read as going from knee to knee;
 * and the ring closes on the middle of it, since on the knee it said knee.
 */
export const SET_SPOTS = {
  'bodyweight-squat': {
    heel: { at: (s) => add(sole(s, 'R', -0.05, -0.03), [0, 0.035, 0]), line: (s) => under(s, sole(s, 'R', -0.04, -0.05), [-0.1, 0.004], 0.03) },
    knee: { at: (s) => j(s, 'L', 'knee'), line: (s) => [j(s, 'L', 'knee'), add(sole(s, 'L', 0.185), [0, 0.056, 0])] },
    thigh: { at: (s) => add(mul(j(s, 'R', 'knee'), 0.71), mul(j(s, 'R', 'hip'), 0.29)), line: (s) => [j(s, 'R', 'knee'), add(mul(j(s, 'R', 'knee'), 0.42), mul(j(s, 'R', 'hip'), 0.58))] },
  },
  /* Seen from high over his feet, his head at the top (Eric's rule for a press). The line between the weights crosses the part of his chest they should be beside; on the flat bench they are lower than that in the picture, so it has no such cue. */
  'db-bench': PRESS, 'incline-press': PRESS,
  /* From behind his working side. The pull's way and how high the elbow goes are in chalk already (drawn.js), so neither is drawn here. */
  row: {
    back: { at: (s) => add(mid(s.joints.hips, s.joints.neck, 0.5), [0, 0.13, 0]), line: (s) => [add(s.joints.hips, [0, 0.13, 0]), add(s.joints.neck, [0, 0.09, 0])] },
    shoulders: { at: (s) => mid(j(s, 'L', 'shoulder'), j(s, 'R', 'shoulder'), 0.5), line: (s) => ['R', 'L'].map((d) => add(j(s, d, 'shoulder'), [0, 0.06, 0])) },
  },
  /* From the front of his left, level with him: that arm is the near one. */
  curl: {
    forearm: { at: (s) => j(s, 'L', 'wrist'), line: (s) => [j(s, 'L', 'elbow'), s.grip.L.at] },
    trunk: { at: (s) => add(mid(s.joints.hips, s.joints.neck, 0.42), [-0.1, 0, 0]), line: (s) => [0.16, 0.66].map((u) => add(mid(s.joints.hips, s.joints.neck, u), [-0.1, 0, 0])) }, // the middle of him only: under the weights, over the waistband
    arm: { at: (s) => j(s, 'L', 'elbow'), line: (s) => [j(s, 'R', 'elbow'), j(s, 'L', 'elbow')] }, // his upper arm is behind the forearm from here, and a line on it is the one for the wrist
  },
};
