/**
 * Extra marks for the press group's technique pictures (incline and floor
 * presses, shoulder presses, triceps lifts). figure.ts is shared by every
 * builder, so what it lacks for this group lives here:
 *
 * - delts(): the shoulder muscle in lime (figure.ts muscle() has no
 *   shoulders), drawn on top of the near arm.
 * - triceps(): the triceps in lime on top of the near arm. figure.ts draws
 *   its triceps under the near arm, where the arm hides it.
 * - lime(): wraps a card's extra marks so the working muscle shows on the
 *   Start, Bottom and Up cards (never Set up or the Don't card).
 * - lyingFloor(): a pose lying on the floor, knees up, feet flat.
 * - flareFromAbove(): an inset seen from above, for flared elbows.
 * - overShoulder(): where the hand goes at the top of a press: straight up
 *   over the shoulder joint, arm long with a soft lockout.
 * - ezEndLight(): the EZ bar end-on with small plates (light lifts).
 * - elbowsFromFeet(): an inset of a lifter lying on a bench seen from the
 *   feet, upper arms up: shoulder-width (right) or flared (the fault).
 * - elbowsUpFromAbove(): an inset of a lifter lying down seen from above,
 *   upper arms pointing up (skull crusher): elbows over the shoulders, or
 *   flared out wide (the fault, amber).
 * - kneeDrive(): frame 2 of a two-step set-up: lying back, the near knee
 *   up under the weight (one knee at a time lifts it), the far foot flat.
 * - kneesUp(): both knees drawn up under the weights (lie back with the
 *   dumbbells on end; the knees push them up to the chest).
 * - mini(): a small numbered panel with a whole figure in it, for a card
 *   that needs a second step (the Finish card's "2 sit up").
 * - tiltMark(): an angle drawn between straight up and a tilted upper arm
 *   (skull crusher: "set this tilt before rep 1").
 * - cupped(): a short dumbbell hanging from both palms cupped under its
 *   top end (overhead triceps); cupGrip(): that grip from the front.
 *
 * Every mark is a figure.ts primitive in a theme color.
 */
import { add, mul, sub, unit, lerp2, rad, leg, arm, joints, body, dumbbell, bench, worn, FLOOR, THICK } from './figure.ts';
import { fromAbove } from './figure-views.ts';
import { gear, unmarked } from './rig.ts';
import type { Mark, Pose } from './figure.ts';

/** The shoulder in lime: the deltoid, a round cap where the upper arm meets the torso. */
export function delts(j, c = 'lime') {
  const own = worn()?.muscle(j, 'delts', c);
  if (own) return own;
  const toward = unit(sub(j.near.elbow, j.shoulder));
  return [{ k: 'circle', at: add(j.shoulder, mul(toward, 3)), r: 6.5, c }];
}

/** Back of the near upper arm in lime (the triceps), drawn over the arm. */
export function triceps(j, c = 'lime') {
  const own = worn()?.muscle(j, 'triceps', c);
  if (own) return own;
  const n = j.near;
  const d = unit(sub(n.elbow, j.shoulder));
  // the triceps sits on the side of the upper arm away from the forearm's bend
  const toWrist = sub(n.wrist, n.elbow);
  let side = [-d[1], d[0]];
  if (side[0] * toWrist[0] + side[1] * toWrist[1] > 0) side = mul(side, -1);
  const off = mul(side, 1.6);
  return [{ k: 'cap', a: add(lerp2(j.shoulder, n.elbow, 0.28), off), b: add(lerp2(j.shoulder, n.elbow, 0.86), off), w: 5, c }];
}

/**
 * A card's extra marks with the working muscle on top. The page draws
 * extra on the cards (not the looping demo), after the near arm, so a lime
 * mark on the arm stays visible.
 */
export const lime = (mark, more: (...a: any[]) => any = () => []) => (j) => [...mark(j), ...more(j)];

/**
 * Lying on the floor, head toward +x, knees bent and feet flat. Back on the
 * floor: the torso's underside touches the floor line.
 */
