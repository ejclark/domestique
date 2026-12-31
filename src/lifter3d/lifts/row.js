/** One-arm dumbbell row: left knee and hand on the flat bench, right foot on the floor; the elbow goes to the back pocket, the weight hangs from it. */
import { legTo, flat, reachTo, openHand, spin } from './kit.js';
import { facing, planted } from '../rig.js';
import { mix, clamp, rad, deg } from '../maths.js';
import { fingers } from './hands.js';
import { rowArm, glide, early, braced, FLAT } from './family-pulls.js';

// Built facing -x and turned round at the end, so his right side is near a camera at +z and the far end of the back pad is ahead of him.
const MID = -0.17; // the middle of his body along z: the working shoulder hangs well clear of the pad's edge
const LEAN = -81, HIPS = [-0.06, 0.921, MID], TURN = [2.4, -1.4];
/** The mistake: he heaves the weight up about the shoulder he leans on. That one stays where it is, so the chest swings up as far as it opens: HEAVE degrees round its own line, and `rise` of that line. */
const HEAVE = 29, rise = (open) => deg(Math.asin((0.28 * Math.sin(rad(open))) / 0.545));
export default {
  id: 'row', starts: 'bottom', faces: 'head', near: 'R', still: ['feet', 'hips'],
  beat: { down: 2.1, turn: 0.25, up: 1.2, top: 0.3 },
  bench: { incline: 0, seat: 0 }, kg: 12, gear: [{ kind: 'bell', hand: 'R' }], muscles: ['back'], lights: 'R',
  hands: (rig, solved) => fingers(rig, solved, 'L', FLAT),
  wrong: 'His chest swings up and opens to heave the weight up.',
  /** The pull's lever: how far the weight hangs from the shoulder, front to back. */
  work: (s) => { const j = s.joints.R; return clamp(0.35 + 0.65 * Math.abs(j.elbow[0] - j.shoulder[0]) / 0.25); },
  pose(k, { push, breath, wrong = 0 }) {
    // the working shoulder sinks with the weight and is drawn up with it: the ribs turn, the hips a third as much, the head hardly
    const base = mix(TURN[0], TURN[1], mix(k, early(k), 0.4)), open = HEAVE * wrong * k, turn = base - open, up = rise(open), lean = LEAN + braced(k, { push, breath }) + up, chest = facing(lean, { twist: turn });
    return spin({
      hips: HIPS, pelvis: facing(LEAN - 2 + up * 0.6, { twist: base * 0.3 }), chest, head: facing(lean + 5, { twist: turn * 0.4 }),
      blades: { back: 0, up: 0 },
      arms: {
        R: { ...rowArm('R', k, { back: 86, out: [4, 17 + 13 * wrong] }), blade: glide(k, { from: -14, to: 17 }) },
        L: { ...reachTo([-0.592, 0.458, MID + 0.19], [0.6, 0, 0.5], openHand([-1, 0.03, -0.12], [0.04, -1, -0.11], -0.09)), blade: { back: -5 + 3.2 * k, up: 2 } },
      },
      legs: {
        L: { ankle: [0.37, 0.457, MID + 0.1], pole: [-1, -0.2, 0], foot: planted('L', 0, 145) },
        R: legTo('R', flat('R', 0.225, 0.36, 16)),
      },
    }, 180);
  },
  camera: { three: [-0.28, 0.42, 1] },
  sourced: [
    'back near level, shoulders a little higher than the hips, and still: nfpt-row, cleveland-row, ace-one-arm-row',
    'elbow close to the ribs, to about level with the back: vasconcelos-row-angle (effort), lifetime-row, gentilcore-row (coaching)',
    'forearm hangs straight down like a rope: nfpt-row (coaching)',
    'support hand under its shoulder, arm long: ace-one-arm-row, gentilcore-row (coaching)',
  ],
  ours: [
    'the shoulder blade slides 14 degrees forward at the bottom and 17 back at the top; it starts before the elbow does',
    'the chest turns 4 degrees between the ends of the rep, with the weight, and tips 1 to 2 as he braces and breathes',
    'standing foot stepped back and out so the thigh stays clear of the weight; shin lies on the pad, foot off its end',
  ],
};
