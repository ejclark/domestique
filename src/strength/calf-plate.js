/**
 * The plate a calf raise stands on, and two pictures of the foot on it that the
 * side view is too small or too flat to show: the heel sinking below the edge,
 * big, and from the front the ankle straight over the ball of the foot. Both are
 * the same joints as the lift itself (moves/calf-raise.js), seen through solid.js.
 */
import { FLOOR } from './figure.js';
import { brush, path } from './ink-brush.js';
import { camera, hull, ring, joined, solid, tube, between } from './solid.js';

/**
 * One 45 lb plate lying flat, seen edge-on: about 1.3 inches high and 17.7 across. The ball of the foot stands well onto
 * it, by its near edge, and the heel hangs off the back.
 */
export const PLATE = { x0: 113.5, x1: 154.5, y: 179 };
export const plate = () => [{ k: 'rect', x: PLATE.x0, y: PLATE.y, w: PLATE.x1 - PLATE.x0, h: FLOOR - PLATE.y, rx: 1.2, c: 'kit' }];

const edge = { stroke: 'bg', sw: 2, under: true };
const at = (p, z = 0) => [p[0], p[1], z];
const shoe = (cam, s, z = 0) => tube(cam, at([s.heel[0], s.heel[1]], z), at(s.toe, z), [[0, 4], [0.45, 4.8], [0.8, 5], [1.15, 3.6], [1.3, 2.4]]);

/** The heel below the plate, twice life size: a panel 76 by 64 with its top left at [x, y], for a solved pose j. */
export function heelLens([x, y], j) {
  const [W, H] = [76, 64];
  const cam = camera({ lift: 0, round: 90, aim: [108.5, 170, 0], far: 4000, zoom: 1.95, mid: [x + W / 2, y + 26] });
  const p = (a, b) => cam.at([a, b, 0]);
  const near = { ...j.near, knee: between(j.near.ankle, j.near.knee, 0.27) }; // the panel shows the foot and the start of the shin
  const [slab, low] = [[p(PLATE.x0, PLATE.y), p(PLATE.x0 + 12, FLOOR)], p(0, FLOOR)[1]];
  const heel = p(j.near.heel[0] - 8.5, 0)[0];
  return [
    { k: 'rect', x, y, w: W, h: H, rx: 6, c: 'panel', stroke: 'rule', sw: 1 },
    { k: 'line', pts: [[x + 5, low], [x + W - 5, low]], w: 1.4, c: 'rule' },
    path([slab[0], [x + W - 5, slab[0][1]], [x + W - 5, low], [slab[0][0], low]], 'kit'),
    ...solid([...tube(cam, at(near.ankle), at(near.knee), [[0, 3.6], [1, 4.6]]), ...shoe(cam, j.near)], 'body'),
    { k: 'line', pts: [[x + 5, slab[0][1]], [slab[0][0], slab[0][1]]], w: 2, c: 'cyan', dash: [4, 3] }, // the height of the plate, which the heel goes below
    { k: 'line', pts: [[heel, slab[0][1] - 17], [heel, slab[0][1] - 5]], w: 2.4, c: 'cyan' },
    { k: 'poly', pts: [[heel - 4, slab[0][1] - 6], [heel + 4, slab[0][1] - 6], [heel, slab[0][1]]], c: 'cyan' },
    { k: 'text', at: [x + W / 2, y + H - 5], s: 'heel below plate', size: 8.5, c: 'text', anchor: 'middle', weight: 800 },
  ];
}

/** Up on the ball of the foot, from the front and a little above, so the plate is seen to be round: shin, ankle and the ball of the foot in one line. */
export function calfFront(j) {
  const cam = camera({ lift: 14, round: 180, aim: [118, 158, 0], far: 420, zoom: 1.9, mid: [100, 112] });
  const [mid, r] = [(PLATE.x0 + PLATE.x1) / 2, (PLATE.x1 - PLATE.x0) / 2];
  const disc = (k, y = PLATE.y) => ring(cam, [mid, y, 0], [r * k, 0, 0], [0, 0, r * k]);
  const s = j.near;
  const top = between(s.ankle, s.knee, 0.8);
  return [
    path(hull([...disc(1), ...disc(1, FLOOR)]), 'kit', edge), path(disc(0.94), 'panel'), path(disc(0.16), 'kit'),
    ...solid(tube(cam, at(s.heel), at([s.toe[0] + 3, s.toe[1]]), [[0, 4], [0.45, 4.8], [0.8, 6.8], [1.05, 6.4]]), 'body'),
    ...solid(tube(cam, at(top), at(s.ankle), [[0, 5.8], [0.25, 6.2], [0.7, 4.2], [1, 3.8]]), 'body'),
    path(brush([cam.at(at([top[0] + 6, top[1] + 4])), cam.at(at([s.toe[0] + 5, s.toe[1] - 5]))], () => 3.6), 'cyan'),
  ];
}
