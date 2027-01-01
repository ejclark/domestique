/** Band lateral raise, standing on the band with both feet: long arms go out and a little forward to shoulder height, hardest at the top. */
import { raised, standing, underfoot } from './family-arms.ts';
import { mix, clamp, rad } from '../maths.ts';
import { SIDES } from '../rig.ts';

export default {
  id: 'band-lateral-raise', starts: 'bottom', stands: true, still: ['feet', 'hips'],
  beat: { down: 2.4, turn: 0.2, up: 1.3, top: 0.3 },
  bench: null, kg: 0, gear: underfoot(), muscles: ['shoulders'],
  /** The band pulls more the longer it is. */
  work: (s, k) => clamp(0.2 + 0.8 * k),
  wrong: 'His arms go past shoulder height.',
  pose(k, { push, wrong = 0 }) {
    const up = mix(12, 93 + 33 * wrong, k), arms: Loose = {}, out = Math.sin(rad(up)), body = standing({ ahead: 0.08 * out, push, knee: 11 });
    const blade = { back: mix(4, 2, k), up: mix(-6, 3, Math.max((up - 30) / 63, 0) ** 1.2) };
    for (const s of SIDES) arms[s] = raised(s, { up, ahead: mix(20, 17, k), bend: 13, droop: mix(20, 10, k) + 6 * push * out, thumb: mix(0, 7, k) }, { blade, even: 0.75 * (1 - k) });
    return { ...body, arms };
  },
  camera: {},
  sourced: [
    'arms stop about level, 75 to 95 off the trunk, hands a little in front (kolber-impingement, hk-band-raise, scj-shoulder-mods)',
    'the small elbow bend stays the same, neck long, body still (coratella-raises, hk-band-raise, ace-lateral-raise)',
  ],
  ours: ['the hand ends level with the shoulder, as in the dumbbell raise', 'both feet stand on the band, under the middle of the shoes', 'the green grows with the band\'s length', 'the shoulder blades turn up by 9 degrees, late: more reads as a shrug'],
};
