/** Hammer curl, standing: palms face each other all the way, thumbs on top at the shoulders. */
import { hinged, standing, reachAhead, curlWork, PALM } from './family-arms.ts';
import { mix, clamp } from '../maths.ts';
import { SIDES } from '../rig.ts';

export default {
  id: 'hammer-curl', starts: 'bottom', stands: true, still: ['feet', 'hips', 'elbows'], elbowMost: 0.035,
  beat: { down: 2.1, turn: 0.2, up: 1.2, top: 0.3 },
  bench: null, kg: 11, gear: [{ kind: 'bell', hand: 'L' }, { kind: 'bell', hand: 'R' }], muscles: ['biceps'],
  work: curlWork,
  wrong: 'His elbows swing forward as the weight comes up.',
  pose(k, { push, wrong = 0 }) {
    const bend = mix(10, 135, k), arms: Loose = {}, body = standing({ ahead: reachAhead(bend), push, knee: 10 });
    const ahead = mix(1, 7, k ** 1.8) + 42 * wrong * k; // the mistake is the elbows' alone: the body stands as still as in a good rep
    // thumbs turn a hair to the outside at the top, as the forearm likes to
    for (const s of SIDES) arms[s] = hinged(s, { ahead, wide: mix(11, 5, k), out: mix(1, 0, k) }, bend, PALM.in - 6 * clamp(k * 1.4), { cock: 6, even: 0 });
    return { ...body, arms };
  },
  camera: {},
  sourced: [
    'elbow near straight at the bottom, 125 to 145 at the top with the weights near the front of the shoulders (curl-initial-range, ace-hammer-curl, cdc-elbow-range)',
    'palms face each other all the way, upper arms close to the body (ace-hammer-curl, santas-hammer, oxford-tennis-elbow)',
    'the body stays still, knees soft (nsca-lifts, nfpt-standing-curl)',
  ],
  ours: [
    'hands hang beside the thighs with a finger of air, 8 degrees out; the forearms fold up in the plane of the upper arms and finish in front of the shoulders',
    'the elbow gives 6 degrees forward, most of it near the top',
    'only the biceps lights up: the forearm works too, but a second patch reads as an armband',
  ],
};
