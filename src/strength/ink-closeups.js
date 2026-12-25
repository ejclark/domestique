/**
 * The grip, close up: one big drawing in a circle, shown before the set and
 * gone when it starts. A figure's own hand is too small to read across a room.
 *
 * What each one has to say at a glance is which side of the hand you see:
 *   up    the palm: its pad and creases, fingernails curling up at you, the
 *         thumb laid across them
 *   down  the back: knuckles, tendons, fingers going away under the handle, no
 *         nail anywhere, the thumb out of sight behind
 *   in    both hands, thumbs toward you, their palms turned to each other
 *   wrap  one dumbbell on end, a hand round its handle and the other over that one
 *   cup   both hands a shelf under the top end of one upright dumbbell
 * All seen from the front, arms hanging (cup: held at the chest), in a space
 * 27 units to the circle's edge. The angled bar slopes so the thumb side sits
 * higher, as it does in the hand.
 */
import { smooth } from './anatomy.js';
import { path, brush, press } from './ink-brush.js';
import { wrap } from './card.js';
import { palmWords } from './ink-words.js';

/** Is there a hold to show? Empty hands, and hands flat or round a post, have none (grips.js). */
export const shows = ({ grip } = {}) => ['up', 'down', 'in', 'cup', 'wrap'].includes(grip);

/** The drawing space: at(a, b) places a point, k scales a width. */
const space = ([x, y], r) => { const k = r / 27; return { k, at: (a, b) => [x + a * k, y + b * k] }; };
const HANDLE = 5; // how far below the middle the handle runs

/** Shapes in one space: a filled outline with a night edge, a round finger, a thin ink line, a wash of shade. */
function pen(at, k) {
  const pts = (list) => list.map(([a, b]) => at(a, b));
  return {
    form: (list, c = 'body') => path(smooth(pts(list), 4, true), c, { stroke: 'bg', sw: 2.6 * k, under: true }),
    finger: (list, w, c = 'body') => { const p = smooth(pts(list), 3); return [{ k: 'line', pts: p, w: (w + 2.4) * k, c: 'bg' }, { k: 'line', pts: p, w: w * k, c }]; },
    line: (list, w, peak = 0.45, c = 'bg') => path(brush(smooth(pts(list), 4), press(w * k, peak, 0.15)), c),
    shade: (list, o = 0.45) => path(smooth(pts(list), 4, true), 'far', { o }),
    bar: (list, w, c = 'kit') => [{ k: 'line', pts: pts(list), w: (w + 2.2) * k, c: 'bg' }, { k: 'line', pts: pts(list), w: w * k, c }],
    block: (list, c = 'panel') => ({ k: 'poly', pts: pts(list), c, stroke: 'kit', sw: 2.2 * k }),
    pts,
  };
}

/** What the hand is on, behind it: a dumbbell, the zig-zag bar (its hand section sloping: up = the thumb's side higher), or a band's handle. */
function held(p, { bar, band }, thumb) {
  const y = HANDLE;
  if (bar) return p.bar([[-25.5, y + 2.5 * -thumb - 1], [-19, y - 1 - 2.5 * thumb], [-14, y + 4.2 * thumb], [14, y - 4.2 * thumb], [19, y - 1 + 2.5 * thumb], [25.5, y - 1 + 2.5 * thumb]], 3.6);
  if (band) return [
    ...p.bar([[-17.5, y], [-3, y + 17.5], [3, y + 17.5], [17.5, y]], 2.2), ...p.bar([[0, y + 17.5], [0, 25.6]], 3.4), // straps, and the band going down
    ...p.bar([[-16, y], [16, y]], 6.4),
  ];
  const end = (s) => p.block([[s * 16, y - 9.6], [s * 21.6, y - 9.6], [s * 21.6, y + 9.6], [s * 16, y + 9.6]]);
  return [...p.bar([[-16, y], [16, y]], 3.6), end(-1), end(1)];
}