export function lyingFloor(near, far, more = {}) {
  const hipY = FLOOR - THICK.torso / 2;
  return {
    face: -1, hip: [70, hipY], lean: 90, upper: 90, head: 4,
    legs: { near: leg([30, 177], 0, 1), far: leg([36, 177], 0, 1) },
    arms: { near: arm(near, -1), far: arm(far, -1) },
    ...more,
  };
}

/**
 * The flared-elbow fault seen from above, for a Don't card: figure-views.ts
 * fromAbove() with the elbows out in a T (amber rings) over the right
 * angle, about 45° toward the hips (dim). Top-left corner at (x, y).
 * lying: the lifter is flat on their back (the panel says so).
 */
export function flareFromAbove(x, y, { lying = false, right = 45 }: { lying?: boolean; right?: number } = {}) {
  return fromAbove(x, y, 90, { wrong: right, fault: true, lying });
}

/**
 * The hand at the top of a press: straight up (screen up) over the
 * shoulder joint, reach units away. A full arm is 55; 54.7 leaves a soft
 * lockout (the elbow about 3 units off the line), so the arm reads straight.
 */
export function overShoulder(pose, reach = 54.7) {
  const s = joints(pose).shoulder;
  return [s[0], s[1] - reach];
}

/**
 * A lying pose with both arms in a press, k of the way down (0 the arms
 * straight up over the shoulders, 1 the bottom), solved in depth (figure.ts
 * openArm) from the lift's numbers. depth: how far off the far side is drawn.
 * */
export function pressed(pose: Pose, k: number, how: { open: number, dip: number, top?: number[] }, depth = [4, -2]) {
  const arms = (nudge: number[]) => ({ wrist: [0, 0], bend: pose.arms.near.bend, press: { ...how, k, nudge } });
  const p = { ...pose, arms: { near: arms([0, 0]), far: arms(depth) } };
  const j = joints(p);
  for (const s of ['near', 'far']) p.arms[s].wrist = j[s].wrist;
  return p;
}
/** A dumbbell held across the lifter (palms to the feet): from the side you look at one end of it. turn: how far the palms are turned in, degrees. */
export const across = (at, { faint = false, turn = 0 }: { faint?: boolean; turn?: number } = {}) => dumbbell(at, { yaw: 90 - turn, faint });

/** EZ bar end-on with small plates (a light curl or skull-crusher load). */
export function ezEndLight(at, { faint = false }: { faint?: boolean } = {}) {
  const c = faint ? 'far' : 'kit';
  return [
    { k: 'circle', at, r: 10.5, c: 'none', stroke: c, sw: 3 },
    { k: 'circle', at, r: 6.5, c: 'none', stroke: 'far', sw: 1.2 },
    { k: 'circle', at, r: 3.2, c },
  ];
}

/**
 * Lying on a bench, seen from the feet (top-left x, y; 72 x 84): the
 * shoulders across, the upper arms pointing up. Right: arms parallel,
 * shoulder-width (bright). wide: the flared fault drawn too, in tone
 * (amber on the Don't card), the right arms dim behind it.
 */
export function elbowsFromFeet(x, y, { wide = false, tone = 'amber', label = 'from your feet' }: { wide?: boolean; tone?: string; label?: string } = {}) {
  const W = 72;
  const cx = x + W / 2;
  const sy = y + 56;
  const cap = (a, b, w, c) => ({ k: 'cap', a, b, w, c });
  const P: Mark[] = [{ k: 'rect', x, y, w: W, h: 84, rx: 6, c: 'panel', stroke: 'rule', sw: 1 }];
  P.push({ k: 'line', pts: [[x + 14, sy + 12], [x + W - 14, sy + 12]], w: 3, c: 'kit' });
  const right = wide ? 'ghost' : 'body';
  for (const s of [-1, 1]) P.push(cap([cx + s * 13, sy], [cx + s * 13, sy - 30], 7, right), { k: 'circle', at: [cx + s * 13, sy - 30], r: 3.5, c: right });
  P.push(cap([cx - 13, sy], [cx + 13, sy], 12, 'body'), { k: 'circle', at: [cx, sy - 2], r: 7.5, c: 'body' });
  if (wide) {
    for (const s of [-1, 1]) {
      P.push(cap([cx + s * 13, sy], [cx + s * 27, sy - 26], 7, 'body'));
      P.push({ k: 'circle', at: [cx + s * 27, sy - 26], r: 5, c: tone });
    }
  }
  P.push({ k: 'text', at: [cx, y + 80], s: label, size: 9, c: 'sub', anchor: 'middle', weight: 700 });
  return P;
}

