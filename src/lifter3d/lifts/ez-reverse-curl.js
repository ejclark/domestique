/** EZ-bar reverse curl, standing: palms down on the outer bends, thumbs in, wrists straight; only the forearms turn round the elbows. */
import { barCurl, ezBar, standing, reachAhead, curlWork } from './family-arms.js';
import { mix } from '../maths.js';

export default {
  id: 'ez-reverse-curl', starts: 'bottom', stands: true, still: ['feet', 'hips', 'elbows'], elbowMost: 0.045,
  beat: { down: 2.3, turn: 0.2, up: 1.3, top: 0.3 },
  bench: null, kg: 9, gear: [ezBar()], muscles: { biceps: 0.7, forearms: 1 },
  work: curlWork,
  wrong: 'His elbows swing forward as the bar comes up.',
  pose(k, { push, body, wrong = 0 }) {
    const bend = mix(6, 131, k);
    return barCurl(body.rig, standing({ ahead: 0.9 * reachAhead(bend), push, knee: 10 }), { ahead: mix(17, 10, k) + 40 * wrong * k, bend, wide: 4, over: true, cock: 4 });
  },
  camera: { three: [-0.58, 0.2, 0.8] },
  sourced: [
    'elbow near straight at the bottom, 125 to 145 at the top with the bar near the upper chest (curl-initial-range, curl-extended-angle, ace-hammer-curl, cdc-elbow-range)',
    'elbows by the ribs, body still, knees soft (nsca-lifts, nasm-barbell-curl, nfpt-standing-curl)',
  ],
  ours: [
    'knuckles stay in line with the forearm, tipped back 4 degrees: a dropped wrist is the usual mistake',
    'both fists sit on the outer bends, 41 cm apart, thumbs a little higher; the bar stays one straight line',
    'the forearm lights up with the biceps, since palms down hands it more of the work',
  ],
};
