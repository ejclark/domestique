/**
 * The ink look: the lifter as a brushed figure, white ink on night (dark ink
 * on day paper), with a cloth headband whose tails follow the head.
 *
 * Three rules keep it calm:
 *   - It only paints. Every outline comes from anatomy.js, built on the joints
 *     the move already solved; a look can't bend a limb or shift a weight.
 *   - One brushstroke means something: the stroke behind the weight is where
 *     it just was, so it says which way and how fast. No weight in the hand,
 *     no stroke. At a hold it dries up and is gone.
 *   - The headband wears the Strength mood color (theme.css --mood-strength):
 *     identity, never a state. Its tails are the head's own last quarter
 *     second, so they stream when the body travels and hang when it is still.
 *
 * It is worn, not called: look.js puts inkSkin on, and every place that draws a
 * figure (cards, the rep loop, the way in, small panels) gets it from figure.js
 * body() and figure-views.js frontBody(). Pure: joints in, shapes out. The ink's
 * grain is fixed to the body, so nothing boils while it moves.
 */
import { sub, len, dumbbell } from './figure.js';
import { gearIn } from './rig.js';
import { goal } from './ink-goal.js';
import { placeStance } from './ink-stance.js';
import { legParts, armParts, trunk, headParts, smooth } from './anatomy.js';
import { brush, press, path, edged, grain } from './ink-brush.js';
import { headband, wake } from './ink-cloth.js';
import { hand } from './ink-hands.js';
import { placeCloseup } from './ink-closeups.js';
import { frontInk, facing } from './ink-front.js';

/** How a shape is laid down: near parts with a night edge, far parts and ghosts plain. */
const lay = (tone) => (tone === 'body' ? edged : (p, c) => [path(p, c)]);

function armInk(j, side, tone, told) {
  const A = armParts(j, side);
  const P = [...lay(tone)(A.upper, tone), ...lay(tone)(A.fore, tone), { k: 'circle', at: A.elbow, r: 3.7, c: tone }]; // the elbow closes the two without an edge between them
  if (tone === 'body') P.push(...grain(A.up, [[-0.06, 0.4, -4.6, -1.2, 1.5, -0.8], [0.42, 0.98, -3.4, -2.8, 1.7, -0.9]])); // under the shoulder cap; the triceps
  return [...P, ...hand(j, side, { ...told, load: told.load?.[side] ?? [], tone })];
}

function legInk(j, side, tone) {
  const L = legParts(j, side);
  const P = [...lay(tone)(L.thigh, tone), ...lay(tone)(L.shin, tone), { k: 'circle', at: L.knee, r: 5, c: tone }, ...lay(tone)(L.shoe, tone)];
  if (tone === 'body') P.push(...shorts(L.th), ...grain(L.sh, [[0.08, 0.62, -3.4, -2.2, 1.8, -1.6]])); // the calf
  return P;
}

/** Shorts to mid-thigh: one wash with a clean hem. */
const shorts = (th) => [
  path(smooth([th.at(-0.1, 7.9), th.at(0.12, 8.9), th.at(0.35, 9.1), th.at(0.56, 8.5), th.at(0.6, 7.6), th.at(0.57, -6), th.at(0.54, -7.6), th.at(0.35, -8.5), th.at(0.12, -9), th.at(-0.1, -8.3)], 4, true), 'far'),
  ...grain(th, [[0.2, 0.55, -3.4, -4.4, 1.5, -0.6]]), // one fold
];

/** Trunk, neck and head, with the back drawn: the shoulder blade, the long muscle beside the spine, the waist. */
function torso(j) {
  const T = trunk(j);
  const H = headParts(j);
  const s = (list, w, peak) => path(brush(smooth(list.map(([u, o]) => T.at(u, o)), 6), press(w, peak)), 'bg');
  return [
    ...edged(H.neck, 'body'), ...edged(T.outline, 'body'), path(H.neck, 'body'), ...edged(H.skull, 'body'),
    path(brush(smooth([H.at(-9.2, 5), H.at(-6.2, 0), H.at(-5.4, -4.5)], 5), press(1.4)), 'bg'), // under the jaw
    s([[0.96, -8.6], [0.8, -7], [0.66, -8.4]], 2.2, 0.4), // shoulder blade
    s([[0.6, -6.4], [0.36, -5.2], [0.12, -6.4]], 1.9, 0.5), // beside the spine
    s([[0.86, 8.6], [0.7, 7.6], [0.62, 3.6]], 1.7, 0.4), // under the chest
    path(T.seat, 'far'), // the top of the shorts
    path(brush(smooth([T.at(0.13, 7.6), T.at(0.13, 0), T.at(0.15, -8.2)], 6), () => 1.6), 'bg'), // waistband
  ];
}

