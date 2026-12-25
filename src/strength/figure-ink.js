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
import { add, sub, mul, len, dumbbell } from './figure.js';
import { gearIn, GEAR } from './rig.js';
import { goal } from './ink-goal.js';
import { placeStance } from './ink-stance.js';
import { legParts, armParts, trunk, headParts, smooth } from './anatomy.js';
import { brush, press, path, edged, solid, grain } from './ink-brush.js';
import { headband, wake } from './ink-cloth.js';
import { hand } from './ink-hands.js';
import { placeCloseup } from './ink-closeups.js';
import { frontInk, facing, frontShape } from './ink-front.js';
import { sideMuscle } from './ink-muscle.js';

/** A limb's shapes as one body: near limbs with one night edge round the whole, far ones and ghosts plain. No joint has an edge of its own. */
const whole = (parts, tone) => (tone === 'body' ? solid(parts, tone) : parts.map((p) => path(p, tone)));
/** The fold inside a bent joint: from its middle out to where the two limbs part. */
const crease = (m, { into, reach, bend }, from, w) => (bend < 0.02 ? [] : [path(brush(smooth([add(m, mul(into, from)), add(m, mul(into, (from + reach) / 2)), add(m, mul(into, reach + 0.6))], 4), press(w * Math.min(bend / 0.1, 1), 0.85, 0.15)), 'bg')]);

function armInk(j, side, tone, told) {
  const A = armParts(j, side);
  const P = whole([A.upper, A.tip, A.fore], tone);
  const short = len(sub(j[side].elbow, j.shoulder)) < 20; // pointing partly at you: marks along it would bunch up into a knot
  if (tone === 'body' && !short) P.push(...crease(A.elbow, A.fold, 1.4, 1.5), ...grain(A.up, [[-0.06, 0.4, -4.6, -1.2, 1.5, -0.8]])); // under the shoulder cap
  return [...P, ...hand(j, side, { ...told, load: told.load?.[side] ?? [], tone }), path(A.wrist, tone)];
}

function legInk(j, side, tone) {
  const L = legParts(j, side);
  const P = whole([L.thigh, L.cap, L.shin, L.ankle, L.shoe], tone);
  if (tone !== 'body') return P;
  const { cap } = L.fold;
  const k = (down, out) => add(add(L.knee, mul(L.sh.d, down)), mul(cap, out));
  return [...P, ...shorts(L.th), ...crease(L.knee, L.fold, 2.6, 1.9),
    path(brush(smooth([k(4.6, 4.4), k(5, 2.4), k(3.8, 0.4)], 5), press(1.3, 0.5)), 'bg'), // under the kneecap
    ...grain(L.sh, [[0.16, 0.6, -2.6, -1.8, 1.5, -1.4]])]; // the calf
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
    ...solid([H.neck, T.outline, H.skull], 'body'),
    path(brush(smooth(H.jaw, 5), press(1.5, 0.4)), 'bg'),
    path(brush(smooth(H.eye, 5), press(1.7, 0.4, 0.3)), 'bg'),
    path(brush(smooth(H.mouth, 5), press(1.2, 0.3, 0.3)), 'bg'),
    path(brush(smooth(H.ear, 5), press(1.3, 0.5, 0.4)), 'bg'),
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
  const held = told.load?.near?.some((p) => p[GEAR]?.cup); // hugged to the chest, drawn after the trunk: its stroke goes under it, or it shows through the weight like a fault
  return {
    farArm: armInk(j, 'far', 'far', told),
    farLeg: [...legInk(j, 'far', 'far'), ...band.behind],
    trunk: [...torso(j), ...band.over, ...(held ? stroke : [])],
    nearLeg: [...legInk(j, 'near', 'body'), ...(held ? [] : stroke)],
    nearArm: armInk(j, 'near', 'body', told),
  };
}

/** The lime marks a move draws on its working muscles, brushed: same place, same size. A short one stays a round cap. */
const mark = (p) => (p.k === 'cap' && p.c === 'lime' && len(sub(p.b, p.a)) > p.w * 1.2 ? path(brush(smooth([p.a, [(p.a[0] + p.b[0]) / 2, (p.a[1] + p.b[1]) / 2], p.b], 5), press(p.w * 1.15, 0.45, 0.2)), 'lime') : p);

/** A working muscle, whole (ink-muscle.js; from the front, ink-front.js). */
const muscle = (j, name, c, side) => (j.view === 'front' || name === 'side-delts' ? frontShape(j, name, c) : sideMuscle(j, name, c, side));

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
