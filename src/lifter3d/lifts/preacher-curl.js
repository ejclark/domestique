/** Preacher curl, EZ bar, sitting at a sloped pad: both upper arms lie on it and never leave it; only the forearms move, slowest near the bottom. */
import { onBar, ezBar, forearmOut } from './family-arms.js';
import { legTo, flat, swung } from './kit.js';
import { facing, SIDES } from '../rig.js';
import { mix } from '../maths.js';

const AHEAD = 47, PAD = { from: [-0.411, 0.814], to: [-0.594, 0.666], wide: 0.6, post: -0.5 };
const SEAT = { bones: /root|pelvis|spine05|upperleg01/, from: [0, 0.424, 0], up: [0, 1, 0], inside: (p) => p[0] > -0.34 && Math.abs(p[2]) < 0.14, sunk: 0.012 };
export default {
  id: 'preacher-curl', starts: 'bottom', still: ['feet', 'hips', 'elbows'], elbowMost: 0.02, once: true,
  beat: { down: 2.6, turn: 0.3, up: 1.4, top: 0.25 },
  bench: { incline: 0, seat: 0 }, rest: [SEAT], kg: 12, gear: [ezBar(), { kind: 'slope', ...PAD }], muscles: ['biceps'],
  work: forearmOut,
  wrong: 'His elbows lift off the pad.',
  pose(k, { push, body, wrong = 0 }) {
    const up = AHEAD + 24 * wrong * k, a = up + mix(8, 113, k);
    return onBar(body.rig, {
      hips: [-0.187, 0.54, 0], pelvis: facing(-9), chest: facing(-11.5 + 0.8 * push), head: facing(-6 + push), blades: { back: -16, up: 2 },
      legs: Object.fromEntries(SIDES.map((s) => [s, legTo(s, flat(s, -0.6, 0.2, 14), { up: 0.5, apart: 0.25 })])),
    }, { upper: (s) => swung(s, up, 1), fore: swung('L', a, 0), flex: swung('L', a + 90, 0), cock: 8 });
  },
  camera: {},
  sourced: [
    'upper arms flat on a pad that slopes about 50 degrees, armpits snug, body still (curl-angle-study, arm-behind-vs-front, ace-pad-curl, nsca-lifts)',
    'stops at a soft bend at the bottom, never locked, and before the forearms are upright at the top (biceps-tear-video, preacher-tear-case, ace-pad-curl, curl-angle-study)',
  ],
  ours: [
    'both fists sit on the outer bends, 41 cm apart, thumbs a little higher; the bar stays one straight line',
    'the way down takes 2.6 seconds: near the bottom is where the tendon is loaded most',
  ],
};
