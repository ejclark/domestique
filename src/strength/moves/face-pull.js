/**
 * Band face pull: the band's middle looped round a sturdy post at chest
 * height, a handle in each hand; pull to the face with the elbows high and
 * back. The rep starts with the arms straight (starts: 'bottom'): pull
 * (1 s), then arms out (2 s). The usual anchor is a door anchor strap,
 * which isn't in the owner's kit (kit-facts.md): the Set up card says so
 * and gives the post, or the band pull-apart instead. Move file format:
 * docs/strength-moves.md. Cues are standard coaching cues, not trial
 * results.
 */
import { leg, arm, add, ghost } from '../figure.js';
import { paint, postAnchor, taut } from '../figure-pulls.js';

const ANCHOR = [186, 60]; // chest height
const FEET = { near: leg([78, 177], 0, -1), far: leg([72, 177], 0, -1) };
const stand = (wrist, bend = -1, more = {}) => ({ hip: [77, 98], lean: 0, head: 0, legs: FEET, arms: { near: arm(wrist, bend), far: arm(add(wrist, [-3, -1]), bend) }, ...more });

const pulled = stand([74, 31]); // hands beside the ears, well above the elbows; elbows high and back
const straight = stand([130, 58], 1); // arms straight at the band, chest height

export default {
  id: 'face-pull',
  short: 'Face pull',
  starts: 'bottom',
  scale: 0.86, // the hands end up by the ears: room under the title
  muscles: [], // painted through hold (figure-pulls.js): rear delts
  paint: ['rear-delts'],
  tempo: { down: 2, up: 1 },
  setup: 'Needs a door anchor strap (not in your kit yet). For now: band round a sturdy post at chest height, or do pull-aparts.',
  depth: 'hands beside your ears, above your elbows',
  up: 'pull toward your face and apart: hands end beside your ears, above your elbows, thumbs pointing back.',
  down: 'let your arms go straight toward the post, slowly, band still a little tight.',
  mistake: { fault: 'Elbows drop into a row', fix: 'elbows high, hands up by your ears', parts: ['elbow'] },
  supports: [],
  sources: [],
  kit: (j) => [...postAnchor(...ANCHOR), ...taut(j.far.wrist, ANCHOR, true), ...taut(j.near.wrist, ANCHOR)],
  hold: (j, card) => ({ near: paint(j, card, ['rear-delts']), far: [] }),
  cards: {
    setup: {
      pose: straight,
      cues: [
        { word: 'Handle in\neach hand', part: 'hands', at: [96, 84] },
        { word: 'Step back,\nband tight', part: 'foot', at: [104, 150] },
      ],
      extra: () => [
        { k: 'text', at: [178, 112], s: 'sturdy post,', size: 9, c: 'cyan', anchor: 'end', weight: 800 },
        { k: 'text', at: [178, 123], s: 'chest high', size: 9, c: 'cyan', anchor: 'end', weight: 800 },
      ],
    },
    start: {
      pose: straight,
      say: 'Arms straight toward the post, palms down, band a little tight. Stand tall. Pick a band that leaves 2-3 reps in the tank.',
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
      depthAt: { x0: 61, x1: 93, y: 31 },
      cues: [
        { word: 'Hands above\nelbows,\nthumbs back', part: 'hands', at: [104, 96] },
        { word: 'Elbows\nhigh', part: 'elbow', at: [8, 100] },
      ],
      arrows: [{ a: [160, 128], b: [112, 128], label: 'pull\n1 s', at: [136, 150], anchor: 'middle' }],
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
      behind: () => ghost([{ k: 'circle', at: [74, 31], r: 5.5, c: 'ghost' }]),
    },
  },
};
