/** Bench reach: on both knees before the end of the bench, straight arms, hands on the pad; he sits back until the sides of his back pull. */
import { hipsAt, openHand, reachTo } from '../lifts/kit.ts';
import { mix } from '../maths.ts';
import { sign, SIDES, facing } from '../rig.ts';
import { fingers } from '../lifts/hands.ts';
import { BENCH } from '../bench.ts';
import { hipOverKnee, kneeling } from './half-kneel.ts';

/** Where his knees are, and where the near end of the pad is, metres along the floor: his hands lie on its first hand's breadth. */
const AT = 0.47, PAD = -0.2, HANDS = PAD - 0.1;
export default {
  id: 'bench-reach', starts: 'top', still: ['feet'], near: 'L', bench: { incline: 0, at: [PAD - BENCH.back - BENCH.gap / 2, 0] }, kg: 0, gear: [{ kind: 'toes' }],
  beat: { down: 3, turn: 0.4, up: 2, top: 0.4 }, muscles: { lats: 1 }, work: (s, k) => k,
  wrong: 'His head drops between his arms and his low back sags.',
  pose(k, { breath = 1, wrong = 0 }: { breath?: number; wrong?: number } = {}) {
    const over = hipOverKnee(AT, mix(2, -36, k)), hip = [over[0], over[1] + 0.02 * k], lean = mix(38, 74, k), t = { pelvis: facing(-(lean + mix(-6, 0, k) - 14 * wrong * k)), chest: facing(-(lean + mix(6, 3, k) + 9 * wrong * k + 2 * (1 - breath))), head: facing(-(lean + mix(2, 2, k) + 34 * wrong * k)) }, arms: Loose = {}, legs: Loose = {};
    for (const s of SIDES) {
      legs[s] = kneeling(s, AT);
      arms[s] = reachTo([HANDS + 0.09, BENCH.top + 0.045, sign(s) * 0.1], [0.1, -1, sign(s) * 0.45], openHand([-1, -0.05, 0], [0, -1, 0]));
    }
    return { hips: hipsAt(hip, t.pelvis), ...t, blades: { back: -6, up: mix(4, 14, k) }, arms, legs };
  },
  hands: (rig, solved) => SIDES.reduce((b, s) => fingers(rig, b, s, { bend: [2, 4, 3], near: 0.8, thumb: 0.3, flat: 30 }), solved), camera: {},
};