/**
 * Two-step set-up, frame 2: the lying pose `base` with the near knee drawn
 * up under the weight (one knee at a time drives it up) and the hands just
 * above it; the far foot stays flat. ankle/foot place the raised shin.
 */
export function kneeDrive(base, wrist, { ankle = [52, 112], foot = 150, far = [5, -2] }: { ankle?: any; foot?: number; far?: any } = {}) {
  return {
    ...base,
    legs: { near: leg(ankle, foot, 1), far: base.legs.far },
    arms: { near: arm(wrist, -1), far: arm(add(wrist, far), -1) },
  };
}

/**
 * Lying on a bench, seen from above (top-left x, y; 72 x 84), head at the
 * top: the upper arms point up, so each elbow shows as a dot by the
 * shoulder and the forearms reach to the bar past the forehead. Right:
 * elbows about shoulder-width (bright). wide: the flared fault drawn too
 * (amber rings), the right elbows dim behind it.
 */
export function elbowsUpFromAbove(x, y, { wide = false }: { wide?: boolean } = {}) {
  const W = 72;
  const cx = x + W / 2;
  const sy = y + 34; // shoulder line
  const barY = y + 10;
  const cap = (a, b, w, c) => ({ k: 'cap', a, b, w, c });
  const P: Mark[] = [{ k: 'rect', x, y, w: W, h: 84, rx: 6, c: 'panel', stroke: 'rule', sw: 1 }];
  const arms = (ex, c) => [-1, 1].flatMap((s) => {
    const elbow = [cx + s * ex, sy - 9];
    return [cap([cx + s * 10, sy], elbow, 5, c), cap(elbow, [cx + s * 8, barY], 4, c), { k: 'circle', at: elbow, r: 3.4, c }];
  });
  // legs, torso, shoulders, head
  for (const s of [-1, 1]) P.push(cap([cx + s * 5, sy + 18], [cx + s * 6, sy + 27], 6, 'body'));
  P.push({ k: 'poly', pts: [[cx - 11, sy - 3], [cx + 11, sy - 3], [cx + 8, sy + 19], [cx - 8, sy + 19]], c: 'body' });
  P.push(cap([cx - 10, sy], [cx + 10, sy], 7, 'body'), { k: 'circle', at: [cx, sy - 14], r: 5.5, c: 'body' });
  P.push(...arms(11, wide ? 'ghost' : 'body'));
  if (wide) {
    P.push(...arms(24, 'body'));
    for (const s of [-1, 1]) P.push({ k: 'circle', at: [cx + s * 24, sy - 9], r: 5, c: 'none', stroke: 'amber', sw: 2 });
  }
  P.push({ k: 'line', pts: [[cx - 22, barY], [cx + 22, barY]], w: 3, c: 'kit' });
  ['seen from above,', 'lying down'].forEach((t, i) => P.push({ k: 'text', at: [cx, y + 73 + i * 8.5], s: t, size: 8, c: 'sub', anchor: 'middle', weight: 700 }));
  return P;
}

/**
 * Lying back with both knees drawn up under the weights (feet off the
 * floor, shins level), the hands at wrist with the dumbbells on end: the
 * moment the knees push them up to the chest. ankle places the near shin.
 */
export function kneesUp(base, wrist, { ankle = [50, 100], foot = 180, far = [5, -2], bend = -1 }: { ankle?: any; foot?: number; far?: any; bend?: any } = {}) {
  return {
    ...base,
    legs: { near: leg(ankle, foot, 1), far: leg(add(ankle, [5, -2]), foot, 1) },
    arms: { near: arm(wrist, bend), far: arm(add(wrist, far), bend) },
  };
}

