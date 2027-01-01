/** Band curl, standing on the band with both feet: palms forward, only the forearms turn round the elbows, hardest at the top. */
import { hinged, standing, underfoot } from './family-arms.ts';
import { mix, clamp } from '../maths.ts';
import { SIDES } from '../rig.ts';

export default {
  id: 'band-curl', starts: 'bottom', stands: true, still: ['feet', 'hips', 'elbows'], elbowMost: 0.035,
  beat: { down: 2.4, turn: 0.25, up: 1.3, top: 0.35 },
  bench: null, kg: 0, gear: underfoot(), muscles: ['biceps'],
  /** The band pulls more the longer it is. */
  work: (s, k) => clamp(0.25 + 0.75 * k),
  wrong: 'His elbows swing forward as the band comes up.',
  pose(k, { push, wrong = 0 }) {
    const bend = mix(7, 134, k), arms: Loose = {}, body = standing({ ahead: 0.15 * k, push: push * (0.4 + 0.6 * k), knee: 11 });
    for (const s of SIDES) arms[s] = hinged(s, { ahead: mix(5, 9, k) + 40 * wrong * k, wide: mix(8, 6, k), out: mix(8, 4, k) }, bend, mix(14, 6, clamp(k * 2)), { cock: 7 });
    return { ...body, arms };
  },
  camera: { three: [-0.58, 0.2, 0.8] },
  sourced: [
    'elbow near straight at the bottom, 125 to 145 at the top (curl-initial-range, curl-extended-angle, ace-hammer-curl, cdc-elbow-range)',
    'elbows close to the ribs and still, body still, knees soft (mayo-band-curl, nsca-lifts, nfpt-standing-curl)',
    'both feet flat with the band under the middle of the shoes (band-eye-injuries, ace-band-use)',
  ],
  ours: ['the green grows with the band\'s length, since a band pulls hardest at the top', 'no weight hangs in front of him, so he barely tips back'],
};
