/**
 * Hanging from a bar, for the lifts done on one (moves/pull-up.js, chin-up.js): the bar seen from its end in a door frame, and a body
 * that hangs from two still hands. Pose units; the moves shrink the whole of it (SMALL), so arms overhead stay under the title.
 */
import { leg, arm, add } from './figure.js';
import { gear } from './rig.js';

export const SMALL = 0.74;
/** Where the hands hold: the bar's middle. */
export const BAR = [100, 16];
const FRAME = 13; // half the depth of the door frame it sits in, seen from the side

/** The door frame behind him, and what holds the bar in it: a rail from post to post, with the bar under its middle. */
export const frame = () => [
  ...[-FRAME, FRAME].map((x) => ({ k: 'line', pts: [[BAR[0] + x, 0], [BAR[0] + x, 182]], w: 2, c: 'ghost' })),
  { k: 'line', pts: [[BAR[0] - FRAME - 3, BAR[1] - 13], [BAR[0] + FRAME + 3, BAR[1] - 13]], w: 4, c: 'kit' },
  { k: 'line', pts: [[BAR[0], BAR[1] - 13], BAR], w: 3, c: 'kit' },
];
/** The bar end-on, in his fists: it never moves, he does. */
export const bar = () => gear([{ k: 'circle', at: BAR, r: 5, c: 'kit' }], { kind: 'bar', at: BAR, still: true });
/** Its near end, which sticks out past his hand toward you. */
export const barEnd = () => [{ k: 'circle', at: BAR, r: 3.4, c: 'kit', stroke: 'bg', sw: 1.6 }];

/**
 * He hangs with bent knees, shins behind him, so his feet stay clear of the floor in a doorway.
 * @param {number[]} hip @param {number} lean back is minus @param {{head?: number, knees?: number}} [o] knees: how far they come forward, units
 */
export function hang(hip, lean, { head = 2, knees = 0, ...more } = {}) {
  const ankle = add(hip, [-27 + knees * 1.6, 41.4 - knees * 0.35]);
  return {
    hip, lean, head,
    legs: { near: leg(ankle, 118, -1), far: leg(add(ankle, [-3, -1]), 118, -1) },
    arms: { near: arm(BAR, 1), far: arm(BAR, 1) },
    ...more,
  };
}

/** Long arms, shoulders set: the bottom of the rep. */
export const LONG = hang([98, 118.4], 0);
/** Chin over the bar, chest close to it: the top. */
export const OVER = hang([92, 77], -12, { head: 8 });
/** On a chair with the feet, the hands on the bar: how the first one starts. */
export const CHAIR = { x0: 74, x1: 118, y: 156 };
export const chair = () => ['x0', 'x1'].map((x) => ({ k: 'line', pts: [[CHAIR[x], CHAIR.y], [CHAIR[x], 182]], w: 3, c: 'kit' })).concat({ k: 'line', pts: [[CHAIR.x0 - 2, CHAIR.y + 1], [CHAIR.x1 + 2, CHAIR.y + 1]], w: 4, c: 'kit' });
/** Chin at the height of the bar, as a dashed line. */
export const LEVEL = { x0: 78, x1: 128, y: BAR[1] };
