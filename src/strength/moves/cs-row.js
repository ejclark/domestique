/**
 * Chest-supported row: chest down on the incline bench, toes on the floor,
 * a dumbbell in each hand hanging straight down; row both to the sides of
 * the ribs. The pad stops the torso from heaving, so the back does the
 * work. The rep starts with the arms hanging (starts: 'bottom'): row (1 s),
 * then lower (2 s). Set up (fix list r4): step 2, lying on the pad and
 * lifting the first dumbbell, is the big figure; step 1, standing behind
 * the seat with the dumbbells on the floor, sits small in a panel. Move
 * file format: docs/strength-moves.md. Cues are standard coaching cues,
 * not trial results.
 */
import { bench, leg, arm, blend, add, ghost, arrow } from '../figure.js';
import { paint, dbEnd, miniSide, stepBadge } from '../figure-pulls.js';

const BENCH = { x0: 30, x1: 142, y: 140, incline: 45, hinge: 80 }; // back pad on its 45° notch
const LEGS = { near: leg([14, 167], 50, -1), far: leg([20, 167], 50, -1) }; // up on the toes behind the bench
const LEAN = 45; // torso along the 45° pad
const pose = (near, more = {}) => ({ hip: [77, 125], lean: LEAN, head: -6, legs: LEGS, arms: { near: arm(near, 1), far: arm(add(near, [4, -2]), 1) }, ...more });

const top = pose([92, 130]);
const hang = pose([111, 145.5]); // arms straight down from the shoulders
const pair = (j) => ({ near: dbEnd(j.near.wrist), far: dbEnd(j.far.wrist, { faint: true }) });
/** Where the dumbbells wait: on the floor under the front of the pad (a SelectTech head is about 9 in tall: centre 10 up). */
const FLOOR_DB = [118, 171];
/** Set up 1: standing behind the seat, hands empty, the dumbbells already on the floor under the pad's front. */
const standing = { hip: [24, 99], lean: 2, head: 0, legs: { near: leg([26, 177], 0, -1), far: leg([22, 177], 0, -1) }, arms: { near: arm([28, 104], 1), far: arm([25, 103], 1) } };
/** Set up 2 and the Finish: chest on the pad, one dumbbell in hand (just lifted, or about to go down), the other on the floor. */
const oneUp = pose([111, 145.5]);
const isStanding = (j) => j.hip[1] < 110;

export default {
  id: 'cs-row',
  short: 'Chest-supported row',
  starts: 'bottom',
  muscles: [], // painted through hold (figure-pulls.js): back
  paint: ['back'],
  tempo: { down: 2, up: 1 },
  bench: 'Bench: back pad to the 3rd notch up from flat, seat flat.',
  setup: 'Back pad on the 3rd notch up from flat (45°), seat flat, dumbbells on the floor. Chest down, head clear; lift one at a time.',
  depth: 'elbows back past your ribs, chest still on the pad',
  up: 'pull both elbows back past your ribs and squeeze your shoulder blades together.',
  down: 'let your arms hang straight down again, chest still on the pad.',
  finish: 'Chest still on the pad, set the dumbbells on the floor one at a time. Then stand up off the bench.',
  mistake: { fault: 'Chest lifts off the pad', fix: 'chest stays down, or 2.5 lb lighter', parts: ['chest'] },
  tooHeavy: 'the chest lifts off the pad to swing them: 2.5 lb lighter. Put them back in the cradles and turn the dials.',
  supports: [],
  sources: [],
  // set up and finish: the dumbbells that aren't in a hand sit on the floor under the pad's front
  kit: (j, card) => [...bench(BENCH),
    ...(card === 'setup' || card === 'finish' ? dbEnd(FLOOR_DB, { faint: true }) : []),
    ...(card === 'setup' && isStanding(j) ? dbEnd(add(FLOOR_DB, [-14, 0])) : [])],
  hold: (j, card) => {
    if (card === 'setup' || card === 'finish') return { near: isStanding(j) ? [] : dbEnd(j.near.wrist), far: [] };
    const p = pair(j);
    return { near: [...paint(j, card, ['back']), ...p.near], far: p.far };
  },
  cards: {
    setup: {
      // 2, the big figure: chest on the pad, the first dumbbell just lifted, the other still on the floor
      pose: oneUp,
      cues: [
        { word: 'Chest on pad,\nhead clear', part: 'chest', at: [96, 44] },
        { word: 'One, then\nthe other', part: 'hands', at: [124, 112] },
      ],
      // 1, small: standing behind the seat, the dumbbells waiting on the floor under the pad's front
      extra: () => [
        ...miniSide(standing, 4, 34, 76, 86, { label: 'stand behind', src: [-22, 20, 150, 182],
          more: () => [...bench(BENCH), ...dbEnd(FLOOR_DB, { faint: true }), ...dbEnd(add(FLOOR_DB, [-14, 0]))] }),
        ...stepBadge(14, 44, 1),
        ...arrow([62, 124], [76, 136], { w: 3 }),
        ...stepBadge(90, 112, 2),
      ],
    },
    start: {
      pose: hang,
      say: 'Arms hang straight down, palms in, chest on the pad. Stop each set while you could still do 2-3 more good reps.',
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
      // name the dashed line: where the elbow stops
      extra: () => [
        { k: 'text', at: [60, 104], s: 'elbow', size: 9, c: 'cyan', anchor: 'end', weight: 800 },
        { k: 'text', at: [60, 114], s: 'stops here', size: 9, c: 'cyan', anchor: 'end', weight: 800 },
      ],
      cues: [
        { word: 'Elbows back\npast your ribs', part: 'elbow', at: [8, 52] },
        { word: 'Shoulders\ndown', part: 'shoulder', at: [126, 44] },
        { word: 'Chest stays\non the pad', part: 'chest', at: [124, 112] },
      ],
      arrows: [{ a: [178, 168], b: [178, 120], label: 'row\n1 s', at: [170, 150], anchor: 'end' }],
    },
    down: {
      pose: blend(top, hang, 0.5),
      verb: 'lower',
      ghost: 'top',
      cues: [{ word: 'Slow, arms\nget long', part: 'hands', at: [130, 104] }, { word: 'Chest still\non the pad', part: 'chest', at: [8, 52] }],
      arrows: [{ a: [178, 120], b: [178, 168], label: 'lower\n2 s', at: [170, 150], anchor: 'end' }],
    },
    finish: {
      pose: oneUp,
      title: 'Put them down',
      cues: [
        { word: 'One at\na time', part: 'hands', at: [138, 104] },
        { word: 'Chest stays\non the pad', part: 'chest', at: [8, 52] },
      ],
      arrows: [{ a: [150, 128], b: [150, 160], label: '', at: [150, 128] }],
    },
    mistake: {
      // the chest comes up off the pad to swing the weight; ghost: where the chest should stay
      behind: (j) => ghost([{ k: 'cap', a: [77, 125], b: add([77, 125], [33.9, -33.9]), w: 25, c: 'ghost' }]),
      pose: pose([94, 112], { lean: 26, head: -2 }),
    },
  },
};
