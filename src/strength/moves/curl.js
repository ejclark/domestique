/**
 * Dumbbell curl, standing, palms forward, seen side-on. Set up is two
 * steps (fix list r7): out of the cradles and onto the floor beside your
 * feet, then squat down, back flat, to pick them up (figure-g4.js) and
 * stand tall; the rep starts at the
 * bottom, arms straight; the elbows stay at the ribs and the forearms do
 * the moving, up until the dumbbells are near the front of the shoulders; the Finish card sets them down the same way. The
 * dumbbell shows end-on (its handle points at you). Move file format:
 * docs/strength-moves.md; arm parts: figure-arms.js. Cues are standard
 * coaching cues, not trial results (no source in sources.js covers form).
 */
import { arrow } from '../figure.js';
import { biceps, dbInHand, PALMS_UP, standSide, gripInset, curlHand, dbFlat } from '../figure-arms.js';
import { dbFloorPick, floorDbs, cradlesToFeet } from '../figure-g4.js';

const bottom = standSide(curlHand(84, { upperDeg: 0 }), { farOff: [-2, 0] });
const top = standSide(curlHand(-48, { upperDeg: 0 }), { farOff: [-1, 0] }); // elbow bent 138°: about as far as a man's elbow folds
const pick = dbFloorPick(); // r7: off the floor, squatting, as its own step
const onFloor = (card) => card === 'setup' || card === 'finish';
const lime = (j) => biceps(j);

export default {
  id: 'curl',
  short: 'Curl',
  starts: 'bottom',
  muscles: [], // biceps: drawn lime by figure-arms.js biceps()
  tempo: { down: 2, up: 1 },
  grip: 'One dumbbell in each hand. Palms face forward, both arms together.',
  depth: 'curl until the dumbbells are near the front of your shoulders, elbows at your sides',
  up: 'curl both arms until the dumbbells are near your shoulders. Elbows at your sides, wrists straight, body still.',
  // r5: the fix is the body cue; the exact lighter step is the Too heavy line under it
  mistake: { fault: 'Swinging with your back', fix: 'stand still, elbows at your sides', parts: ['back'] },
  supports: [],
  sources: [],
  kit: () => [],
  hold: (j, card) => (onFloor(card) ? { near: dbFlat(j), far: dbFlat(j, 'far') } : { near: dbInHand(j, 'near', { yaw: PALMS_UP }), far: dbInHand(j, 'far', { yaw: PALMS_UP }) }),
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
          say: 'Squat down, palms facing your legs. Stand tall, then turn your palms forward',
        },
      ],
    },
    start: {
      pose: bottom,
      extra: (j) => [...lime(j), ...gripInset(118, 34, 'forward', 'palms forward')],
    },
    top: {
      pose: top,
      ghost: 'start',
      depthAt: { x0: 130, x1: 162, y: 54 },
      extra: lime,
    },
    down: {
      pose: standSide(curlHand(22, { upperDeg: 0 }), { farOff: [-2, 0] }),
      ghost: 'top',
      extra: lime,
    },
    finish: {
      title: 'Set them down',
      pose: pick,
    },
    mistake: {
      // torso thrown back, hips pushed forward to heave the weight up
      pose: standSide([118, 72], { hip: [104, 98], lean: -16, head: 8 }),
      extra: () => arrow([80, 64], [58, 74], { c: 'amber', w: 3, dash: [4, 3], bow: 6 }),
    },
  },
};
