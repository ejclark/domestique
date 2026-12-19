/**
 * Band face pull: the band anchored in a door at face height, an end in
 * each hand; pull to the face with the elbows high and back. The rep starts
 * with the arms straight (starts: 'bottom'): pull (1 s), then arms out
 * (2 s). Only with a door anchor strap, through the hinge side of a shut,
 * locked door; the lifter stands where the door opens away, so pulling shuts it. Move file format:
 * docs/strength-moves.md. Cues are standard coaching cues, not trial
 * results.
 */
import { leg, arm, add, ghost } from '../figure.js';
import { paint, doorAnchor, taut } from '../figure-pulls.js';

const ANCHOR = [186, 44];
const FEET = { near: leg([78, 177], 0, -1), far: leg([72, 177], 0, -1) };
const stand = (wrist, bend = -1, more = {}) => ({ hip: [77, 98], lean: 0, head: 0, legs: FEET, arms: { near: arm(wrist, bend), far: arm(add(wrist, [-3, -1]), bend) }, ...more });

/** The door anchor strap's foam stopper, on the far side of the shut door. */
const STOPPER = [{ k: 'rect', x: 191, y: ANCHOR[1] - 7, w: 6, h: 14, rx: 2, c: 'panel', stroke: 'kit', sw: 2 }];

const pulled = stand([75, 35]); // hands beside the ears, higher than the elbows; elbows high and back
const straight = stand([130, 48], 1);

export default {
  id: 'face-pull',
  short: 'Face pull',
  starts: 'bottom',
  scale: 0.86, // the hands end up by the ears: room under the title
  muscles: [], // painted through hold (figure-pulls.js): rear delts
  paint: ['rear-delts'],
  tempo: { down: 2, up: 1 },
  setup: 'Door anchor strap in the hinge side of a shut, locked door, face high. Stand where the door opens away from you; step back.',
  depth: 'band at your nose, hands beside your ears, above your elbows',
  up: 'pull toward your face, pulling the band apart: band stops at your nose, thumbs end pointing back, hands above elbows.',
  down: 'let your arms go straight toward the door, slowly, band still a little tight.',
  mistake: { fault: 'Elbows drop into a row', fix: 'elbows high, band to nose height', parts: ['elbow'] },
  supports: [],
  sources: [],
  kit: (j) => [...doorAnchor(...ANCHOR), ...STOPPER, ...taut(j.far.wrist, ANCHOR, true), ...taut(j.near.wrist, ANCHOR)],
  hold: (j, card) => ({ near: paint(j, card, ['rear-delts']), far: [] }),
  cards: {
    setup: {
      pose: straight,
      cues: [
        { word: 'Band at\nface height', part: 'head', at: [100, 76] },
        { word: 'Step back,\nband tight', part: 'foot', at: [104, 150] },
      ],
      // pulling then shuts the door harder, so the anchor can't slip out
      extra: () => [
        { k: 'text', at: [180, 104], s: 'anchor strap,', size: 9, c: 'cyan', anchor: 'end', weight: 800 },
        { k: 'text', at: [180, 115], s: 'hinge side,', size: 9, c: 'cyan', anchor: 'end', weight: 800 },
        { k: 'text', at: [180, 126], s: 'door locked', size: 9, c: 'cyan', anchor: 'end', weight: 800 },
      ],
    },
    start: {
      pose: straight,
      say: 'Arms straight toward the door, palms down, band a little tight. Stand tall, shoulders down; don\'t arch your back.',
      cues: [
        { word: 'Arms\nstraight', part: 'hands', at: [118, 90] },
        { word: 'Stand tall', part: 'chest', at: [8, 100] },
      ],
    },
    top: {
      pose: pulled,
      title: 'Pulled in',
      verb: 'pull',
      ghost: 'start',
      depthAt: { x0: 61, x1: 93, y: 35 },
      cues: [
        { word: 'Band at nose,\nthumbs back', part: 'hands', at: [96, 66] },
        { word: 'Elbows\nhigh', part: 'elbow', at: [8, 100] },
      ],
      arrows: [{ a: [160, 112], b: [112, 112], label: 'pull\n1 s', at: [136, 134], anchor: 'middle' }],
    },
    down: {
      pose: stand([103, 44], 1),
      verb: 'arms out',
      ghost: 'top',
      cues: [{ word: 'Slow, in\ncontrol', part: 'hands', at: [118, 76] }, { word: 'No arching\nback', part: 'chest', at: [8, 100] }],
      arrows: [{ a: [112, 112], b: [160, 112], label: 'arms out\n2 s', at: [136, 134], anchor: 'middle' }],
    },
    mistake: {
      // elbows drop to the sides and the hands go to the chest: a row, not a face pull
      pose: stand([93, 64], 1),
      behind: () => ghost([{ k: 'circle', at: [75, 35], r: 5.5, c: 'ghost' }]),
    },
  },
};