/** The palm toward you. Thumb on the left: it is the lifter's right hand, seen from in front. */
function palm(p, tilt) {
  const t = (a) => a * tilt; // fingers sit square on a sloping bar
  const nail = (a, b, w, h) => path(smooth(p.pts([[a, b - h], [a + w, b - h * 0.2], [a + w * 0.9, b + h], [a - w * 0.9, b + h], [a - w, b - h * 0.2]]), 3, true), 'far', { o: 0.75 });
  const curl = (a, top, w) => [...p.finger([[a, 12.4 + t(a)], [a, 6 + t(a)], [a, top + t(a)]], w), nail(a, top + t(a) - 0.1, w * 0.27, 1.7), p.line([[a - w * 0.34, 7.9 + t(a)], [a, 8.6 + t(a)], [a + w * 0.34, 7.9 + t(a)]], 0.8)];
  return [
    p.form([[-6.6, -27.5], [-6.2, -20.5], [-10.2, -14.5], [-12.6, -7], [-12, 1], [-10, 8], [10.5, 8], [12.2, 0], [11.6, -8], [9.4, -14.5], [6.2, -20.5], [6.6, -27.5]]),
    p.shade([[-1.4, -14], [2.8, -12.4], [4.6, -7], [4, -3], [-3.4, -3], [-2.6, -8.5]]), // the hollow of the palm
    p.line([[0.4, -16.4], [-2.6, -12.6], [-2.8, -8], [-4.2, -4]], 1.7), // round the thumb's pad
    p.line([[11, -8.6], [6.4, -7.2], [2.4, -8.2], [-0.6, -11]], 1.3), // across the palm
    p.line([[-5.2, -20.8], [0, -19.8], [5.2, -20.8]], 1.2), p.line([[-4.2, -22.8], [0, -22], [4.2, -22.8]], 0.9), // the wrist's creases
    ...curl(9.7, 1.1, 4.5), ...curl(4.5, -0.6, 5.1), ...curl(-1.1, -0.8, 5.2), ...curl(-6.7, 0.4, 4.9),
    ...p.finger([[-9, -8.6], [-11.8, -2.6], [-9.8, 3 + t(-10)], [-5.4, 5 + t(-5)], [-1.6, 5.4 + t(-2)]], 5.6),
    path(smooth(p.pts([[-9.6, -14.6], [-6.4, -11.6], [-7.4, -6.4], [-10.4, -4], [-13, -4.6], [-12.6, -8.6], [-11.4, -12]]), 4, true), 'body'), // the thumb grows out of its pad
    nail(-1.7, 5.3 + t(-2), 1.9, 1.35),
    p.line([[-8.6, 1.6], [-7.9, 3.4], [-8.4, 5.6]], 0.9), // the thumb's joint
  ];
}

/** The back of the hand toward you. The thumb is behind, on the right. */
function back(p, tilt) {
  const t = (a) => -a * tilt;
  const xs = [[-8.9, 1.2, 4.6], [-3.3, -0.2, 5.2], [2.5, -0.4, 5.3], [8.2, 0.8, 5]];
  return [
    ...p.finger([[9.4, -9], [13.4, -3], [13.6, 2.6 + t(13)], [10, 6 + t(10)]], 5), // the thumb's root, going behind
    ...xs.flatMap(([a, top, w]) => p.finger([[a, top + 1 + t(a)], [a * 0.985, 11.4 + t(a)]], w)), // fingers, away and under
    p.form([[-6.6, -27.5], [-6, -20], [-9.4, -12], [-11.4, -4], [-11.5, 1.6 + t(-11)], [-8.9, 4 + t(-9)], [-6, 1.6 + t(-6)], [-3.3, 3 + t(-3)], [-0.4, 1 + t(0)], [2.5, 2.9 + t(2)], [5.4, 1.4 + t(5)], [8.2, 3.6 + t(8)], [10.9, 1.2 + t(11)], [10.9, -4], [9, -12], [6, -20], [6.6, -27.5]]),
    ...xs.map(([a, top]) => p.shade([[a - 1.9, top + 1 + t(a)], [a, top - 1 + t(a)], [a + 1.9, top + 1 + t(a)], [a, top + 2.4 + t(a)]], 0.6)), // the knuckles
    ...xs.map(([a, top]) => p.line([[a - 2.2, top + 0.2 + t(a)], [a, top - 1.8 + t(a)], [a + 2.2, top + 0.2 + t(a)]], 1.1, 0.5)),
    ...xs.map(([a, top]) => p.line([[a * 0.94, top - 3.4 + t(a)], [a * 0.72, -9.5], [a * 0.5, -15]], 1.1, 0.3)), // tendons
    ...xs.map(([a, , w]) => p.line([[a - w * 0.32, 9.6 + t(a)], [a, 10.4 + t(a)], [a + w * 0.32, 9.6 + t(a)]], 0.8)), // the middle joints
  ];
}

