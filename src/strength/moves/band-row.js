/**
 * Seated band row: sit tall on the floor, legs out, the band looped round
 * the soles; row the ends to the ribs. The rep starts with the arms straight
 * (starts: 'bottom'): pull (1 s), then arms out (2 s). Move file format: docs/strength-moves.md. Cues
 * are standard coaching cues, not trial results.
 */
import { leg, arm, blend, add, arrow, ghost } from '../figure.js';
import { paint, taut } from '../figure-pulls.js';

const ANKLE = [126, 174];
const SOLE = [130, 165]; // where the band wraps round the foot
const LEGS = { near: leg(ANKLE, -80, -1), far: leg(add(ANKLE, [-3, 0]), -80, -1) }; // heels down, toes up
const sit = (wrist, more = {}) => ({ hip: [48, 169], lean: 0, head: 0, legs: LEGS, arms: { near: arm(wrist, 1), far: arm(add(wrist, [-3, -2]), 1) }, ...more });

const pulled = sit([62, 138]);
const long = sit([100, 132]);

export default {
  id: 'band-row',
  short: 'Band row',
  starts: 'bottom',
  muscles: [], // painted through hold (figure-pulls.js): back
  paint: ['back'],
  tempo: { down: 2, up: 1 },
  setup: 'Sit tall on the floor, legs out, knees soft. Loop the band round the soles of your feet; a handle in each hand, palms in.',
  depth: 'elbows back past your sides, hands by your ribs, sitting tall',
  up: 'pull your elbows back past your sides and squeeze your shoulder blades together, shoulders down.',
  down: 'let the band draw your arms straight again, slowly, still sitting tall.',
  mistake: { fault: 'Leaning back to pull', fix: 'sit tall; leaning back means lighter band', parts: ['shoulder'] },
  supports: [],
  sources: [],
  kit: (j) => [...taut(add(j.far.wrist, [2, 0]), add(SOLE, [-3, 0]), true), ...taut(add(j.near.wrist, [2, 0]), SOLE)],
  hold: (j, card) => ({ near: paint(j, card, ['back']), far: [] }),
  cards: {
    setup: {
      pose: long,
      cues: [
        { word: 'Sit tall', part: 'chest', at: [80, 70] },
        { word: 'Band round\nyour soles', part: 'foot', at: [122, 118] },
      ],
    },
    start: {
      pose: long,
      say: 'Arms straight, the band a little tight. Sit tall, shoulders down.',
      cues: [
        { word: 'Arms\nstraight', part: 'hands', at: [96, 92] },
        { word: 'Sit tall', part: 'chest', at: [8, 50] },
      ],
    },
    top: {
      pose: pulled,
      verb: 'pull',
      ghost: 'start',
      depthAt: { x0: 46, x1: 80, y: 138 },
      cues: [
        { word: 'Elbows by\nyour sides', part: 'elbow', at: [92, 118] },
        { word: 'Squeeze\nblades', part: 'back', at: [8, 50] },
        { word: 'Shoulders\ndown', part: 'shoulder', at: [68, 44] },
      ],
      arrows: [{ a: [150, 86], b: [104, 86], label: 'pull\n1 s', at: [152, 62], anchor: 'middle' }],
    },
    down: {
      pose: blend(pulled, long, 0.5),
      verb: 'arms out',
      ghost: 'top',
      cues: [{ word: 'Slow', part: 'hands', at: [96, 104] }, { word: 'Still\nsitting tall', part: 'chest', at: [8, 50] }],
      arrows: [{ a: [104, 86], b: [150, 86], label: 'arms out\n2 s', at: [127, 62], anchor: 'middle' }],
    },
    mistake: {
      // the torso rocks back to drag the band; ghost: sitting tall
      pose: sit([70, 120], { lean: -28, head: 6 }),
      behind: () => ghost([{ k: 'cap', a: [48, 169], b: [48, 121], w: 25, c: 'ghost' }]),
      extra: () => [...arrow([58, 70], [22, 84], { c: 'amber', w: 3, dash: [4, 3], bow: 6 })],
    },
  },
};
