/**
 * Band face pull: the band anchored in a door at face height, an end in
 * each hand; pull to the face with the elbows high and back. Cards start
 * at the end of the pull, so the rep reads out (arms straight, 2 s) then
 * pull (1 s); the card captions name these down and up. Move file format:
 * docs/strength-moves.md. Cues are standard coaching cues, not trial
 * results.
 */
import { leg, arm, add, ghost } from '../figure.js';
import { paint, doorAnchor, taut } from '../figure-pulls.js';

const ANCHOR = [186, 44];
const FEET = { near: leg([78, 177], 0, -1), far: leg([72, 177], 0, -1) };
const stand = (wrist, bend = -1, more = {}) => ({ hip: [72, 101], lean: 0, head: 0, legs: FEET, arms: { near: arm(wrist, bend), far: arm(add(wrist, [-3, -1]), bend) }, ...more });

const pulled = stand([72, 40]);
const straight = stand([125, 48], 1);

export default {
  id: 'face-pull',
  short: 'Face pull',
  muscles: [], // painted through hold (figure-pulls.js): rear delts
  paint: ['rear-delts'],
  tempo: { down: 2, up: 1 },
  setup: 'Anchor the band in a door at face height. An end in each hand, palms down. Step back until the band is tight, arms straight.',
  depth: 'arms straight toward the door, the band still a little tight',
  up: 'pull the band to your face, hands by your ears, elbows high and back.',
  mistake: { fault: 'Elbows drop into a row', fix: 'elbows high, pull to face', parts: ['elbow'] },
  supports: [],
  sources: [],
  kit: (j) => [...doorAnchor(...ANCHOR), ...taut(j.far.wrist, ANCHOR, true), ...taut(j.near.wrist, ANCHOR)],
  hold: (j, card) => ({ near: paint(j, card, ['rear-delts']), far: [] }),
  cards: {
    setup: {
      pose: straight,
      cues: [
        { word: 'Band at\nface height', part: 'head', at: [100, 76] },
        { word: 'Step back,\nband tight', part: 'foot', at: [104, 150] },
      ],
    },
    start: {
      pose: pulled,
      say: 'Pull to your face first. Then let your arms go straight over 2 s.',
      cues: [{ word: 'Elbows\nhigh', part: 'elbow', at: [8, 72] }, { word: 'Hands to\nyour face', part: 'hands', at: [104, 70] }],
      arrows: [{ a: [112, 112], b: [160, 112], label: 'arms out\n2 s', at: [136, 134], anchor: 'middle' }],
    },
    bottom: {
      pose: straight,
      depthAt: { x0: 108, x1: 142, y: 60 },
      cues: [
        { word: 'Arms\nstraight', part: 'hands', at: [118, 90] },
        { word: 'Ribs\ndown', part: 'chest', at: [8, 100] },
      ],
    },
    up: {
      pose: stand([77, 39]), // almost there: the elbow already high and back
      ghost: 'bottom',
      cues: [{ word: 'Elbows\nhigh', part: 'elbow', at: [8, 72] }, { word: 'Pull to\nyour face', part: 'hands', at: [118, 76] }],
      arrows: [{ a: [160, 112], b: [112, 112], label: 'pull\n1 s', at: [136, 134], anchor: 'middle' }],
    },
    mistake: {
      // elbows drop to the sides and the hands go to the chest: a row, not a face pull
      pose: stand([88, 64], 1),
      behind: () => ghost([{ k: 'circle', at: [72, 40], r: 5.5, c: 'ghost' }]),
    },
  },
};
