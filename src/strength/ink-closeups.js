/**
 * The grip, close up: one big hand in a circle, shown before the set and gone
 * when it starts. A figure's own hand is too small to read across a room.
 */
import { smooth } from './anatomy.js';
import { path, brush, press } from './ink-brush.js';

/** Words under the circle, by grip (grips.js). */
export const WORDS = { up: 'Palms forward', down: 'Palms back', in: 'Palms face in', cup: 'Palms under the top end' };

/**
 * The grip, close up and from the front: one hand hanging with its palm toward
 * you, a handle across it. The heel of the hand above, four fingers coming up
 * from under the handle, the thumb crossing over them from the outside. This is
 * the only place the hand is big enough to read across a room.
 */
export function palmsForward([x, y], r = 27) {
  const k = r / 27;
  const at = (a, b) => [x + a * k, y + b * k];
  const ink = (pts, w, c = 'body') => [path(brush(pts, (u) => (w + 2.4) * k * (0.94 + 0.06 * u)), 'bg'), path(brush(pts, (u) => w * k * (0.96 - 0.08 * u)), c)];
  const tip = (p, d, c) => ({ k: 'circle', at: p, r: d * k, c });
  const finger = (a, top, w) => { const pts = smooth([at(a, 11.6), at(a + 0.2, 5), at(a + 0.1, top)], 4); return [tip(at(a, 11.6), w / 2 + 1.1, 'bg'), tip(at(a + 0.1, top), w / 2 + 1.1, 'bg'), ...ink(pts, w), tip(at(a, 11.6), w / 2, 'body'), tip(at(a + 0.1, top), w / 2 - 0.15, 'body'), path(brush([at(a - w * 0.24, top - 0.4), at(a, top - 1.3), at(a + w * 0.24, top - 0.4)], () => 0.7 * k), 'bg')]; };
  const head = (s) => ({ k: 'poly', pts: smooth([at(s * 15, -6.4), at(s * 22, -6.4), at(s * 22.4, 13), at(s * 15, 13)], 1, true), c: 'panel', stroke: 'kit', sw: 2.2 * k });
  return [
    { k: 'circle', at: [x, y], r, c: 'panel' },
    head(-1), head(1),
    path(smooth([at(-7, -25.6), at(-6.4, -18.5), at(-10.2, -11), at(-12.2, -1), at(-11, 9), at(11, 9), at(12.2, -1), at(10.4, -11), at(6.4, -18.5), at(7, -25.6)], 5, true), 'body'), // forearm, heel, palm
    { k: 'line', pts: [at(-16, 3.4), at(16, 3.4)], w: 5.6 * k, c: 'bg' }, { k: 'line', pts: [at(-16, 3.4), at(16, 3.4)], w: 3.4 * k, c: 'kit' },
    ...finger(9.6, -1.6, 4.6), ...finger(4.3, -3.8, 5.2), ...finger(-1.3, -4, 5.3), ...finger(-6.9, -2.6, 5),
    ...ink(smooth([at(-9, -9.5), at(-12, -3), at(-9, 2.2), at(-1.4, 3.8)], 6), 5.8), tip(at(-1.4, 3.8), 2.5, 'body'), // thumb, from the outside over the fingers
    path(brush(smooth([at(-3.6, -15.5), at(-6, -11), at(-5.6, -7)], 5), press(1.5 * k)), 'bg'), // the pad of the thumb
    path(brush(smooth([at(-4.4, -17), at(0, -16), at(4.6, -17)], 5), press(1.1 * k, 0.5)), 'bg'), // the wrist's crease
    { k: 'circle', at: [x, y], r: r + 1.5, c: 'none', stroke: 'bg', sw: 3 }, { k: 'circle', at: [x, y], r, c: 'none', stroke: 'rule', sw: 1 }, // the rim, over the forearm's end
  ];
}

/** The close-up for a grip: a circle at [x, y], radius r, or [] when there is nothing to hold. */
export function closeup({ grip }, at, r = 27) {
  return grip === 'up' ? palmsForward(at, r) : [];
}
