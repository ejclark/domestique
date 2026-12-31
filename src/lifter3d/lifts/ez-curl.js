/** EZ-bar curl, standing, palms up on the angled grips: the bar leaves the front of the thighs and comes up in a half circle round the elbows. */
import { barCurl, ezBar, standing, reachAhead, curlWork } from './family-arms.js';
import { mix } from '../maths.js';

export default {
  id: 'ez-curl', starts: 'bottom', stands: true, still: ['feet', 'hips', 'elbows'], elbowMost: 0.045,
  beat: { down: 2.2, turn: 0.2, up: 1.3, top: 0.3 },
  bench: null, kg: 14, gear: [ezBar()], muscles: ['biceps'],
  work: curlWork,
  wrong: 'He leans back to heave the bar up.',
  pose(k, { push, body, wrong = 0 }) {
    const bend = mix(5, 135, k);
    const him = standing({ ahead: 1.1 * reachAhead(bend), push, knee: 10 + 7 * wrong, lean: 1.2 + 17 * wrong, pelvis: -2 + 11 * wrong }); him.hips[0] -= 0.02 * wrong; // leaning back, a man's hips go forward to keep him on his feet
    return barCurl(body.rig, him, { ahead: mix(11.5, 10, k), bend, wide: 4 });
  },
  camera: { three: [-0.58, 0.2, 0.8] },
  sourced: [
    'elbow near straight at the bottom, 0 to 15 off; 125 to 145 at the top with the bar near the front of the shoulders (curl-initial-range, curl-extended-angle, ace-hammer-curl, cdc-elbow-range)',
    'elbows just ahead of the ribs and still, body still, knees soft (nsca-lifts, nasm-barbell-curl, nfpt-standing-curl)',
  ],
  ours: [
    'both fists sit on the outer bends, 41 cm apart, thumbs a little higher than little fingers; the wrists are worked back from the bar, so it stays one straight line',
    'the bar starts a finger off the front of the thighs; the elbow gives 2 degrees forward',
    'he tips back by half a degree from the ankles and 2 through the ribs as the bar moves ahead of him',
  ],
};
