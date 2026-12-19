/**
 * EZ-bar curl, standing, palms up on the angled grips, seen side-on: the
 * light plate shows as a small ring at the hands. Set up picks the bar up
 * off the end of the bench by bending the knees, back flat (figure-arms.js
 * pickupPose),
 * the rep starts at the bottom (arms straight, bar at the thighs), and the
 * Finish card sets it back down the same way. Move file format:
 * docs/strength-moves.md; arm parts: figure-arms.js. Cues are standard
 * coaching cues, not trial results (no source in sources.js covers form).
 */
import { add, arrow, bench } from '../figure.js';
import { biceps, standSide, curlHand, ezLight, pickupPose, ezGripPanel, PICK_BENCH } from '../figure-arms.js';

const bottom = standSide(curlHand(84), { farOff: [-2, 0] });
const top = standSide(curlHand(-62, { upperDeg: 3 }), { farOff: [-2, 0] }); // forearms near vertical, elbows still by the sides (r3)
const pick = pickupPose();
const lime = (j) => biceps(j);
const onBench = (card) => card === 'setup' || card === 'finish';
const gripPanel = () => ezGripPanel(118, 34, 'palms up');

export default {
  id: 'ez-curl',
  short: 'EZ curl',
  starts: 'bottom',
  muscles: [], // biceps: drawn lime by figure-arms.js biceps()
  tempo: { down: 2, up: 1 },
  setup: 'Clips on. Bend your knees, back flat, grab the outer angles palms up, stand. Pick a weight that leaves 2-3 reps in the tank.',
  depth: 'curl until your forearms are nearly upright, the bar near your upper chest',
  up: 'curl until your forearms are nearly upright. Elbows by your sides, wrists straight, body still.',
  down: 'lower slowly until your arms are straight, the bar back at your thighs.',
  finish: 'Bar to your thighs. Then bend your knees, back flat, and set it back on the bench.',
  mistake: { fault: 'Leaning back to lift', fix: 'elbows pinned; leaning? Go lighter', parts: ['back'] },
  supports: [],
  sources: [],
  kit: (j, card) => (onBench(card) ? bench(PICK_BENCH) : []),
  hold: (j) => ({ near: ezLight(add(j.near.wrist, [1, 1])), far: [] }),
  cards: {
    setup: {
      // two steps: knees bend to take the bar off the bench end, then stand tall with it
      frames: [
        { pose: pick, say: 'Bend knees, grab the bar' },
        { pose: bottom, say: 'Stand tall, bar at thighs' },
      ],
    },
    start: {
      pose: bottom,
      say: 'Arms straight, bar resting at your thighs, palms up, elbows close to your ribs.',
      cues: [
        { word: 'Arms\nstraight', part: 'hands', at: [138, 126] },
        { word: 'Elbows by\nyour ribs', part: 'elbow', at: [6, 84] },
      ],
      extra: (j) => [...lime(j), ...gripPanel()],
    },
    top: {
      pose: top,
      ghost: 'start',
      depthAt: { x0: 132, x1: 164, y: 54 },
      cues: [
        { word: 'Elbows by\nyour sides', part: 'elbow', at: [6, 92] },
        { word: 'Body\nstill', part: 'hips', at: [6, 140] },
        { word: 'Wrists\nstraight', part: 'hands', at: [130, 140] },
      ],
      arrows: [{ a: [152, 124], b: [164, 78], bow: 16, label: 'up\n1 s', at: [170, 104] }],
      extra: lime,
    },
    down: {
      pose: standSide(curlHand(22), { farOff: [-2, 0] }),
      ghost: 'top',
      cues: [
        { word: 'Slow, all\nthe way', part: 'hands', at: [130, 142] },
        { word: 'No lean\nback', part: 'back', at: [6, 110] },
      ],
      arrows: [{ a: [146, 60], b: [140, 106], bow: -14, label: 'down\n2 s', at: [160, 82] }],
      extra: lime,
    },
    finish: {
      title: 'Set it down',
      pose: pick,
      cues: [
        { word: 'Back\nflat', part: 'back', at: [6, 60] },
        { word: 'Bend the\nknees', part: 'knee', at: [6, 130] },
        { word: 'Bar back on\nthe bench', part: 'hands', at: [112, 100] },
      ],
    },
    mistake: {
      // torso thrown back, hips forward, to heave the bar up
      pose: standSide([118, 72], { hip: [104, 98], lean: -16, head: 8, farOff: [-2, 0] }),
      extra: () => arrow([80, 64], [58, 74], { c: 'amber', w: 3, dash: [4, 3], bow: 6 }),
    },
  },
};
