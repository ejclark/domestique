/** Chest-supported row: chest down on the back pad at 45 degrees, feet either side of the seat; both elbows go back past the ribs. */
import { facing, onBall, legTo, spin, mix, clamp, SIDES } from './kit.js';
import { rowArm, glide, lieOn } from './family-pulls.js';

const BENCH = { incline: 45, seat: 0 }, LEAN = -47;
export default {
  id: 'cs-row', starts: 'bottom', faces: 'head', near: 'R', still: ['feet', 'hips'], once: true,
  beat: { down: 2.1, turn: 0.2, up: 1.15, top: 0.35 },
  bench: BENCH, rest: lieOn(BENCH, 0.014), kg: 22, gear: [{ kind: 'bell', hand: 'L' }, { kind: 'bell', hand: 'R' }], muscles: ['back'],
  work: (s) => { const j = s.joints.R; return clamp(0.35 + 0.65 * Math.abs(j.elbow[0] - j.shoulder[0]) / 0.24); },
  pose(k, { push }) {
    const arms = {}, legs = {};
    for (const s of SIDES) {
      arms[s] = rowArm(s, k, { back: 66, out: [5, 30], foreOut: [2, 3] });
      legs[s] = legTo(s, onBall(s, 0.26, 0.265, 26, { toes: 12, height: 0.018 }), { apart: 0.2 });
    }
    return spin({ hips: [-0.17, 0.8, 0], pelvis: facing(LEAN), chest: facing(LEAN - 0.5 + 0.8 * push), head: facing(LEAN + 4), blades: glide(k, { from: -13, to: 17 }), arms, legs }, 180);
  },
  sourced: [
    'chest stays on the pad, neck in line: ace-machine-row, peloton-cs-row, barbend-cs-row (coaching)',
    'elbows about 30 degrees out, just past the line of the back: vasconcelos-row-angle (effort), lifetime-row, noregrets-row (coaching)',
    'dumbbells end beside the lower ribs, palms in: peloton-cs-row, ggr-cs-row (coaching)',
  ],
  ours: [
    'he stands astride the seat on the balls of his feet with soft knees, chin just over the top of the pad',
    'shoulder blades slide 13 degrees apart at the bottom and come 17 together at the top, a little before the elbows',
    'upper arms stop short of level (66 degrees of swing) because the trunk slopes: that is just past the line of the back',
  ],
};
