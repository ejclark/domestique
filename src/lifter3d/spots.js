/**
 * What the camera swings round to show, a lift: where in the rep he stops, the spot on his body, the angle, and what is
 * said there. One or two spots a lift, only where the main view hides something he must get right (technique-sheets,
 * `views`); one or two lines a spot, one thing a line, each with its own mark on the thing it names.
 *   when: 'top' or 'bottom' of the rep. seat: see swing.js. at, top and mark are worked out from the solved body and the gear,
 *   so they follow any build. top: what must stay in the picture above (the whole head, unless it is a close-up).
 *   mark(s, gear) -> { lines: [[a, b], ..], dots: [p, ..], label: p, side: 'left' | 'right' }: light drawn over the picture, in metres.
 */
import { SIDES, sign } from './rig.js';
import { add, sub, mul, unit } from './maths.js';

const mid = (...p) => [0, 1, 2].map((i) => p.reduce((a, v) => a + v[i], 0) / p.length);
const both = (s, name) => mid(s.joints.L[name], s.joints.R[name]);
/** A seat that holds everything from the floor to the top of his head. */
const whole = (s, more = 0.12) => ({ at: [s.joints.hips[0] - 0.08, s.joints.crown[1] / 2, 0], tall: s.joints.crown[1] + 2 * more });

/** Straight down from the outside of each shoulder to the floor beside the shoe: as wide up there as down here. */
const feetWide = (s) => {
  const out = 0.2, x = both(s, 'ankle')[0] - 0.1, lines = SIDES.map((d) => { const z = sign(d) * out; return [[x, s.joints[d].shoulder[1], z], [x, 0.01, z]]; });
  return { lines: [...lines, [[x, 0.01, -out], [x, 0.01, out]], [[x, s.joints.L.shoulder[1], -out], [x, s.joints.L.shoulder[1], out]]], dots: [], label: [x, 0.04, out + 0.08], side: 'right' };
};
/** From the inside of each knee to the weight that hangs between them. */
const betweenKnees = (s, gear) => {
  const low = gear.bell ? add(gear.bell.at, mul(unit(gear.bell.axis), -0.12)) : both(s, 'knee');
  return { lines: SIDES.map((d) => { const k = s.joints[d].knee, v = unit(sub(low, k)); return [add(k, mul(v, 0.075)), sub(low, mul(v, 0.08))]; }), dots: SIDES.map((d) => s.joints[d].knee), label: add(s.joints.L.knee, [0, 0.02, 0.09]), side: 'right' };
};
/** Under the top end of the weight, where the palms push up. */
const palmsUnder = (s, gear) => {
  const up = unit(gear.bell.axis), under = add(gear.bell.at, mul(up, 0.06));
  return { lines: [], arrows: SIDES.map((d) => { const p = add(under, [0, 0, sign(d) * 0.06]); return [sub(p, mul(up, 0.11)), sub(p, mul(up, 0.02))]; }), dots: [], label: add(under, [0, -0.03, 0.14]), side: 'right' };
};
/** Each hand straight above its elbow. */
const stacked = (s) => ({ lines: SIDES.map((d) => [s.joints[d].elbow, add(s.joints[d].wrist, [0, 0.03, 0])]), dots: SIDES.map((d) => s.joints[d].elbow), label: add(s.joints.L.elbow, [0, 0, 0.09]), side: 'right' });

export const SPOTS = {
  'db-bench': {
    main: { round: 38, up: 12 },
    spots: [{ when: 'bottom', seat: (s) => ({ at: mid(both(s, 'elbow'), s.joints.neck), round: 90, up: 20, tall: 0.95 }), say: [{ line: 'Hands straight above elbows', mark: stacked }] }],
  },
  'goblet-squat': {
    main: { round: 14, up: 5 },
    spots: [
      { when: 'top', close: true, seat: (s) => ({ at: add(both(s, 'wrist'), [0, 0.02, 0]), round: 60, up: 6, tall: 0.62 }), say: [{ line: 'Both palms under the top end', mark: palmsUnder }] },
      { when: 'bottom', seat: (s) => ({ ...whole(s), round: 76, up: 7 }), say: [{ line: 'Feet shoulder width', mark: feetWide }, { line: 'Weight between your knees', mark: betweenKnees }] },
    ],
  },
  'seated-ohp': {
    main: { round: 24, up: 6 },
    spots: [{ when: 'bottom', seat: (s) => ({ at: mid(both(s, 'elbow'), s.joints.crown), round: 82, up: 5, tall: 1.15 }), say: [{ line: 'Hands straight above elbows', mark: stacked }] }],
  },
};
