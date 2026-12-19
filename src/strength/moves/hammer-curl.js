/**
 * Hammer curl, standing, palms facing each other the whole time, seen
 * side-on: the dumbbell shows whole, its handle front to back at the
 * bottom and upright from forearm-level to the top (figure-arms.js
 * hammerDb), so it never reads as a palms-up curl. The rep starts at the
 * bottom, arms straight. Move file format: docs/strength-moves.md; arm
 * parts: figure-arms.js. Cues are standard coaching cues, not trial
 * results (no source in sources.js covers form).
 */
import { biceps, hammerDb, standSide, gripInset, curlHand } from '../figure-arms.js';

const bottom = standSide(curlHand(84));
const top = standSide(curlHand(-58)); // upper arm upright: clearly not the Don't card's drift
const lime = (j) => biceps(j);

export default {
  id: 'hammer-curl',
  short: 'Hammer curl',
  starts: 'bottom',
  muscles: [], // biceps: drawn lime by figure-arms.js biceps()
  tempo: { down: 2, up: 1 },
  setup: 'Feet hip-width, a dumbbell in each hand at your sides, palms facing each other. Pick a weight you can curl 12 times, no swing.',
  depth: 'curl until the dumbbells reach your shoulders, palms still facing each other',
  up: 'curl both arms together to your shoulders, palms facing each other. Elbows stay by your sides.',
  down: 'lower slowly all the way, until your arms are straight. No bounce at the bottom.',
  mistake: { fault: 'Elbows drift forward', fix: 'elbows by your sides; drifting? Go lighter', parts: ['elbow'] },
  supports: [],
  sources: [],
  kit: () => [],
  hold: (j) => ({ near: hammerDb(j), far: hammerDb(j, 'far') }),
  cards: {
    setup: {
      pose: bottom,
      cues: [
        { word: 'Palms face\neach other', part: 'hands', at: [124, 116] },
        { word: 'Feet\nhip-width', part: 'foot', at: [134, 152] },
      ],
      extra: () => gripInset(118, 34, 'in', 'palms face in'),
    },
    start: {
      pose: bottom,
      say: 'Arms straight at your sides, palms facing each other, elbows by your ribs. Both arms work together.',
      cues: [
        { word: 'Arms\nstraight', part: 'hands', at: [134, 126] },
        { word: 'Elbows by\nyour ribs', part: 'elbow', at: [6, 84] },
        { word: 'Stand\ntall', part: 'chest', at: [6, 46] },
      ],
      extra: lime,
    },
    top: {
      pose: top,
      ghost: 'start',
      depthAt: { x0: 130, x1: 162, y: 56 },
      cues: [
        { word: 'Elbows close\nto your sides', part: 'elbow', at: [6, 92] },
        { word: 'Palms face\neach other', part: 'hands', at: [118, 150] },
      ],
      arrows: [{ a: [150, 122], b: [162, 70], bow: 16, label: 'up\n1 s', at: [170, 98] }],
      extra: lime,
    },
    down: {
      pose: standSide(curlHand(22)),
      ghost: 'top',
      cues: [
        { word: 'Arms straight,\nno bounce', part: 'hands', at: [104, 150] },
        { word: 'Body\nstill', part: 'back', at: [6, 110] },
      ],
      arrows: [{ a: [152, 56], b: [142, 108], bow: -18, label: 'down\n2 s', at: [162, 80] }],
      extra: lime,
    },
    mistake: {
      // the upper arm swings forward, so the shoulder lifts the weight
      pose: standSide([136, 52], { farOff: [-6, 4] }),
      // where the elbow belongs: by the ribs
      extra: () => [
        { k: 'circle', at: [103, 80], r: 7, c: 'none', stroke: 'cyan', sw: 2 },
        { k: 'line', pts: [[96, 80], [70, 96]], w: 1.5, c: 'cyan' },
        { k: 'text', at: [14, 104], s: 'elbow here', size: 11, c: 'cyan', anchor: 'start', weight: 800 },
      ],
    },
  },
};
