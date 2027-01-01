/** Arm swings: standing tall, long loose arms swing across the chest and open wide again. */
import { standing } from '../lifts/family-arms.js';
import { limb, openHand, way } from '../lifts/kit.js';
import { mix, rad } from '../maths.js';
import { SIDES } from '../rig.js';
import { fingers } from '../lifts/hands.js';

export default {
  id: 'arm-swing', starts: 'top', still: ['feet'], stands: true, near: 'L', bench: null, kg: 0, gear: [],
  beat: { down: 1.6, turn: 0.1, up: 1.05, top: 0.1 }, muscles: { chest: 1 }, work: (s, k) => k,
  pose(k) {
    const arms        = {}, at = (s, d, l) => way(s, Math.cos(rad(d)) * Math.cos(rad(l)), -Math.sin(rad(l)), Math.sin(rad(d)) * Math.cos(rad(l)));
    for (const s of SIDES) {
      const over = s === 'L' ? -5 : 7, low = mix(9 + over, 5, k), upper = mix(2, 96, k), fore = mix(-30, 88, k); // one arm crosses over the other
      arms[s] = { ...limb(at(s, upper, low), at(s, fore, low + mix(-12, -2, k))), ...openHand(at(s, fore - 3, low), at(s, fore - 92, mix(18, 32, k))) };
    }
    return { ...standing({ feet: 0.13, toes: 10, knee: 7, lean: mix(3, -1, k) }), blades: { back: mix(-14, 16, k), up: 0 }, arms };
  },
  hands: (rig, solved) => SIDES.reduce((b, s) => fingers(rig, b, s, { bend: [10, 12, 8], near: 0.8, thumb: 0.3 }), solved), camera: {},
};
