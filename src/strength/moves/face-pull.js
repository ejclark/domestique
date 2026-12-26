/**
 * Band face pull: the band's middle looped round a sturdy post at about
 * face height (never a door handle), a handle in each hand; pull to the face with the elbows high and
 * back. The rep starts with the arms straight (starts: 'bottom'): pull
 * (1 s), then arms out (2 s). The usual anchor is a door anchor strap,
 * which isn't in the owner's kit (kit-facts.md): the Set up card says so
 * and gives the post, or the band pull-apart instead; it is off the plan
 * until he has one (Day B does the rear-delt fly). The Finish card steps
 * in until the band goes slack, then lifts it off. Move file format:
 * docs/strength-moves.md. Cues are standard coaching cues, not trial
 * results.
 */
import { leg, arm, add, ghost, band } from '../figure.js';
import { paint, postAnchor, taut } from '../figure-pulls.js';

const ANCHOR = [186, 38]; // about face height
const FEET = { near: leg([78, 177], 0, -1), far: leg([72, 177], 0, -1) };
const stand = (wrist, bend = -1, more = {}) => ({ hip: [77, 98], lean: 0, head: 0, legs: FEET, arms: { near: arm(wrist, bend), far: arm(add(wrist, [-3, -1]), bend) }, ...more });

const pulled = stand([74, 31]); // hands beside the ears, well above the elbows; elbows high and back
// the upper arms point out to the sides at the top (out of the side view's plane), so their bend is drawn as set: free
for (const s of ['near', 'far']) pulled.arms[s].free = true;
const straight = stand([130, 41], 1); // arms straight at the band, about face height
/** The way out: a step toward the post, the band slack. */
const slack = { ...stand([150, 52], 1), hip: [100, 98], legs: { near: leg([101, 177], 0, -1), far: leg([95, 177], 0, -1) } };

export default {
  id: 'face-pull',
  short: 'Face pull',
  starts: 'bottom',
  scale: 0.86, // the hands end up by the ears: room under the title
  muscles: [], // painted through hold (figure-pulls.js): rear delts
  paint: ['rear-delts'],
  tempo: { down: 2, up: 1 },
  setup: 'Needs a door anchor strap (not in your kit yet). For now: band round a sturdy post about face height, never a door handle.',
  depth: 'hands beside your ears, above your elbows',
  up: 'pull toward your face and apart; turn your thumbs back as you pull. Hands end beside your ears, above your elbows.',
  down: 'let your arms go straight toward the post, slowly, standing tall, no arching back, band still a little tight.',
  // r7: one claim: with no anchor the plan swaps in the rear-delt fly (library alt), so the card says the same
  finish: 'After the last rep, step toward the post until the band goes slack, then lift it off. No post? Do the rear-delt fly.',
  mistake: { fault: 'Elbows drop into a row', fix: 'elbows high, hands up by your ears', parts: ['elbow'] },
  tooHeavy: 'the elbows drop or you lean back: the medium band, or step closer to the post.',
  supports: [],
  sources: [],
  kit: (j, card) => [...postAnchor(...ANCHOR), ...(card === 'finish' ? [...band(j.far.wrist, ANCHOR, -10).map((p) => ({ ...p, c: 'far' })), ...band(j.near.wrist, ANCHOR, -12)]
    : [...taut(j.far.wrist, ANCHOR, true), ...taut(j.near.wrist, ANCHOR)])],
  hold: (j, card) => ({ near: paint(j, card, ['rear-delts']), far: [] }),
  cards: {
    setup: {
      pose: straight,
      cues: [
        { word: 'Handle in\neach hand', part: 'hands', at: [96, 84] },
        { word: 'Step back,\nband tight', part: 'foot', at: [104, 160] },
      ],
      extra: () => [
        { k: 'text', at: [178, 116], s: 'sturdy post,', size: 9, c: 'cyan', anchor: 'end', weight: 800 },
        { k: 'text', at: [178, 127], s: 'face high,', size: 9, c: 'cyan', anchor: 'end', weight: 800 },
        { k: 'text', at: [178, 138], s: 'no door handle', size: 9, c: 'cyan', anchor: 'end', weight: 800 },
      ],
    },
    start: {
      pose: straight,
      say: 'Check the band for nicks. Arms straight to the post, band a little tight. Stop while you could still do 2-3 more good reps.',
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
    finish: {
      pose: slack,
      title: 'Step in',
      cues: [
        { word: 'Step toward\nthe post', part: 'foot', at: [110, 150] },
        { word: 'Band slack', part: 'hands', at: [118, 92] },
      ],
    },
    mistake: {
      // elbows drop to the sides and the hands go to the chest: a row, not a face pull
      pose: stand([93, 64], 1),
      behind: () => ghost([{ k: 'circle', at: [74, 31], r: 5.5, c: 'ghost' }]),
    },
  },
};