/** Points moved by T, line widths and radii by k (text keeps its size). */
function moved(prims, T, k) {
  return prims.map((p) => {
    const q = { ...p };
    if (p.a) { q.a = T(p.a); q.b = T(p.b); }
    if (p.pts) q.pts = p.pts.map(T);
    if (p.at) q.at = T(p.at);
    if (p.k !== 'text') for (const f of ['w', 'r', 'sw']) if (p[f] != null) q[f] = p[f] * k;
    if (p.k === 'rect') { [q.x, q.y] = T([p.x, p.y]); q.w = p.w * k; q.h = p.h * k; }
    return q;
  });
}

/**
 * A second step drawn small on a card (box: { x, y, w, h }): a panel with
 * a numbered badge, a few words beside it, and the whole figure posed as
 * pose with its kit and hold, scaled by k so pose point `from` lands on
 * box point `to`. kit/hold are functions of the joints.
 */
export function mini(pose, { box, k = 0.42, from, to, kit = () => [], hold = () => ({ near: [], far: [] }), n = '2', say = '' }: { box: any; k?: number; from: any; to: any; kit?: (...a: any[]) => any; hold?: (...a: any[]) => any; n?: string; say?: string }) {
  const j = joints(pose);
  const b = body(j);
  const h = hold(j);
  const P = [...kit(j), ...b.farArm, ...h.far, ...b.farLeg, ...b.trunk, ...b.nearLeg, ...h.near, ...b.nearArm, ...(h.over ?? [])];
  const T = (pt) => [to[0] + (pt[0] - from[0]) * k, to[1] + (pt[1] - from[1]) * k];
  return [
    { k: 'rect', x: box.x, y: box.y, w: box.w, h: box.h, rx: 6, c: 'panel', stroke: 'rule', sw: 1 },
    ...moved(unmarked(P), T, k),
    { k: 'circle', at: [box.x + 9, box.y + 9], r: 6.5, c: 'cyan' },
    { k: 'text', at: [box.x + 9, box.y + 12.5], s: n, size: 9, c: 'ink', anchor: 'middle', weight: 800 },
    { k: 'text', at: [box.x + 19, box.y + 12.5], s: say, size: 9, c: 'text', anchor: 'start', weight: 800 },
  ];
}

/**
 * The arm's tilt: a dashed line straight up from the shoulder (up units
 * long), an arc at radius r from it to the arm, and a short label (cyan,
 * the plan). Drawn on top, so the line shows beside the arm.
 */
export function tiltMark(j, { r = 44, up = 64, label = 'set this tilt', at = null, anchor = 'start' }: { r?: number; up?: number; label?: string; at?: any; anchor?: string } = {}) {
  const s = j.shoulder;
  const e = j.near.elbow;
  const a1 = -Math.PI / 2;
  const a2 = Math.atan2(e[1] - s[1], e[0] - s[0]);
  const arc = [];
  for (let i = 0; i <= 8; i++) {
    const a = a1 + ((a2 - a1) * i) / 8;
    arc.push([s[0] + r * Math.cos(a), s[1] + r * Math.sin(a)]);
  }
  const P: Mark[] = [
    { k: 'line', pts: [[s[0], s[1] - 16], [s[0], s[1] - up]], w: 2, c: 'cyan', dash: [4, 3] },
    { k: 'line', pts: arc, w: 3, c: 'cyan' },
  ];
  const where = at ?? [s[0] + r + 3, s[1] - r - 2];
  // label: one line, or several (\n), 11 units apart
  if (label) label.split('\n').forEach((t, i) => P.push({ k: 'text', at: [where[0], where[1] + i * 11], s: t, size: 10, c: 'cyan', anchor, weight: 800 }));
  return P;
}

/**
 * A short dumbbell hanging straight down from the hands: both palms cupped
 * flat under its top end, the handle and lower end below them. On the
 * near hand at j.near.wrist; faint draws it dim (behind the head). tilt:
 * degrees its lower end swings out toward +x (away from the head).
 */