/** The figure from the side, in figure.js body()'s groups. told: grip, bar, band, load ({ near, far }), motion ({ sec, at(sec) }). */
function side(j, { tone = 'body', ...told } = {}) {
  if (told.facing) return frontInk(facing(j), { tone, ...told });
  if (tone === 'ghost') {
    const H = headParts(j);
    const g = (p) => path(p, 'ghost');
    return { farArm: armInk(j, 'far', 'ghost', told), farLeg: legInk(j, 'far', 'ghost'), trunk: [g(H.neck), g(trunk(j).outline), g(H.skull)], nearLeg: legInk(j, 'near', 'ghost'), nearArm: armInk(j, 'near', 'ghost', told) };
  }
  const m = told.motion ?? { sec: 0, at: () => j };
  const band = headband(m.at, m.sec, told);
  const stroke = told.motion && !told.band && told.load?.near?.length ? wake((s) => m.at(s).near.wrist, m.sec) : [];
  return {
    farArm: armInk(j, 'far', 'far', told),
    farLeg: [...legInk(j, 'far', 'far'), ...band.behind],
    trunk: [...torso(j), ...band.over],
    nearLeg: [...legInk(j, 'near', 'body'), ...stroke],
    nearArm: armInk(j, 'near', 'body', told),
  };
}

/** The lime marks a move draws on its working muscles, brushed: same place, same size. A short one stays a round cap. */
const mark = (p) => (p.k === 'cap' && p.c === 'lime' && len(sub(p.b, p.a)) > p.w * 1.2 ? path(brush(smooth([p.a, [(p.a[0] + p.b[0]) / 2, (p.a[1] + p.b[1]) / 2], p.b], 5), press(p.w * 1.15, 0.45, 0.2)), 'lime') : p);

/** The seat and the shoulder cap, which the plain figure marks with a disc: here the muscle's own shape. Others keep the move's mark. */
function muscle(j, name, c) {
  if (j.view === 'front') return null;
  if (name === 'glutes') {
    const T = trunk(j);
    const th = legParts(j, 'near').th;
    return [path(smooth([T.at(0.12, -5.4), T.at(0.05, -9.6), T.at(-0.08, -10), th.at(0.16, -8.2), th.at(0.26, -5.6), th.at(0.12, -2.4), T.at(0.02, -2)], 4, true), c)];
  }
  if (name === 'delts') {
    const { up } = armParts(j, 'near');
    return [path(smooth([up.at(-0.12, 1), up.at(-0.02, 4.6), up.at(0.16, 4.8), up.at(0.4, 1.2), up.at(0.46, -0.8), up.at(0.3, -3.6), up.at(0.06, -4.6), up.at(-0.1, -2.4)], 4, true), c)];
  }
  return null;
}

/**
 * How a dumbbell's handle lies. The moves draw one that points partly at you
 * short and tipped (a press: 28 degrees off level), which reads as a crooked
 * wrist. Here it is level and turned to show its end instead, the way it lies
 * across a lifter. In between (picked up off the thighs) it goes over smoothly.
 */
function level(deg, scale, yaw) {
  const off = Math.abs(turnOff(deg));
  const w = Math.min(Math.max((1 - scale) / 0.2, 0), 1) * Math.min(Math.max((78 - off) / 46, 0), 1);
  return w && !yaw ? [deg - turnOff(deg) * w, scale + (1 - scale) * w, 70 * w] : [deg, scale, yaw];
}
/** A handle's tilt off level, -90 .. 90. */
const turnOff = (deg) => { const d = ((deg % 180) + 180) % 180; return d > 90 ? d - 180 : d; };

/** Palms in, the handle runs nose to tail, so its whole length shows: a row's dumbbell drawn end-on is turned to match the hand. Same place, same size. */
function gear(hold, j, { grip }) {
  if (grip !== 'in') return hold;
  const side = (s) => {
    const list = hold[s] ?? [];
    const g = gearIn(list).find((x) => x.kind === 'db' && !x.make && x.prims[0].pts?.length === 6 && len(sub(x.at, j[s].wrist)) < 2);
    if (!g) return list;
    const d = sub(j[s].wrist, j[s].elbow);
    const rest = list.filter((p) => !g.prims.some((q) => q.pts === p.pts));
    return [...rest, ...dumbbell(g.at, { deg: (Math.atan2(d[1], d[0]) * 180) / Math.PI + 90, faint: g.faint })];
  };
  return { ...hold, near: side('near'), far: side('far') };
}

/** Before the set, in the empty parts of the picture: the grip close up, and for squats and hinges the stance from the front. */
function before(id, told, prims) {
  const hands = placeCloseup(id, told, prims);
  return [...hands, ...placeStance(id, [...prims, ...hands])];
}

/** The look, for figure.js wear(). hand: the closed hand alone, for a weight drawn over the arm (getin.js); before: what to see before the set. */
export const inkSkin = { side, front: frontInk, mark, muscle, level, gear, goal, before, hand: (j, s, load) => hand(j, s, { grip: 'down', load, tone: s === 'far' ? 'far' : 'body' }) };

/** The floor: one long stroke. */
export const ground = (y) => [path(brush(smooth([[10, y + 0.6], [70, y + 0.2], [140, y + 0.5], [192, y]], 8), (u) => 2.6 * (1 - u) ** 0.5 + 0.3), 'far')];
