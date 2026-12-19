/**
 * Chest-supported row: chest down on the incline bench, toes on the floor,
 * a dumbbell in each hand hanging straight down; row both to the sides of
 * the ribs. The pad stops the torso from heaving, so the back does the
 * work. Cards start at the top of the row, so the rep reads down (lower,
 * 2 s) then up (row, 1 s). Move file format: docs/strength-moves.md. Cues
 * are standard coaching cues, not trial results.
 */
import { bench, leg, arm, blend, add, ghost } from '../figure.js';
import { paint, dbEnd } from '../figure-pulls.js';

const BENCH = { x0: 30, x1: 142, y: 140, incline: 40, hinge: 80 };
const LEGS = { near: leg([14, 167], 50, -1), far: leg([20, 167], 50, -1) }; // up on the toes behind the bench
const pose = (near, more = {}) => ({ hip: [77, 125], lean: 50, head: -6, legs: LEGS, arms: { near: arm(near, 1), far: arm(add(near, [4, -2]), 1) }, ...more });

const top = pose([92, 130]);
const hang = pose([116, 147]);
const pair = (j) => ({ near: dbEnd(j.near.wrist), far: dbEnd(j.far.wrist, { faint: true }) });

export default {
  id: 'cs-row',
  short: 'Chest-supported row',
  muscles: [], // painted through hold (figure-pulls.js): back
  paint: ['back'],
  tempo: { down: 2, up: 1 },
  setup: 'Set the bench to a low incline. Lie chest-down, chin just over the top, toes on the floor. Let the dumbbells hang, palms in.',
  depth: 'arms hang straight down, shoulders let go a little, chest still on the pad',
  up: 'pull both elbows back past your ribs and squeeze your shoulder blades together.',
  mistake: { fault: 'Chest lifts off the pad', fix: 'chest down, lighter dumbbells', parts: ['chest'] },
  supports: [],
  sources: [],
  kit: () => bench(BENCH),
  hold: (j, card) => {
    const p = pair(j);
    return { near: [...paint(j, card, ['back']), ...p.near], far: p.far };
  },
  cards: {
    setup: {
      pose: hang,
      cues: [
        { word: 'Chest on\nthe pad', part: 'chest', at: [140, 112] },
        { word: 'Toes on\nthe floor', part: 'foot', at: [8, 92] },
        { word: 'Chin over\nthe top', part: 'head', at: [136, 50] },
      ],
    },
    start: {
      pose: top,
      say: 'Row both up first. Then lower over 2 s until your arms hang long.',
      cues: [{ word: 'Elbows back\nby your ribs', part: 'elbow', at: [8, 52] }, { word: 'Chest stays\non the pad', part: 'chest', at: [124, 112] }],
      arrows: [{ a: [178, 120], b: [178, 168], label: 'down\n2 s', at: [170, 150], anchor: 'end' }],
    },
    bottom: {
      pose: hang,
      depthAt: { x0: 98, x1: 142, y: 158 },
      cues: [
        { word: 'Arms hang\nstraight', part: 'hands', at: [140, 118] },
        { word: 'Chest still\non the pad', part: 'chest', at: [8, 60] },
      ],
    },
    up: {
      pose: blend(top, hang, 0.45),
      ghost: 'bottom',
      cues: [{ word: 'Squeeze shoulder\nblades together', part: 'back', at: [8, 52] }, { word: 'Elbows\nback', part: 'elbow', at: [8, 98] }],
      arrows: [{ a: [178, 168], b: [178, 120], label: 'up\n1 s', at: [170, 150], anchor: 'end' }],
    },
    mistake: {
      // the chest comes up off the pad to swing the weight; ghost: where the chest should stay
      behind: (j) => ghost([{ k: 'cap', a: [77, 125], b: add([77, 125], [36.8, -30.9]), w: 25, c: 'ghost' }]),
      pose: pose([94, 112], { lean: 26, head: -2 }),
    },
  },
};
