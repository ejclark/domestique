/** Hip hold: one knee down, tuck the hips under, then let them come forward until the front of the kneeling hip pulls. Trunk stays upright. */
import { trunk } from '../lifts/family-squats.js';
import { ahead, frontKnee, hipOverKnee, kneeling, onThigh, OUT, restingHands } from './half-kneel.js';
import { hipsAt, SOLE } from '../lifts/kit.js';
import { mix } from '../maths.js';

/** Where the back knee is behind the front ankle, metres, and how far past upright the kneeling thigh goes, degrees. */
const BACK = 0.42, FROM = -1, TO = 19;
export default {
  id: 'hip-hold', starts: 'top', still: ['feet'], near: 'L', lights: 'L', bench: null, kg: 0, gear: [{ kind: 'toes' }],
  beat: { down: 3, turn: 0.4, up: 2, top: 0.4 }, muscles: { 'quad-front': 1 }, work: (s, k) => k,
  wrong: 'His low back arches and the hips tip forward, so the hip hardly moves.',
  pose(k, { breath = 1, wrong = 0 }                                      = {}) {
    const by = mix(FROM, mix(TO, 7, wrong), k), hip = hipOverKnee(BACK, by), tuck = mix(1, -7, k) + 30 * wrong * k; // the hips tucked under: his seat goes down and in; the mistake: they tip the other way
    const t = trunk(mix(3, 1, k) - 9 * wrong * k, { low: tuck, high: -5 * wrong * k, look: 0.5, breath }), hR = [hip[0], hip[1], -0.092], knee = frontKnee(hR, [0, SOLE, -OUT.R]), on = 0.64 + 0.13 * wrong * k; // his belly comes forward in the mistake: the hands make room
    return { hips: hipsAt(hip, t.pelvis), ...t, blades: { back: 2, up: -2 }, legs: { L: kneeling('L', BACK), R: ahead('R', 0) }, arms: { L: onThigh('L', hR, knee, on), R: onThigh('R', hR, knee, on) } };
  },
  hands: restingHands, camera: {},
};
