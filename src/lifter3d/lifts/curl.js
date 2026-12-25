/** Dumbbell curl, palms up: elbows hang still at the sides, only the forearms turn. */
import { limb, swung, way, flat, legTo, hipsAt, hipOver, facing, mix, rad, clamp, SIDES } from './kit.js';

const PEL = facing(-3), FOOT = 0; // the ankles' place along the floor
export default {
  id: 'curl', starts: 'bottom', stands: true, still: ['feet', 'hips', 'elbows'], elbowMost: 0.035,
  beat: { down: 2.1, turn: 0.2, up: 1.25, top: 0.3 },
  bench: null, kg: 11, gear: [{ kind: 'bell', hand: 'L' }, { kind: 'bell', hand: 'R' }], muscles: ['biceps'],
  /** The forearm's own weight arm: most when it is level. */
  work: (s) => { const j = s.joints.L; return clamp(Math.hypot(j.wrist[0] - j.elbow[0], j.wrist[2] - j.elbow[2]) / 0.26); },
  pose(k, { push }) {
    const bend = mix(9, 136, k), arms = {}, legs = {};
    for (const s of SIDES) {
      // the elbow gives a little forward at the top, as a loose shoulder does
      const ahead = mix(-2, 7, k * k), wide = mix(10, 7, k);
      const across = way(s, 0, 0, -1), f = ahead + bend, turned = mix(18, 4, clamp(k * 1.6)); // hands swing a touch outside the elbows
      arms[s] = limb(swung(s, ahead, wide), swung(s, f, mix(12, 8, k)), { handle: across.map((v, i) => v * Math.cos(rad(turned)) + swung(s, f, 0)[i] * 0 + (i === 0 ? -Math.sin(rad(turned)) : 0)) });
      legs[s] = legTo(s, flat(s, FOOT, 0.12, 10));
    }
    const hip = hipOver([FOOT, 0.0715], 5, 7);
    return { hips: hipsAt(hip, PEL), pelvis: PEL, chest: facing(1 - 1.2 * push), head: facing(-1), blades: { back: 4, up: 0 }, arms, legs };
  },
  camera: {},
  sourced: [], ours: [],
};
