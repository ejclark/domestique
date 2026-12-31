/**
 * Hammer curl, standing, palms facing each other the whole time, seen
 * side-on: the dumbbell shows whole, its handle front to back at the
 * bottom and upright from forearm-level to the top (figure-arms.js
 * hammerDb), so it never reads as a palms-up curl. Set up is two steps:
 * out of the cradles and onto the floor beside your feet, then squat down,
 * back flat, to pick them up (fix list r7; figure-g4.js) and stand tall;
 * the rep starts at the bottom,
 * arms straight, and stops with the weights near the shoulders, the elbows at
 * the sides (r4: the words now say what the top drawing shows); the Finish
 * card sets them down the same way. Move file format:
 * docs/strength-moves.md; arm parts: figure-arms.js. Cues are standard
 * coaching cues, not trial results (no source in sources.js covers form).
 */
import { biceps, hammerDb, standSide, gripInset, hammerInset, curlHand, dbFlat } from '../figure-arms.js';
import { dbFloorPick, floorDbs, cradlesToFeet } from '../figure-g4.js';

const bottom = standSide(curlHand(84, { upperDeg: 0 }), { farOff: [-2, 0] });
const top = standSide(curlHand(-50, { upperDeg: 0 }), { farOff: [-1, 0] }); // elbow bent 140°, about as far as it folds; upper arm upright: plainly not the Don't card's drift
const pick = dbFloorPick(); // r7: off the floor, squatting, as its own step
const onFloor = (card) => card === 'setup' || card === 'finish';
const lime = (j) => biceps(j);

export default {
  id: 'hammer-curl',
  short: 'Hammer curl',
  starts: 'bottom',
  muscles: [], // biceps: drawn lime by figure-arms.js biceps()
  tempo: { down: 2, up: 1 },
  depth: 'curl until the weights are near your shoulders, elbows at your sides, palms still facing each other',
  up: 'curl both arms together until the weights are near your shoulders, palms in. Elbows at your sides.',
  // r5: the fix is the body cue; the exact lighter step is the Too heavy line under it
  mistake: { fault: 'Elbows drift forward', fix: 'elbows stay by your ribs', parts: ['elbow'] },
  supports: [],
  sources: [],
  kit: () => [],
  hold: (j, card) => (onFloor(card) ? { near: dbFlat(j), far: dbFlat(j, 'far') } : { near: hammerDb(j), far: hammerDb(j, 'far') }),
  cards: {
    setup: {
      // r7: where they come from first (out of the cradles, beside your feet), then the floor pick-up as its own step
      frames: [
        {
          pose: bottom,
          say: 'Out of the cradles, set them beside your feet',
          hold: () => ({ near: [], far: [] }),
          kit: () => [...cradlesToFeet(), ...floorDbs()],
        },
        {
          pose: pick,
          say: 'Squat down to pick them up, stand tall',
        },
      ],
    },
    start: {
      pose: bottom,
      extra: (j) => [...lime(j), ...gripInset(118, 34, 'in', 'palms face in')],
    },
    top: {
      pose: top,
      ghost: 'start',
      depthAt: { x0: 130, x1: 162, y: 54 },
      // r6: the grip from the front too (the coach read the side view as palms down)
      extra: (j) => [...lime(j), ...hammerInset(6, 34)],
    },
    down: {
      pose: standSide(curlHand(22, { upperDeg: 0 }), { farOff: [-2, 0] }),
      ghost: 'top',
      extra: (j) => [...lime(j), ...gripInset(6, 34, 'in', 'palms stay in')],
    },
    finish: {
      title: 'Set them down',
      pose: pick,
    },
    mistake: {
      // the upper arm swings forward, so the shoulder lifts the weight
      pose: standSide([136, 52], { farOff: [-6, 4] }),
      // r5 (coach): say which mark is right. Cyan: the upper arm and elbow where they belong, hanging
      // by the ribs; amber words by the drifted elbow (its amber ring is the fault mark).
      extra: () => [
        { k: 'line', pts: [[101, 52], [101, 76]], w: 2, c: 'cyan', dash: [4, 3] },
        { k: 'circle', at: [101, 80], r: 7, c: 'none', stroke: 'cyan', sw: 2 },
        { k: 'line', pts: [[94, 82], [70, 96]], w: 1.5, c: 'cyan' },
        { k: 'text', at: [8, 104], s: 'elbow here,', size: 11, c: 'cyan', anchor: 'start', weight: 800 },
        { k: 'text', at: [8, 117], s: 'by your ribs', size: 11, c: 'cyan', anchor: 'start', weight: 800 },
        { k: 'text', at: [128, 92], s: 'not out', size: 11, c: 'amber', anchor: 'start', weight: 800 },
        { k: 'text', at: [128, 105], s: 'in front', size: 11, c: 'amber', anchor: 'start', weight: 800 },
      ],
    },
  },
};