export function cupped(at, { scale = 0.6, faint = false, tilt = 0 }: { scale?: number; faint?: boolean; tilt?: number } = {}) {
  const half = 10 * scale + Math.max(2.6, 4 * scale) + 2;
  return dumbbell(add(at, [half * Math.sin(rad(tilt)), half * Math.cos(rad(tilt))]), { deg: 90 - tilt, scale, faint, cup: true });
}

/**
 * The cupped grip from the front (top-left x, y; 76 x 66 panel): the top
 * end of the dumbbell resting on both flat palms, thumbs and fingers
 * making a diamond around the handle, which hangs down between them.
 */
export function cupGrip(x, y, { label = 'cup the top' }: { label?: string } = {}) {
  const cx = x + 38;
  const P: Mark[] = [{ k: 'rect', x, y, w: 76, h: 66, rx: 6, c: 'panel', stroke: 'rule', sw: 1 }];
  // the top plate (a wide block), the handle down from it, the lower plate
  P.push({ k: 'rect', x: cx - 18, y: y + 7, w: 36, h: 11, rx: 2, c: 'panel', stroke: 'kit', sw: 2.4 });
  P.push({ k: 'line', pts: [[cx, y + 18], [cx, y + 44]], w: 4, c: 'kit' });
  P.push({ k: 'rect', x: cx - 15, y: y + 44, w: 30, h: 8, rx: 2, c: 'panel', stroke: 'kit', sw: 2.4 });
  // two flat palms under the top plate, thumbs and index fingers meeting in a diamond round the handle
  for (const s of [-1, 1]) {
    P.push({ k: 'poly', pts: [[cx + s * 3, y + 19], [cx + s * 20, y + 19], [cx + s * 19, y + 31], [cx + s * 4, y + 29]], c: 'body' });
  }
  P.push({ k: 'line', pts: [[cx, y + 19], [cx - 5, y + 24], [cx, y + 29], [cx + 5, y + 24], [cx, y + 19]], w: 1.6, c: 'bg' });
  P.push({ k: 'text', at: [cx, y + 62], s: label, size: 9, c: 'cyan', anchor: 'middle', weight: 800 });
  return P;
}

/**
 * The REP bench with its seat tilted up at the front by seat degrees (the
 * Nighthawk's seat notches are -15/0/10/20°; 10° keeps the hips from
 * sliding on an incline or upright back pad). figure.ts bench() draws the
 * seat flat, so this swaps its seat block for a tilted one, pivoting at
 * the hinge. seat 0 is exactly bench().
 */
export function benchSeat(opts) {
  const { x0, y, incline = 0, hinge, seat = 0 } = opts;
  const p = bench(opts);
  if (!seat || !incline) return p;
  const h = hinge ?? (x0 + opts.x1) / 2;
  const rise = (h - x0) * Math.tan(rad(seat));
  const i = p.findIndex((q) => q.k === 'rect' && q.y === y && q.x === x0);
  p.splice(i, 1, { k: 'poly', pts: [[x0, y - rise], [h, y], [h, y + 8], [x0, y + 8 - rise]], c: 'panel', stroke: 'kit', sw: 2.6 });
  return p;
}

/**
 * Feet off the floor on purpose, listed as supports for the shared
 * floating-foot check (like figure-legs.ts hangs): the way in and out of a
 * bench press lifts both knees so they push the dumbbells up or rock you
 * up to sit. One spot under each foot of each given pose; every other
 * card's feet still have to stand on the floor or the bench.
 */
export function feetUp(...poses) {
  return poses.flatMap((pose) => ['near', 'far'].map((side) => {
    const s = joints(pose)[side];
    const low = Math.max(s.heel[1], s.toe[1]) + THICK.foot / 2;
    const x = (s.heel[0] + s.toe[0]) / 2;
    return { x0: x - 0.5, x1: x + 0.5, y: low }; // no hang flag: moves-legs.test.ts keeps that for the leg attachment
  }));
}

