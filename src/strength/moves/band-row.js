/**
 * Seated band row: sit tall on the floor, legs out, the band looped round
 * the soles; row the ends to the ribs. Cards start at the end of the row,
 * so the rep reads out (arms out, 2 s) then pull (1 s); the card captions
 * name these down and up. Move file format: docs/strength-moves.md. Cues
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
  muscles: [], // painted through hold (figure-pulls.js): back
  paint: ['back'],
  tempo: { down: 2, up: 1 },
  setup: 'Sit tall on the floor, legs out, knees soft. Loop the band round the soles of your feet; an end in each hand, palms in.',
  depth: 'arms straight, the band still a little tight, sitting tall',
  up: 'pull your elbows back past your sides and squeeze your shoulder blades together.',
  mistake: { fault: 'Leaning back to pull', fix: 'sit tall, lighter band', parts: ['shoulder'] },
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
      pose: pulled,
      say: 'Row the band to your ribs first. Then let it draw your arms out over 2 s.',
      cues: [{ word: 'Elbows by\nyour sides', part: 'elbow', at: [80, 112] }, { word: 'Chest tall', part: 'chest', at: [8, 56] }],
      arrows: [{ a: [104, 86], b: [150, 86], label: 'arms out\n2 s', at: [127, 62], anchor: 'middle' }],
    },
    bottom: {
      pose: long,
      depthAt: { x0: 84, x1: 118, y: 132 },
      cues: [
        { word: 'Arms\nstraight', part: 'hands', at: [96, 92] },
        { word: 'Still\nsitting tall', part: 'chest', at: [8, 50] },
      ],
    },
    up: {
      pose: blend(pulled, long, 0.45),
      ghost: 'bottom',
      cues: [{ word: 'Squeeze shoulder\nblades together', part: 'back', at: [8, 50] }, { word: 'Elbows\nback', part: 'elbow', at: [66, 110] }],
      arrows: [{ a: [150, 86], b: [104, 86], label: 'pull\n1 s', at: [152, 62], anchor: 'middle' }],
    },
    mistake: {
      // the torso rocks back to drag the band; ghost: sitting tall
      pose: sit([70, 120], { lean: -28, head: 6 }),
      behind: () => ghost([{ k: 'cap', a: [48, 169], b: [48, 121], w: 25, c: 'ghost' }]),
      extra: () => [...arrow([58, 70], [22, 84], { c: 'amber', w: 3, dash: [4, 3], bow: 6 })],
    },
  },
};