/** Both hands, arms hanging, thumbs toward you: the palms look at each other across the legs. alone: one hand, beside a leg. */
function facing(p, { bar, band, alone }) {
  const one = (s) => { // s: -1 the hand on the left of the picture; its palm looks right
    const q = (a, b) => [s * (13.8 - a), b]; // a: toward the other hand
    const y = 6;
    const f = (l) => l.map(([a, b]) => q(a, b));
    const plate = p.block([[-8.4, y - 8.6], [9.6, y - 8.6], [9.6, y + 10.4], [-5.4, y + 10.4], [-8.4, y + 7.4]].map(([a, b]) => q(a, b)));
    return [
      ...(band ? p.bar(f([[0, y + 2], [0, 21]]), 2.6) : bar ? [] : [plate]),
      p.form(f([[-4.4, -20.4], [-4.2, -12], [-5.8, -5], [-6.6, 3], [-5.6, 11], [-1, 13.6], [3, 12], [5.6, 4], [5.4, -4], [4, -12], [4.4, -25.4]])), // forearm, wrist, the fist
      path(smooth(p.pts(f([[-0.6, 0.6], [2.6, 1.6], [2.4, 8.6], [-1, 9.6], [-2.6, 6]])), 4, true), 'bg'), // the hole the hand makes
      { k: 'circle', at: p.pts([q(-0.2, y - 0.6)])[0], r: p.k * 2.5, c: 'kit', stroke: 'bg', sw: p.k }, // the handle's end in it
      ...p.finger(f([[-3.6, y + 6.2], [0.6, y + 6.8], [4.6, y + 4.8], [5.6, y + 0.8]]), 4.8), // the first finger, under and up the palm's side
      ...p.finger(f([[1.6, -7], [4.6, -3.4], [4.4, 1.6], [1.6, y - 0.2]]), 5), // the thumb, down over it
      path(smooth(p.pts(f([[-1.6, -11], [3.8, -11], [6, -6.6], [3, -3.6], [-1, -4.6]])), 4, true), 'body'), // it grows out of the wrist
      path(smooth(p.pts(f([[0.4, y - 1.4], [2.4, y - 2.4], [3.4, y - 0.6], [1.6, y + 1]])), 3, true), 'far', { o: 0.75 }), // its nail
      p.line(f([[-3.4, -12.6], [0, -11.8], [3, -12.6]]), 1),
      p.line(f([[-4.2, -3], [-4.8, 3], [-4, 8.4]]), 1.2),
    ];
  };
  const look = (s) => ({ k: 'poly', pts: p.pts([[s * 0.9, -13], [s * 5, -16.6], [s * 5, -9.4]]), c: 'cyan' }); // which way each palm looks
  // one dumbbell: the leg stands where the other hand would be, and the palm looks at it
  if (alone) return [p.form([[9, -24], [18, -19.4], [24.6, -9], [26, 0], [24.4, 9], [19, 18], [12, 23], [10, 10], [7, -8]], 'far'), ...one(-1), look(-1)];
  return [...one(-1), ...one(1), look(-1), look(1)];
}

/** One dumbbell on end, both hands a shelf under its top. */
function shelf(p) {
  const one = (s) => {
    const f = (l) => l.map(([a, b]) => [s * a, b]);
    return [
      p.form(f([[8.4, 25.4], [8.8, 15], [5.4, 8], [3.4, 1], [4.4, -4.6], [18.6, -4.8], [19.4, -1], [17.4, 6], [16, 14], [16.6, 21]])),
      ...[7.6, 11.4, 15.2].map((a, i) => p.line(f([[a, -4.6], [a - 0.2, 0], [a * 0.92, 4 - i * 0.6]]), 1.2, 0.2)), // four fingers, flat under the plate
      p.line(f([[9.4, 14.6], [12.4, 13.6], [15.6, 14.4]]), 1),
      ...p.finger(f([[8, 7.4], [5.2, 3.8], [3, 0.6]]), 4.4), // the thumb, to the handle
    ];
  };
  return [
    ...p.bar([[0, -8], [0, 17]], 4.6),
    p.block([[-11, 14], [11, 14], [11, 20.5], [-11, 20.5]]),
    ...one(-1), ...one(1),
    p.block([[-14.5, -17], [14.5, -17], [14.5, -7], [-14.5, -7]]),
  ];
}

