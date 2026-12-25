/**
 * What the camera swings round to show, a lift: where in the rep he stops, the spot on his body, the angle, and what is
 * said there. One or two spots a lift, only where the main view hides something he must get right (technique-sheets,
 * `views`); one or two lines a spot, one thing a line, each with its own mark on the thing it names.
 *   when: 'top' or 'bottom' of the rep. seat: see swing.js. seat and mark are worked out from the solved body and the gear,
 *   so they follow any build. The angle is chosen by the one thing the main view hides (Eric). A wide picture keeps his whole head.
 *   mark(s, gear) -> { lines, dashes, arrows: [[a, b], ..], slices: [[p, ..], ..], dots: [p, ..], label: p, side: 'left' | 'right', words: [across, down] }: light drawn over the picture, in metres;
 *   words: where the line goes, from the label point, in shares of the picture's height, when beside it there is no room.
 */
import { SIDES, sign } from './rig.js';
import { add, sub, mul, unit } from './maths.js';

const mid = (...p) => [0, 1, 2].map((i) => p.reduce((a, v) => a + v[i], 0) / p.length);
const both = (s, name) => mid(s.joints.L[name], s.joints.R[name]);
/** A seat that holds everything from the floor to the top of his head. */
const whole = (s, more = 0.12) => ({ at: [s.joints.hips[0] - 0.08, s.joints.crown[1] / 2, 0], tall: s.joints.crown[1] + 2 * more, slide: 0.36 });

/** A seat close on his hands: chest, hands and weight fill the picture, cut across the throat, never at the chin (Eric: the zoom is for the hands). */
const hands = (s) => { const top = s.joints.neck[1] + 0.02, low = Math.min(...SIDES.map((d) => s.joints[d].elbow[1])) - 0.05; return { at: [both(s, 'wrist')[0], (top + low) / 2, 0], tall: top - low, slide: 0.13 }; };

/** Straight down from the outside of each shoulder to the middle of the foot, and the same width marked on the floor. */
const feetWide = (s) => {
  const x = both(s, 'ankle')[0] - 0.12, z = Math.abs(s.joints.L.ankle[2]), top = s.joints.L.shoulder[1] - 0.02;
  return { dashes: SIDES.map((d) => [[x, top, sign(d) * z], [x, 0.02, sign(d) * z]]), arrows: SIDES.map((d) => [[x - 0.12, 0.01, 0], [x - 0.12, 0.01, sign(d) * (z - 0.03)]]), dots: SIDES.map((d) => [x, top, sign(d) * z]), label: [x - 0.12, 0.01, z], side: 'right' };
};
/** From the inside of each knee to the weight that hangs between them. */
const betweenKnees = (s, gear) => {
  const low = gear.bell ? add(gear.bell.at, mul(unit(gear.bell.axis), -0.12)) : both(s, 'knee');
  return { lines: SIDES.map((d) => { const k = s.joints[d].knee, v = unit(sub(low, k)); return [add(k, mul(v, 0.075)), sub(low, mul(v, 0.08))]; }), dots: SIDES.map((d) => s.joints[d].knee), label: s.joints.L.knee, side: 'right' };
};
/** Under the top end of the weight, where the palms push up. */
const palmsUnder = (s, gear) => {
  const up = unit(gear.bell.axis), under = add(gear.bell.at, mul(up, 0.06));
  return { lines: [], arrows: SIDES.map((d) => { const p = add(under, [0, 0, sign(d) * 0.06]); return [sub(p, mul(up, 0.11)), sub(p, mul(up, 0.02))]; }), dots: [], label: add(under, [0, -0.06, 0.07]), side: 'right' };
};
/** Each hand straight above its elbow. */
const stacked = (s) => ({ lines: SIDES.map((d) => [s.joints[d].elbow, add(s.joints[d].wrist, [0, 0.03, 0])]), dots: SIDES.map((d) => s.joints[d].elbow), label: add(s.joints.L.elbow, [0, 0, 0.09]), side: 'right' });

/** The angle between his ribs and each upper arm, as a slice of light. */
const elbowAngle = (s) => {
  const ribs = unit(sub(s.joints.hips, s.joints.neck)), slices = SIDES.map((d) => { const S = s.joints[d].shoulder, arm = unit(sub(s.joints[d].elbow, s.joints[d].shoulder)); return [S, ...Array.from({ length: 13 }, (_, i) => add(S, mul(unit(add(mul(ribs, 1 - i / 12), mul(arm, i / 12))), 0.23)))]; });
  return { slices, dots: SIDES.map((d) => s.joints[d].elbow), label: s.joints.R.elbow, side: 'right' };
};
/** A line across the chest from one weight to the other. */
const beside = (s) => { const y = both(s, 'shoulder')[1] + 0.16, [l, r] = [s.grip.L.at, s.grip.R.at]; return { dashes: [[[l[0], y, l[2] - 0.17], [r[0], y, r[2] + 0.17]]], dots: [], label: [r[0] + 0.03, r[1], r[2] - 0.12], words: [-0.12, 0.13] }; };

export const SPOTS = {
  'db-bench': {
    main: { round: 38, up: 12 },
    // from above his head: the side view can't show how far the elbows are out, nor where across the chest the weights come down
    spots: [{ when: 'bottom', seat: (s) => ({ at: add(both(s, 'shoulder'), [-0.1, -0.02, 0]), round: -90, up: 87, tall: 1.27, slide: 0.36 }), say: [{ line: 'Elbows halfway out', mark: elbowAngle }, { line: 'Weights beside your chest', mark: beside }] }],
  },
  'goblet-squat': {
    main: { round: 14, up: 5 },
    spots: [
      { when: 'top', seat: (s) => ({ ...hands(s), round: 62, up: -2 }), say: [{ line: 'Both palms under the top end', mark: palmsUnder }] },
      { when: 'bottom', seat: (s) => ({ ...whole(s), round: 76, up: 7 }), say: [{ line: 'Feet shoulder width', mark: feetWide }, { line: 'Weight between your knees', mark: betweenKnees }] },
    ],
  },
  'seated-ohp': {
    main: { round: 24, up: 6 },
    spots: [{ when: 'bottom', seat: (s) => ({ at: mid(both(s, 'elbow'), s.joints.crown), round: 76, up: 5, tall: 1.2, slide: 0.34 }), say: [{ line: 'Hands straight above elbows', mark: stacked }] }],
  },
};
