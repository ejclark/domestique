/** Incline curl: leaning back on a 60 degree pad, arms hanging straight down behind the line of the body; only the forearms move. */
import { hinged, reclined, seated, curlWork, facing, mix, smooth, SIDES } from './family-arms.js';

const SET = { incline: 60, seat: 0 }, LEAN = 30;
export default {
  id: 'incline-curl', starts: 'bottom', still: ['feet', 'hips', 'elbows'], elbowMost: 0.035,
  beat: { down: 2.2, turn: 0.25, up: 1.3, top: 0.3 },
  bench: SET, kg: 9, gear: [{ kind: 'bell', hand: 'L', lb: 15, r: 0.054 }, { kind: 'bell', hand: 'R', lb: 15, r: 0.054 }], muscles: ['biceps'],
  rest: reclined(SET), work: curlWork,
  // with his shoulders held still the plates press a millimetre too far into his thighs halfway up: the forearms must swing a degree wider first, and then his card's picture is drawn again
  brace: { shrugs: 1 },
  pose(k, { push }) {
    const bend = mix(9, 135, k), arms = {}, ahead = mix(-3, 3, k ** 2);
    for (const s of SIDES) arms[s] = hinged(s, { ahead, wide: mix(14.5, 10, smooth(0.5, 1, k)), out: mix(8, 3, k) + 9.5 * Math.sin(Math.PI * k ** 0.78) }, bend, mix(14.5, 7, k), { cock: 7 });
    // the shoulders are rolled a little forward by the hanging weight and held, the ribs lift as he pulls
    return { hips: [-0.06, 0.56, 0], pelvis: facing(LEAN - 4), chest: facing(LEAN + 1.5 + 0.7 * push), head: facing(LEAN + 3), blades: { back: 3 + 3 * push, up: -6 - push }, arms, legs: seated(-0.48, 0.13, 10, 0.04) };
  },
  camera: {},
  sourced: [
    'pad at 60 degrees, arms hanging straight down behind the body, elbows still (curl-angle-study, e3-biceps, ace-seated-curl)',
    'elbow near straight at the bottom, 125 to 145 at the top (curl-initial-range, curl-extended-angle, ace-hammer-curl, cdc-elbow-range)',
    'body stays on the pad (ace-seated-curl, nsca-lifts)',
  ],
  ours: [
    'the arms hang 14 degrees out and the forearms swing up to 10 wider halfway, so the plates pass outside the seat and the thighs, knees and feet close together for the same reason; the forearms fold in the plane of the upper arms and end over the shoulders',
    'the elbow gives 6 degrees forward and 4 inward, most of it at the top',
  ],
};
