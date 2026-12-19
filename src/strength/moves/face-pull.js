/**
 * Band face pull: the band anchored in a door at face height, an end in
 * each hand; pull to the face with the elbows high and back. The rep starts
 * with the arms straight (starts: 'bottom'): pull (1 s), then arms out
 * (2 s). The anchor goes on the side the door closes toward, door shut. Move file format:
 * docs/strength-moves.md. Cues are standard coaching cues, not trial
 * results.
 */
import { leg, arm, add, ghost } from '../figure.js';
import { paint, doorAnchor, taut } from '../figure-pulls.js';

const ANCHOR = [186, 44];
const FEET = { near: leg([78, 177], 0, -1), far: leg([72, 177], 0, -1) };
const stand = (wrist, bend = -1, more = {}) => ({ hip: [72, 101], lean: 0, head: 0, legs: FEET, arms: { near: arm(wrist, bend), far: arm(add(wrist, [-3, -1]), bend) }, ...more });

const pulled = stand([70, 36]); // hands beside the ears, higher than the elbows; elbows high and back
const straight = stand([125, 48], 1);

export default {
  id: 'face-pull',
  short: 'Face pull',
  starts: 'bottom',
  scale: 0.86, // the hands end up by the ears: room under the title
  muscles: [], // painted through hold (figure-pulls.js): rear delts
  paint: ['rear-delts'],
  tempo: { down: 2, up: 1 },
  setup: 'Band in a shut, locked door at face height, on the side it closes toward. An end in each hand, palms down; step back.',
  depth: 'hands beside your ears, higher than your elbows',
  up: 'pull toward your face, pulling the band apart: hands end beside your ears, knuckles back, higher than your elbows.',
  down: 'let your arms go straight toward the door, slowly, band still a little tight.',
  mistake: { fault: 'Elbows drop into a row', fix: 'elbows high, hands by ears', parts: ['elbow'] },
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
      // pulling then shuts the door harder, so the anchor can't slip out
      extra: () => [
        { k: 'text', at: [180, 112], s: 'door shut', size: 9, c: 'cyan', anchor: 'end', weight: 800 },
        { k: 'text', at: [180, 123], s: '+ locked', size: 9, c: 'cyan', anchor: 'end', weight: 800 },
      ],
    },
    start: {
      pose: straight,
      say: 'Arms straight toward the door, palms down, band a little tight. Stand tall; don\'t arch your back.',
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
      depthAt: { x0: 56, x1: 88, y: 36 },
      cues: [
        { word: 'Hands by ears,\nknuckles back', part: 'hands', at: [96, 66] },
        { word: 'Elbows\nhigh', part: 'elbow', at: [8, 100] },
      ],
      arrows: [{ a: [160, 112], b: [112, 112], label: 'pull\n1 s', at: [136, 134], anchor: 'middle' }],
    },
    down: {
      pose: stand([98, 44], 1),
      verb: 'arms out',
      ghost: 'top',
      cues: [{ word: 'Slow, in\ncontrol', part: 'hands', at: [118, 76] }, { word: 'No arching\nback', part: 'chest', at: [8, 100] }],
      arrows: [{ a: [112, 112], b: [160, 112], label: 'arms out\n2 s', at: [136, 134], anchor: 'middle' }],
    },
    mistake: {
      // elbows drop to the sides and the hands go to the chest: a row, not a face pull
      pose: stand([88, 64], 1),
      behind: () => ghost([{ k: 'circle', at: [70, 36], r: 5.5, c: 'ghost' }]),
    },
  },
};
