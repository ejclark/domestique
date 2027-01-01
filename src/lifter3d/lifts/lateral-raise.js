/** Dumbbell lateral raise, standing: long arms swing out and a little forward to shoulder height, elbows leading. */
import { raised, standing } from './family-arms.js';
import { mix, clamp, rad } from '../maths.js';
import { SIDES } from '../rig.js';

export default {
  id: 'lateral-raise', starts: 'bottom', stands: true, still: ['feet', 'hips'],
  beat: { down: 2.2, turn: 0.2, up: 1.25, top: 0.25 },
  bench: null, kg: 5, gear: [{ kind: 'bell', hand: 'L', lb: 10, r: 0.048 }, { kind: 'bell', hand: 'R', lb: 10, r: 0.048 }], muscles: ['shoulders'],
  /** How far out from the shoulder the hand is: the weight's own lever. */
  work: (s) => { const j = s.joints.L; return clamp(Math.hypot(j.wrist[0] - j.shoulder[0], j.wrist[2] - j.shoulder[2]) / 0.5); },
  wrong: 'His arms go up past his shoulders.',
  pose(k, { push, wrong = 0 }) {
    const up = mix(16, 93 + 33 * wrong, k), arms        = {}, out = Math.sin(rad(up)), body = standing({ ahead: 0.25 * out, push, knee: 10 });
    // the shoulder blade starts to turn up once the arm is a third of the way, and never hikes; past level it goes on at that same slope, so too high is all that is wrong
    const blade = { back: mix(4, 2, k), up: -6 + 9 * Math.max((up - 30) / 63, 0) ** 1.2 };
    for (const s of SIDES) arms[s] = raised(s, { up, ahead: mix(24, 17, k), bend: 14, droop: mix(20, 10, k) + 8 * push * out, thumb: mix(0, 7, k) }, { blade, even: 0.75 * (1 - k) });
    return { ...body, arms };
  },
  camera: {},
  sourced: [
    'upper arms stop about level, 75 to 95 off the trunk (kolber-impingement, scj-shoulder-mods, ace-lateral-raise)',
    'hands a little in front, about 20 degrees (scj-shoulder-mods)',
    'the small elbow bend stays the same all the way (coratella-raises, ace-lateral-raise)',
    'starts by the thighs, body still, neck long (larsen-raise-growth, ace-lateral-raise, hk-band-raise)',
  ],
  ours: [
    'the weight ends level with the shoulder: with the arm at 87 and the forearm turned 42 down it hung 11 cm under it, and read as a raise that stops short (Dec 31)',
    'the forearm hangs a little on the way up, so the elbow leads, and is all but in line at the top',
    'the shoulder blades turn up only after the first third and by 9 degrees: more reads as a shrug',
    'light dumbbells, so their plates are small',
  ],
};
