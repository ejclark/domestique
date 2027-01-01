/** Dumbbell curl, standing, palms up: the elbows hang by the ribs and only the forearms turn round them. */
import { hinged, standing, reachAhead, curlWork } from './family-arms.ts';
import { mix, clamp } from '../maths.ts';
import { SIDES } from '../rig.ts';

export default {
  id: 'curl', starts: 'bottom', stands: true, still: ['feet', 'hips', 'elbows'], elbowMost: 0.035,
  beat: { down: 2.6, turn: 0.5, up: 1.7, top: 0.5 },
  bench: null, kg: 11, gear: [{ kind: 'bell', hand: 'L' }, { kind: 'bell', hand: 'R' }], muscles: ['biceps'],
  work: curlWork,
  pose(k, { push, wrong = 0 }) {
    const bend = mix(13, 137 - 3 * wrong, k), arms: Loose = {}, body = standing({ ahead: reachAhead(bend), push, knee: 10 });
    // the hands start turned in a little, handles beside the thighs, and finish turning up in the first third
    const palm = mix(8, 5, clamp(k * 2.2)), ahead = mix(9.5, 10, k) + 32 * wrong * k; // the mistake is the elbows' alone: the body stands as still as in a good rep
    for (const s of SIDES) arms[s] = hinged(s, { ahead, wide: mix(10, 5, k), out: mix(16, 5, clamp(k * 1.8)) }, bend, palm, { cock: 8 });
    return { ...body, arms };
  },
  wrong: 'His elbows swing forward as the weight comes up.',
  camera: { three: [-0.9, 0.04, 0.42] }, // from in front and low: both biceps stay in sight all the way up, under the weights
  sourced: [
    'elbow near straight at the bottom, 0 to 15 off (curl-initial-range, curl-extended-angle, ace-hammer-curl)',
    'elbow 125 to 145 at the top, near the front of the shoulders (ace-hammer-curl, ace-seated-curl, cdc-elbow-range)',
    'upper arms hang by the ribs and swing 10 at most, body still, knees soft (nsca-lifts, nasm-barbell-curl, nfpt-standing-curl)',
  ],
  ours: [
    'a hand turned all the way up would put the inner plate in the thigh, so the arms hang 9 ahead and 10 out, and the plates of the long dialed dumbbell pass just in front of the legs',
    'the upper arm is turned out 15 at the bottom and 5 at the top, the palm finishes turning up in the first half and stops 5 short of all the way, where the forearm still has room',
    'he tips back about half a degree from the ankles and 2 more through the ribs as the weight moves ahead of him',
  ],
};
