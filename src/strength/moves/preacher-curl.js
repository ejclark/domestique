/**
 * Preacher curl: seated on the bench, upper arms flat on the preacher pad
 * (an add-on: kit-facts found none listed for the Nighthawk, so the planner
 * only picks this lift when the lifter ticks a preacher pad), EZ bar on the
 * outer angles, palms up.
 * The pad pins the elbows, so only the forearms move. The rep starts at
 * the bottom, a soft bend left in the arms; light plates (small rings). Move file format:
 * docs/strength-moves.md; arm parts: figure-arms.js. Cues are standard
 * coaching cues, not trial results (no source in sources.js covers form).
 */
import { bench, leg, arm, add } from '../figure.js';
import { biceps, preacherPad, ezLight } from '../figure-arms.js';

const BENCH = { x0: 10, x1: 100, y: 140 };
const PAD = { a: [89.5, 101.5], b: [110.5, 122.6], px: 100, back: [87.5, 117] }; // top edge, under the upper arm
const ELBOW = [98.1, 104.5]; // resting on the pad
const hand = (deg) => add(ELBOW, [27 * Math.cos((deg * Math.PI) / 180), 27 * Math.sin((deg * Math.PI) / 180)]);
// the far hand a touch behind, round the same elbow, so that upper arm lies on the pad too
const farHand = (w) => { const [x, y] = [w[0] - ELBOW[0], w[1] - ELBOW[1]]; return [ELBOW[0] + x * 0.997 + y * 0.07, ELBOW[1] + y * 0.997 - x * 0.07]; };
const sit = (wrist, bend = 1, more = {}) => ({
  hip: [70, 132], lean: 10, head: 0,
  legs: { near: leg([112, 177], 0, -1), far: leg([108, 177], 0, -1) },
  arms: { near: arm(wrist, bend), far: arm(farHand(wrist), bend) },
  ...more,
});
const top = sit(hand(-70));
const bottom = sit(hand(38)); // short of straight: the forearm still points a little up from the upper arm's line
const lime = (j) => biceps(j);

export default {
  id: 'preacher-curl',
  short: 'Preacher curl',
  starts: 'bottom',
  muscles: [], // biceps: drawn lime by figure-arms.js biceps()
  tempo: { down: 2, up: 1 },
  setup: 'If you have a preacher pad: light plates, clips on. Sit, armpits snug on the pad, hands on the outer angles, palms up.',
  depth: 'curl the bar up toward your chin',
  up: 'curl the bar toward your chin. Upper arms stay flat on the pad.',
  down: 'lower slowly until your arms are almost straight. Stop before the elbow locks.',
  mistake: { fault: 'Elbows lift off the pad', fix: 'armpits snug; elbows lift? Go lighter', parts: ['elbow'] },
  supports: [BENCH],
  sources: [],
  kit: () => [...bench(BENCH), ...preacherPad(PAD.a, PAD.b, PAD.px, { cushion: false })],
  // the cushion sits between the body and the near arm: drawn over the near thigh, under the arm
  hold: (j) => ({ near: [...preacherPad(PAD.a, PAD.b, PAD.px, { post: false, back: PAD.back }), ...ezLight(add(j.near.wrist, [1, 1]))], far: [] }),
  cards: {
    setup: {
      pose: bottom,
      cues: [
        { word: 'Armpits\non pad', part: 'shoulder', at: [6, 60] },
        { word: 'Palms up,\nouter angles', part: 'hands', at: [118, 60] },
        { word: 'Feet\nflat', part: 'foot', at: [150, 152] },
      ],
    },
    start: {
      pose: bottom,
      say: 'Arms almost straight down the pad, a soft bend left at the elbow, palms up.',
      cues: [
        { word: 'Soft bend,\nno lockout', part: 'elbow', at: [118, 60] },
        { word: 'Arms flat\non pad', part: 'shoulder', at: [6, 46] },
      ],
      extra: lime,
    },
    top: {
      pose: top,
      ghost: 'start',
      depthAt: { x0: 122, x1: 150, y: 79 },
      cues: [
        { word: 'Arms flat\non the pad', part: 'elbow', at: [6, 120] },
        { word: 'Chest\ntall', part: 'chest', at: [6, 52] },
      ],
      arrows: [{ a: [146, 126], b: [146, 76], bow: 18, label: 'up\n1 s', at: [162, 100] }],
      extra: lime,
    },
    down: {
      pose: sit(hand(-15)),
      ghost: 'top',
      cues: [
        { word: 'Slow on the\nway down', part: 'hands', at: [118, 150] },
        { word: 'Arms flat\non the pad', part: 'elbow', at: [6, 120] },
      ],
      arrows: [{ a: [140, 70], b: [142, 120], bow: -18, label: 'down\n2 s', at: [158, 92] }],
      extra: lime,
    },
    mistake: {
      // the shoulders roll forward and the elbows come up off the pad
      pose: sit([110, 66], 1, { lean: 16 }),
      extra: () => [
        { k: 'circle', at: ELBOW, r: 7, c: 'none', stroke: 'cyan', sw: 2 },
        { k: 'line', pts: [[104, 110], [124, 130]], w: 1.5, c: 'cyan' },
        { k: 'text', at: [118, 142], s: 'elbow here', size: 11, c: 'cyan', anchor: 'start', weight: 800 },
      ],
    },
  },
};
