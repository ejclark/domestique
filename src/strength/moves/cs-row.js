/**
 * Chest-supported row: chest down on the incline bench, toes on the floor,
 * a dumbbell in each hand hanging straight down; row both to the sides of
 * the ribs. The pad stops the torso from heaving, so the back does the
 * work. The rep starts with the arms hanging (starts: 'bottom'): row (1 s),
 * then lower (2 s). Move file format: docs/strength-moves.md. Cues
 * are standard coaching cues, not trial results.
 */
import { bench, leg, arm, blend, add, ghost } from '../figure.js';
import { paint, dbEnd } from '../figure-pulls.js';

const BENCH = { x0: 30, x1: 142, y: 140, incline: 40, hinge: 80 };
const LEGS = { near: leg([14, 167], 50, -1), far: leg([20, 167], 50, -1) }; // up on the toes behind the bench
const pose = (near, more = {}) => ({ hip: [77, 125], lean: 50, head: -6, legs: LEGS, arms: { near: arm(near, 1), far: arm(add(near, [4, -2]), 1) }, ...more });

const top = pose([92, 130]);
const hang = pose([114, 148.5]); // arms straight down from the shoulders
const pair = (j) => ({ near: dbEnd(j.near.wrist), far: dbEnd(j.far.wrist, { faint: true }) });
/** Where the dumbbells wait before you lie down: on the floor by the front of the bench. */
const waiting = [...dbEnd([150, 173]), ...dbEnd([162, 173], { faint: true })];

export default {
  id: 'cs-row',
  short: 'Chest-supported row',
  starts: 'bottom',
  muscles: [], // painted through hold (figure-pulls.js): back
  paint: ['back'],
  tempo: { down: 2, up: 1 },
  setup: 'Back pad at about 30-45°, dumbbells on the floor by its front. Lie chest-down, chin over the top, toes down; pick them up.',
  depth: 'elbows back past your ribs, chest still on the pad',
  up: 'pull both elbows back past your ribs and squeeze your shoulder blades together.',
  down: 'let your arms hang straight down again, chest still on the pad.',
  finish: 'Set the dumbbells down on the floor first, then climb off the bench.',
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
        { word: 'Chest on\nthe pad', part: 'chest', at: [140, 98] },
        { word: 'Toes on\nthe floor', part: 'foot', at: [8, 92] },
        { word: 'Chin over\nthe top', part: 'head', at: [132, 44] },
      ],
      extra: () => [
        ...waiting,
        { k: 'text', at: [194, 150], s: 'start here', size: 9, c: 'sub', anchor: 'end', weight: 700 },
      ],
    },
    start: {
      pose: hang,
      say: 'Arms hang straight down, palms facing in. Chest stays on the pad the whole set.',
      cues: [
        { word: 'Arms hang\nstraight', part: 'hands', at: [130, 110] },
        { word: 'Chest on\nthe pad', part: 'chest', at: [8, 52] },
      ],
    },
    top: {
      pose: top,
      verb: 'row',
      ghost: 'start',
      depthAt: { x0: 64, x1: 100, y: 108 },
      cues: [{ word: 'Elbows back\nby your ribs', part: 'elbow', at: [8, 52] }, { word: 'Chest stays\non the pad', part: 'chest', at: [124, 112] }],
      arrows: [{ a: [178, 168], b: [178, 120], label: 'row\n1 s', at: [170, 150], anchor: 'end' }],
    },
    down: {
      pose: blend(top, hang, 0.5),
      verb: 'lower',
      ghost: 'top',
      cues: [{ word: 'Slow, arms\nget long', part: 'hands', at: [130, 104] }, { word: 'Chest still\non the pad', part: 'chest', at: [8, 52] }],
      arrows: [{ a: [178, 120], b: [178, 168], label: 'lower\n2 s', at: [170, 150], anchor: 'end' }],
    },
    mistake: {
      // the chest comes up off the pad to swing the weight; ghost: where the chest should stay
      behind: (j) => ghost([{ k: 'cap', a: [77, 125], b: add([77, 125], [36.8, -30.9]), w: 25, c: 'ghost' }]),
      pose: pose([94, 112], { lean: 26, head: -2 }),
    },
  },
};
