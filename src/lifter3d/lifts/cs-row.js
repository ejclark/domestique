/** Chest-supported row: chest down on the back pad at 45 degrees, feet either side of the seat; both elbows go back past the ribs. */
import { onBall, legTo, spin } from './kit.js';
import { facing, SIDES } from '../rig.js';
import { clamp } from '../maths.js';
import { rowArm, glide, lieOn, braced } from './family-pulls.js';

const BENCH = { incline: 45, seat: 0 }, LEAN = -47;
export default {
  id: 'cs-row', starts: 'bottom', faces: 'head', near: 'R', still: ['feet', 'hips'], once: true,
  beat: { down: 2.1, turn: 0.2, up: 1.15, top: 0.35 },
  bench: BENCH, rest: lieOn(BENCH, 0.014), kg: 22, gear: [{ kind: 'toes' }, { kind: 'bell', hand: 'L' }, { kind: 'bell', hand: 'R' }], muscles: ['back'],
  work: (s) => { const j = s.joints.R; return clamp(0.35 + 0.65 * Math.abs(j.elbow[0] - j.shoulder[0]) / 0.24); },
  wrong: 'His chest comes up off the pad to heave the weight.',
  pose(k, { push, breath, wrong = 0 }) {
    const arms        = {}, legs        = {}, lean = LEAN + braced(k, { push: -push, breath }, { give: 1.5 }) + 16 * wrong;
    for (const s of SIDES) {
      arms[s] = rowArm(s, k, { back: 68, out: [6, 27], foreOut: [3, 17 + 2 * wrong] });
      legs[s] = legTo(s, onBall(s, 0.2, 0.37, 30, { toes: 25, height: 0 }), { apart: 0.12 });
    }
    return spin({ hips: [-0.205, 0.835, 0], pelvis: facing(LEAN + 8 * wrong), chest: facing(lean), head: facing(lean - 13), blades: glide(k, { from: -13, to: 17 }), arms, legs }, 180);
  },
  sourced: [
    'chest stays on the pad, neck in line: ace-machine-row, peloton-cs-row, barbend-cs-row (coaching)',
    'elbows about 30 degrees out, just past the line of the back: vasconcelos-row-angle (effort), lifetime-row, noregrets-row (coaching)',
    'dumbbells end beside the lower ribs, palms in: peloton-cs-row, ggr-cs-row (coaching)',
  ],
  ours: [
    'elbows go 19 degrees out, closer than the sheet pictures, since the weights go to the hips; the forearms flare 9 so the plates clear the thighs',
    'the chest stays down and lifts a degree or so with the pull and the breath; the neck is bent 13 so the head lies in line with the spine',
    'he stands astride the seat on the balls of his feet, the shoe bent at the toes, knees soft, chin over the top of the pad',
    'shoulder blades slide 13 degrees apart at the bottom and come 17 together at the top, a little before the elbows',
    'upper arms stop short of level (68 degrees of swing) because the trunk slopes: that is just past the line of the back',
  ],
};
