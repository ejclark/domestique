/** EZ-bar curl, standing, palms up on the angled grips: the bar leaves the front of the thighs and comes up in a half circle round the elbows. */
import { barCurl, standing, reachAhead, curlWork, mix } from './family-arms.js';

export default {
  id: 'ez-curl', starts: 'bottom', stands: true, still: ['feet', 'hips', 'elbows'], elbowMost: 0.045,
  beat: { down: 2.2, turn: 0.2, up: 1.3, top: 0.3 },
  bench: null, kg: 14, gear: [{ kind: 'bar', hand: 'both' }], muscles: ['biceps'],
  work: curlWork,
  pose(k, { push }) {
    const bend = mix(10, 136, k), body = standing({ ahead: 1.2 * reachAhead(bend), push, knee: 9 });
    return { ...body, arms: barCurl({ ahead: mix(10, 13, k ** 2), bend, apart: 0.205 }) };
  },
  camera: {},
  sourced: [], ours: [],
};
