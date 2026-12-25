/**
 * Hands in ink, seen from the side the lifter stands: one drawing for each way
 * of holding a weight (grips.js). Every hand is built about the wrist point,
 * where the weight hangs, and turns with the forearm.
 *
 * near hands are on the lifter's side nearest you; the thumb side shows when
 * the palms are up, the little-finger side when they are down, the back of the
 * hand when they face in.
 */
import { gripEnd, openHand } from './anatomy.js';
import { path, brush, edged } from './ink-brush.js';

const palmUp = (j, side, tone) => {
  const g = gripEnd(j, side, 1.05);
  const near = tone === 'body';
  return [
    ...(near ? edged(g.palm, tone) : [path(g.palm, tone)]),
    { k: 'circle', at: g.handle, r: 2.5, c: near ? 'kit' : 'far', stroke: 'bg', sw: 1.6 },
    { k: 'line', pts: g.fingers, w: 6, c: 'bg' }, { k: 'line', pts: g.fingers, w: 4, c: tone },
    { k: 'line', pts: g.thumb, w: 5.8, c: 'bg' }, { k: 'line', pts: g.thumb, w: 3.6, c: tone },
  ];
};
const open = (j, side, tone) => { const h = openHand(j, side); return [path(h.outline, tone), path(brush(h.thumb, () => 2.6), tone)]; };

/** One hand as primitives, drawn over its forearm. told: { grip, bar, band, load (what is in it: [] for nothing), tone: 'body' | 'far' | 'ghost' }. */
export function hand(j, side, { grip = 'open', load = [], band = false, tone = 'body' } = {}) {
  if (grip === 'open' || (!load.length && !band)) return open(j, side, tone);
  return palmUp(j, side, tone);
}
