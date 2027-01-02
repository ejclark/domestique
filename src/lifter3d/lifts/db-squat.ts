/** Dumbbell squat, one in each hand: arms hang long and still beside the legs, the hips sit down between the feet to level thighs. */
import { rounding, through, hump, gently, folded, trunk, riding, hangs, TWO_BELLS } from './family-squats.ts';
import { mix, clamp } from '../maths.ts';
import { flat, legTo, hipsAt } from './kit.ts';
import { SIDES } from '../rig.ts';

const OUT = 0.215, TOES = 8;
/** The hip joint against the ankle: how far behind it, how high. */
const HIP = through([[0, [0.012, 0.926]], [0.1, [0.052, 0.884]], [0.25, [0.09, 0.812]], [0.5, [0.137, 0.692]], [0.75, [0.168, 0.574]], [1, [0.19, 0.46]]]);
export default {
  id: 'db-squat', starts: 'top', stands: true, still: ['feet'],
  beat: { down: 2.2, turn: 0.15, up: 1.4, top: 0.5 },
  bench: null, kg: 22, gear: TWO_BELLS.slice(0, 2), muscles: ['quads', 'glutes'],
  track: (s) => s.grip.L.at,
  work: (s) => clamp((s.off.L.kneeBend - 5) / 100),
  wrong: 'His chest drops toward his thighs.',
  pose(at, { push, breath, wrong = 0 }) {
    const k = gently(at), f = folded(k), t = trunk(mix(2, 34, f) + 2 * push * hump(k) + 20.5 * wrong * f, { ...rounding(f, 10), look: mix(0.42, 0.62, wrong * f), breath, push }), arms: Loose = {}, legs: Loose = {};
    for (const s of SIDES) {
      arms[s] = hangs(s, { swing: mix(1, -1, f) + (s === 'L' ? 0 : 0.8), wide: mix(12, 22, f), soft: 5 });
      legs[s] = legTo(s, flat(s, 0, OUT, TOES), { apart: 0.23 });
    }
    const [back, up] = HIP(k); // the mistake is his chest alone; a body folds only so far at the hips, so they stay a little higher, still inside the sheet's depth
    return { hips: hipsAt([back, up + 0.075 * wrong * f], t.pelvis), ...t, blades: riding(breath, { back: 1, up: -2, push }), arms, legs };
  },
  camera: {},
  sourced: [
    'thighs about level at the bottom, whole foot down (kubo-depth, ace-squat, squat-assessment)',
    'chest 36 degrees and shins 32 at the bottom, a little more lean than with the weight at the chest (com-squat, squat-review, squat-assessment)',
    'feet about shoulder width, knees over the toes, arms long (squat-assessment, db-squat-athlean)',
  ],
  ours: [
    'the dumbbells hang straight under the shoulders, palms in, and drift forward only as far as the chest leans',
    'the arms open 8 degrees more at the bottom, so the weights pass outside the legs',
    'feet a little narrower than in the plain squat: wider, and the knees stand where the dumbbells hang',
  ],
};
