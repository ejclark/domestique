/**
 * The working muscles in ink: each one whole, in its own shape, laid on the limb it belongs to. One color (muscle-hue.js), stronger as
 * its load grows (load.js). Never amber, red or lime: those say something is wrong, or a mark was reached.
 *
 * A muscle is told by rows along a bone: [how far along, inner edge, outer edge], plus = the front of the limb.
 */
import { sub } from './figure.js';
import { trunk, legParts, armParts, smooth } from './anatomy.js';
import { path } from './ink-brush.js';

const band = (at, rows) => smooth([...rows.map(([u, , o]) => at(u, o)), ...[...rows].reverse().map(([u, i]) => at(u, i))], 3, true);
const flip = (rows) => rows.map(([u, i, o]) => [u, -i, -o]);

/** Which way the elbow folds, along the upper arm's own sideways: the biceps' side. */
function foldSide(j, side, up) {
  const s = j[side];
  const f = sub(s.wrist, s.elbow);
  const v = f[0] * up.n[0] + f[1] * up.n[1];
  return v < -4 ? -1 : 1;
}

const BICEPS = [[0.2, 0.2, 5], [0.4, -0.6, 5.4], [0.64, -0.4, 5.8], [0.84, 0.4, 4], [0.95, 1.4, 2.8]];
const TRICEPS = [[0.12, 0.6, 5.4], [0.36, -0.6, 5], [0.66, -0.4, 4.7], [0.95, 0.8, 3.2]];

const SHAPES = {
  quads: (j) => band(legParts(j, 'near').th.at, [[0.08, 2, 7.6], [0.35, 0.2, 8.1], [0.62, 0, 7], [0.84, 0.8, 5.4], [0.94, 2, 4.4]]),
  hamstrings: (j) => band(legParts(j, 'near').th.at, flip([[0.12, 1.4, 8], [0.35, 0.6, 7.4], [0.62, 0.6, 5.8], [0.9, 1.6, 4]])),
  glutes: (j) => {
    const T = trunk(j);
    const { th } = legParts(j, 'near');
    return smooth([T.at(0.12, -5.4), T.at(0.05, -9.6), T.at(-0.08, -10), th.at(0.16, -8.2), th.at(0.26, -5.6), th.at(0.12, -2.4), T.at(0.02, -2)], 4, true);
  },
  calves: (j) => band(legParts(j, 'near').sh.at, flip([[0.04, 1.4, 4], [0.16, 0, 5.4], [0.32, -0.4, 6.3], [0.5, 0.2, 5], [0.68, 1.4, 3.6]])),
  chest: (j) => band(trunk(j).at, [[0.55, 5.6, 9.4], [0.68, 1.6, 11], [0.82, -0.4, 10.7], [0.96, 1.4, 7.4]]),
  back: (j) => band(trunk(j).at, flip([[0.18, 6.4, 8.8], [0.4, 2.4, 7.2], [0.62, -0.6, 8.8], [0.8, 0.4, 10.6], [0.93, 4, 10]])),
  'lower-back': (j) => band(trunk(j).at, flip([[0.02, 4.6, 7.4], [0.16, 4, 8], [0.32, 3.4, 7.2], [0.5, 4.2, 7]])),
  core: (j) => band(trunk(j).at, [[0.05, 5, 8.4], [0.28, 2.6, 8.4], [0.46, 2.8, 9], [0.6, 5, 9.8]]),
  delts: (j) => { const { up } = armParts(j, 'near'); return smooth([up.at(-0.12, 1), up.at(-0.02, 4.6), up.at(0.16, 5), up.at(0.4, 1.2), up.at(0.46, -0.8), up.at(0.3, -3.8), up.at(0.06, -5), up.at(-0.1, -2.4)], 4, true); },
  'rear-delts': (j) => {
    const T = trunk(j);
    const { up } = armParts(j, 'near');
    return smooth([T.at(0.99, -6), T.at(0.84, -9), up.at(0.12, -5.2), up.at(0.36, -4.4), up.at(0.46, -1.6), up.at(0.2, 0.4), up.at(-0.06, 0.6)], 4, true);
  },
  biceps: (j, side) => { const { up } = armParts(j, side); return band(up.at, foldSide(j, side, up) > 0 ? BICEPS : flip(BICEPS)); },
  triceps: (j, side) => { const { up } = armParts(j, side); return band(up.at, foldSide(j, side, up) > 0 ? flip(TRICEPS) : TRICEPS); },
};
/** Muscles on the near arm: drawn over it, where the rest go under. */
export const ON_ARM = new Set(['delts', 'side-delts', 'rear-delts', 'biceps', 'triceps']);

/** A muscle's outline as paint: the calm green that says which muscle, and the full green over it, tagged so the scene can lay on as much as it works (never toward black). */
export const lit = (name, pts, c = 'work') => (c === 'lime' || c === 'work'
  ? [path(pts, 'idle', { works: name }), path(pts, 'work', { works: name })]
  : [path(pts, c, { works: name })]);

/** One muscle on a figure seen from the side, or null for one this view has no shape for. */
export const sideMuscle = (j, name, c, side = 'near') => (SHAPES[name] ? lit(name, SHAPES[name](j, side), c) : null);
/** Does the side view have a shape for this muscle? */
export const sideHas = (name) => name in SHAPES;