/**
 * The EZ bar end-on with small plates and a spring clip on (two short
 * handles off the sleeve, outside the plate): "Clips on" drawn, not only
 * said.
 */
export function ezEndClipped(at, { faint = false }: { faint?: boolean } = {}) {
  const c = faint ? 'far' : 'kit';
  return [...ezEndLight(at, { faint }),
    { k: 'line', pts: [add(at, [-2, -3]), add(at, [-7, -14])], w: 2.2, c },
    { k: 'line', pts: [add(at, [2, -3]), add(at, [7, -14])], w: 2.2, c }];
}

/** Clips on the EZ bar seen from the front (ezFront at cx, cy, width w): a collar just outside each plate. */
export function ezFrontClips(cx, cy, w) {
  const h = w / 2;
  return [-1, 1].map((s) => ({ k: 'rect', x: cx + s * h * 0.9 - 2, y: cy - 6, w: 4, h: 12, rx: 1.5, c: 'kit' }));
}

/**
 * A dumbbell drawn in front of everything (3/4 view: nudged a little down
 * and toward the viewer), with the fist back on top of its handle. For the
 * knee-drive and kick-up moments, where a dumbbell held on the knee would
 * otherwise hide behind the thigh or the forearm (fix list r5). Use it in a
 * card's extra with the hold's near dumbbell left out.
 */
export function inFront(j, { deg = 90, scale = 1, nudge = [2, 2], side = 'near' }: { deg?: number; scale?: number; nudge?: any; side?: string } = {}) {
  const w = j[side].wrist;
  const at = add(w, nudge);
  const db = gear(dumbbell(at, { deg, scale }), { kind: 'db', at, deg, scale, side, make: dumbbell });
  // a navy halo under it, so the kit-colored outline parts from the light body behind (like body()'s edged limbs)
  const halo = unmarked(db).map((p) => (p.k === 'line' ? { ...p, w: p.w + 3.5, c: 'bg' } : { ...p, stroke: 'bg', sw: p.sw + 3.5 }));
  return [
    ...halo,
    ...db,
    { k: 'circle', at: w, r: THICK.fist + 1.75, c: 'bg' },
    { k: 'circle', at: w, r: THICK.fist, c: 'body' },
  ];
}

/**
 * The EMPTY EZ bar end-on (no plates, no clips: skull crusher at its start
 * load, fix list r5): the sleeve's collar as a ring round the fist, smaller
 * than any plate. (A stub poking out on one side read as a hook floating
 * beside an empty hand.)
 */
export function ezEndEmpty(at, { faint = false }: { faint?: boolean } = {}) {
  const c = faint ? 'far' : 'kit';
  return gear([
    { k: 'circle', at, r: 8.8, c: 'none', stroke: c, sw: 2.6 },
    { k: 'circle', at, r: 3.2, c },
  ], { kind: 'bar', at, faint });
}

/** The empty EZ bar from the front (zig-zag middle, bare sleeves, no plates), hands on the inner bends. */
export function ezFrontBare(cx, cy, w) {
  const h = w / 2;
  const z = w * 0.07;
  const bar = [[cx - h, cy], [cx - h * 0.42, cy], [cx - h * 0.3, cy - z], [cx - h * 0.18, cy + z], [cx - h * 0.06, cy],
    [cx + h * 0.06, cy], [cx + h * 0.18, cy + z], [cx + h * 0.3, cy - z], [cx + h * 0.42, cy], [cx + h, cy]];
  const p: Mark[] = [{ k: 'line', pts: bar, w: 3, c: 'kit' }];
  for (const s of [-1, 1]) p.push({ k: 'rect', x: s < 0 ? cx - h : cx + h * 0.66, y: cy - 3, w: h * 0.34, h: 6, rx: 2, c: 'panel', stroke: 'kit', sw: 1.6 });
  for (const s of [-1, 1]) p.push({ k: 'rect', x: cx + s * h * 0.12 - 5, y: cy - 6, w: 10, h: 12, rx: 4, c: 'body' });
  return p;
}
