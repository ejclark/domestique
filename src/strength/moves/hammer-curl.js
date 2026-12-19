/**
 * Hammer curl, standing, palms facing each other the whole time, seen
 * side-on: the dumbbell shows whole, its handle front to back at the
 * bottom and upright from forearm-level to the top (figure-arms.js
 * hammerDb), so it never reads as a palms-up curl. Set up is two steps:
 * lift the dumbbells off the end of the bench with the knees bent and the
 * back flat (figure-arms.js dbPickPose),
 * then stand tall (fix list r4 Global 4); the rep starts at the bottom,
 * arms straight, and stops with the forearms nearly upright, the elbows at
 * the sides (r4: the words now say what the top drawing shows); the Finish
 * card sets them down the same way. Move file format:
 * docs/strength-moves.md; arm parts: figure-arms.js. Cues are standard
 * coaching cues, not trial results (no source in sources.js covers form).
 */
import { bench } from '../figure.js';
import { biceps, hammerDb, standSide, gripInset, curlHand, dbPickPose, dbFlat, PICK_BENCH } from '../figure-arms.js';

const bottom = standSide(curlHand(84, { upperDeg: 0 }));
const top = standSide(curlHand(-64, { upperDeg: 0 })); // upper arm upright, forearm nearly upright: plainly not the Don't card's drift
const pick = dbPickPose();
const onBench = (card) => card === 'setup' || card === 'finish';
const lime = (j) => biceps(j);

export default {
  id: 'hammer-curl',
  short: 'Hammer curl',
  starts: 'bottom',
  muscles: [], // biceps: drawn lime by figure-arms.js biceps()
  tempo: { down: 2, up: 1 },
  setup: 'Dumbbells on the end of the bench. Stand close, bend your knees, back flat, grab them palms in, stand tall.',
  depth: 'curl until your forearms are nearly upright, elbows at your sides, palms still facing each other',
  up: 'curl both arms together until your forearms are nearly upright, palms in. Elbows at your sides.',
  down: 'lower slowly until your arms are straight. Stop the set while you could still do 2-3 more good reps.',
  finish: 'After the last rep, bend your knees, back flat, and set the dumbbells back on the bench. Never drop them.',
  mistake: { fault: 'Elbows drift forward', fix: 'elbows at sides; drifting? 2.5 lb lighter', parts: ['elbow'] },
  tooHeavy: 'your elbows drift forward or your body swings: 2.5 lb lighter on the dial.',
  supports: [],
  sources: [],
  kit: (j, card) => (onBench(card) ? bench(PICK_BENCH) : []),
  hold: (j, card) => (onBench(card) ? { near: dbFlat(j), far: dbFlat(j, 'far') } : { near: hammerDb(j), far: hammerDb(j, 'far') }),
  cards: {
    setup: {
      // two steps (r4): lift them off the bench end knees bent, back flat; then stand tall
      frames: [
        { pose: pick, say: 'Knees bent, back flat' },
        { pose: bottom, say: 'Stand tall, palms in' },
      ],
    },
    start: {
      pose: bottom,
      say: 'Arms straight at your sides, palms facing in, elbows by your ribs. Both arms move together.',
      cues: [
        { word: 'Arms\nstraight', part: 'hands', at: [134, 126] },
        { word: 'Elbows by\nyour ribs', part: 'elbow', at: [6, 84] },
        { word: 'Stand\ntall', part: 'chest', at: [6, 46] },
      ],
      extra: (j) => [...lime(j), ...gripInset(118, 34, 'in', 'palms face in')],
    },
    top: {
      pose: top,
      ghost: 'start',
      depthAt: { x0: 130, x1: 162, y: 54 },
      cues: [
        { word: 'Elbows at\nyour sides', part: 'elbow', at: [6, 92] },
        { word: 'Wrists straight,\npalms in', part: 'hands', at: [96, 150] },
      ],
      arrows: [{ a: [150, 122], b: [162, 70], bow: 16, label: 'up\n1 s', at: [170, 98] }],
      extra: lime,
    },
    down: {
      pose: standSide(curlHand(22, { upperDeg: 0 })),
      ghost: 'top',
      cues: [
        { word: 'Arms straight,\nno bounce', part: 'hands', at: [104, 150] },
        { word: 'Body\nstill', part: 'back', at: [6, 110] },
      ],
      arrows: [{ a: [152, 56], b: [142, 108], bow: -18, label: 'down\n2 s', at: [162, 80] }],
      extra: lime,
    },
    finish: {
      title: 'Set them down',
      pose: pick,
      cues: [
        { word: 'Back flat', part: 'back', at: [6, 84] },
        { word: 'Bend the\nknees', part: 'knee', at: [6, 150] },
        { word: 'Back on\nthe pad', part: 'hands', at: [154, 92] },
      ],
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