/** One dumbbell on end, a hand round the handle (dim, behind) and the other over it: fingers across the front, the thumb above them. */
function stacked(p) {
  const hand = (s, c) => {
    const f = (l) => l.map(([a, b]) => [s * a, b]);
    const knuckles = [-4.6, -0.9, 2.8, 6.4];
    return [
      p.form(f([[21, 17.6], [15.5, 9.4], [11.8, 8.8], [9, 9.6], [6.4, 7.6], [6, -5], [9, -7.4], [13.4, -5.6], [19.4, 1], [26, 7.6]]), c), // forearm to the back of the hand
      ...knuckles.flatMap((y, i) => p.finger(f([[9.4, y + 0.4], [1, y], [-6.2 + i * 0.5, y + 0.3]]), 4.1, c)), // four fingers across the front
      ...(c === 'body' ? [...p.finger(f([[11, -5], [6.4, -8.8], [0.4, -9.4], [-4.2, -8.4]]), 4.3), p.line(f([[17.4, 9.4], [20, 6.6]]), 1), ...knuckles.map((y) => p.line(f([[8.6, y - 1.2], [10, y + 0.2], [9, y + 1.6]]), 0.9))] : []),
    ];
  };
  const plate = (y) => p.block([[-15.5, y], [15.5, y], [15.5, y + 9], [-15.5, y + 9]]);
  return [...p.bar([[0, -12], [0, 14]], 4.6), plate(12.5), ...hand(-1, 'far'), ...hand(1, 'body'), plate(-19.5)];
}

/**
 * The close-up for a grip (grips.js gripOf): a circle at [x, y], radius r, or
 * [] when there is nothing to hold.
 */
export function closeup({ grip, bar = false, band = false, press = null, one = false } = {}, [x, y], r = 27) {
  if (!shows({ grip })) return [];
  const { at: up, k } = space([x, y], r);
  const at = press ? (a, b) => up(-a, -b) : up; // a press: the arm comes from below, and from in front you see the palm
  const p = { ...pen(at, k), k };
  const kit = { bar, band, alone: one };
  const tilt = bar ? 0.3 : 0;
  const draw = {
    up: () => [...held(p, kit, 1), ...palm(p, tilt)],
    down: () => (press ? [...held(p, kit, 1), ...palm(p, tilt)] : [...held(p, kit, -1), ...back(p, tilt)]),
    in: () => facing(p, kit),
    cup: () => shelf(p),
    wrap: () => stacked(p),
  }[grip];
  return [
    { k: 'circle', at: [x, y], r, c: 'panel' },
    ...draw(),
    { k: 'circle', at: [x, y], r: r + 1.5 * k, c: 'none', stroke: 'bg', sw: 3 * k }, { k: 'circle', at: [x, y], r, c: 'none', stroke: 'rule', sw: 1 }, // the rim, over whatever runs off the edge
  ];
}

/** Where a close-up may sit in the 200-wide picture: the corners and the middle of each side, words underneath. */
const SPOTS = [[168, 38], [32, 38], [168, 92], [32, 92], [168, 132], [32, 132]];
/** The close-up and its words in the emptiest spot of a picture: far from every point of the figure and its kit (prims). */
export function placeCloseup(id, told, prims, r = 26) {
  if (!shows(told)) return [];
  const pts = prims.flatMap((p) => [...(p.pts ?? []), ...(p.a ? [p.a, p.b] : []), ...(p.k === 'circle' ? [p.at] : [])]);
  const room = ([x, y]) => Math.min(...pts.map(([a, b]) => Math.hypot(a - x, (b - y - 4) * 0.9)));
  const spot = SPOTS.reduce((best, s) => (room(s) > room(best) + 1 ? s : best));
  const lines = [14, 16, 20].map((n) => wrap(palmWords(id), n)).find((l) => l.length < 3) ?? [];
  const half = Math.max(0, ...lines.map((l) => l.length)) * 2.6 + 5; // the words stay inside the card
  const x = Math.min(Math.max(spot[0], half), 200 - half);
  return [...closeup(told, spot, r), ...lines.map((s, i) => ({ k: 'text', at: [x, spot[1] + r + 11 + i * 10], s, size: 9, c: 'text', anchor: 'middle', weight: 800 }))];
}
