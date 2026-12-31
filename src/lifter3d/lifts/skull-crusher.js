/** EZ-bar skull crusher, lying: upper arms tipped a little toward the head and still, the bar goes down past the top of the head and back. */
import { onBar, ezBar, GRIPS } from './family-arms.js';
import { mix, clamp, rad } from '../maths.js';
import { facing, sign } from '../rig.js';
import { footing, lyingOn, breath } from './family-presses.js';

export default {
  id: 'skull-crusher', starts: 'top', still: ['feet', 'hips', 'elbows'], elbowMost: 0.035,
  beat: { down: 2.3, turn: 0.2, up: 1.35, top: 0.45 },
  bench: { incline: 0, seat: 0 }, kg: 12, gear: [ezBar(GRIPS.inner)], muscles: ['triceps'],
  rest: lyingOn(), once: true,
  wrong: 'The bar comes down to his face.',
  /** The forearms' own weight arm. */
  work: (s) => { const j = s.joints.L; return clamp((j.wrist[0] - j.elbow[0]) / 0.262); },
  pose(k, { push, body, wrong = 0 }) {
    // the upper arms give a few degrees toward the head as the weight goes back, and come up again with it
    const b = breath(k, push), tilt = mix(9, 14, k) - 32 * wrong * k, a = rad(tilt + mix(3, 100, k)), t = rad(tilt), out = 0.05;
    return onBar(body.rig, {
      hips: [0.1, 0.53, 0], pelvis: facing(84), chest: facing(92.5 - 1.2 * b), head: facing(97), blades: { back: 8 - 3 * k, up: 2 + 4 * k }, legs: footing(-0.36, 0.24),
    }, { upper: (s) => [Math.sin(t), Math.cos(t), -sign(s) * out], fore: [Math.sin(a), Math.cos(a)], flex: [Math.cos(a), -Math.sin(a)], over: true, grip: GRIPS.inner, cock: 8 });
  },
  camera: {},
  sourced: [
    'the bar goes past the top of the head, never down to the face, and crosses the face high (ace-lying-triceps, nationwide-injuries)',
    'elbows bent 80 to 115 at the bottom, near straight at the top (lying-partial-growth, ace-lying-triceps, nsca-lifts)',
    'upper arms still, upright or tipped a little back, elbows about shoulder width; feet flat (ace-lying-triceps, nsca-lifts, healthline-skull)',
  ],
  ours: [
    'upper arms tip 9 degrees toward the head at the top and 14 at the bottom, so the weight stays past the head',
    'both fists sit on the inner bends, 26 cm apart, thumbs toward the head; the bar stays one straight line',
  ],
};
