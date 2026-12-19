/**
 * EZ-bar hip thrust: upper back on the bench's long edge (the bench seen
 * end-on, its long side against a wall so it can't slide), the bar lifted
 * over the legs (small plates don't roll over the thighs) onto a thick pad
 * on the hip crease, the bar's straight middle on the hips, feet flat. The rep starts with the
 * hips down and drives up until the body is flat from knees to shoulders.
 * Move file format: docs/strength-moves.md. Cues are standard coaching
 * cues, not trial results (no source in sources.js covers form). The
 * poses are shared with the dumbbell hip thrust (db-hip-thrust.js).
 */
import { bench, leg, arm, blend, add, front, mul } from '../figure.js';
import { ghostPose, wall, thickPad, ezEndSmall } from '../figure-legs.js';

export const BENCH = { x0: 8, x1: 46, y: 143 };
const FEET = { near: leg([128, 177], 0, -1), far: leg([124, 177], 0, -1) };
/** A thrust pose: hip, torso lean, hands on the load at the hips. */
export const thrust = (hip, lean, hands, more = {}) => ({ hip, lean, head: 35, legs: FEET, ...more, arms: { near: arm(hands, 1), far: arm(add(hands, [-3, 0]), 1) } });
/** Where the load sits: on the hip crease, out from the belly side. */
export const onHips = (j, r) => add(j.hip, mul(front(j), r));
/** The bench against the wall: the wall stops it sliding back under the thrust. */
export const benchKit = () => [...wall({ labelAt: [10, 100] }), ...bench(BENCH)];

export const top = thrust([88, 136], -90, [88, 121]);
export const low = thrust([79, 164], -54.3, [87, 152]);
export const sit = thrust([62, 168], -10, [76, 165], { head: 5 });
/** Shared rep cards (start low, top flat, down), with the load's own cue words. */
export const repCards = {
  start: {
    pose: low,
    say: 'Hips down, bench edge just under your shoulder blades. Feet hip-width, set so your shins are upright at the top.',
    cues: [{ word: 'Edge under\nshoulder\nblades', part: 'shoulder', at: [6, 58] }, { word: 'Feet: shins\nupright on top', part: 'foot', at: [96, 60] }],
  },
  top: {
    pose: top,
    depthAt: { x0: 34, x1: 136, y: 116 },
    cues: [{ word: 'Chin tucked,\neyes forward', part: 'head', at: [6, 44] }, { word: 'Ribs down,\ntuck tailbone', part: 'chest', at: [6, 73] }, { word: 'Squeeze\nglutes', part: 'glutes', at: [106, 44] }],
    arrows: [{ a: [150, 104], b: [150, 56], label: 'up\n1 s', at: [194, 72], anchor: 'end' }],
  },
  down: {
    pose: blend(top, low, 0.45),
    ghost: 'top',
    cues: [{ word: 'Back pivots\non the edge', part: 'shoulder', at: [6, 62] }, { word: 'Heels\ndown', part: 'heel', at: [150, 140] }],
    arrows: [{ a: [150, 56], b: [150, 104], label: 'down\n2 s', at: [194, 70], anchor: 'end' }],
  },
};

export default {
  id: 'ez-hip-thrust',
  short: 'Hip thrust',
  starts: 'bottom',
  muscles: ['glutes', 'hamstrings'],
  tempo: { down: 2, up: 1 },
  setup: 'Bench long side against a wall. Sit. Lift the bar (don\'t roll it) onto a thick pad, its straight middle on your hips.',
  depth: 'knees, hips and shoulders in one line, no higher',
  up: 'drive through your heels until knees, hips and shoulders line up, no higher. Ribs down, tailbone tucked.',
  down: 'lower your hips until they are just above the floor, upper back still on the bench.',
  mistake: { fault: 'Low back arches', fix: 'ribs down; stop at a straight line', parts: ['back'] },
  supports: [],
  sources: [],
  kit: benchKit,
  hold: (j) => ({ near: [...thickPad(j), ...ezEndSmall(onHips(j, 25))], far: [] }),
  cards: {
    // getting in is the hard part: the bar goes on (on a thick pad) while sitting, then the back goes onto the edge
    setup: {
      pose: low,
      frames: [
        { pose: sit, say: 'Sit, bar on a thick pad on hips' },
        { pose: low, say: 'Shoulder blades on the bench edge' },
      ],
    },
    ...repCards,
    start: {
      ...repCards.start,
      say: 'Hips down, bench edge just under your shoulder blades, hands holding the bar just outside your hips. Shins upright at the top.',
      cues: [...repCards.start.cues, { word: 'Hands just\noutside hips', part: 'hands', at: [96, 104] }],
    },
    mistake: {
      behind: () => ghostPose(top), // the flat, shins-upright top behind the fault
      // the hips go past flat, the low back arches and the head tips back
      pose: thrust([90, 128], -104, [92, 113], { upper: -70, head: -30 }),
    },
  },
};
