/**
 * From the lift just done to the next one, as one lifter who never leaves the screen (Eric, Dec 25: a man lying on a bench,
 * then a man standing, "I'm not sure what that signified"): a moment where they finished, then up, over to the next place, and
 * there the way in begins (film.ts). Nothing is drawn per pair of lifts. Getting up is a lift's own way in played backwards
 * (leadin.ts), which is also the safe way to put its weights down; a lift without one gets up in the way its place asks for,
 * from its back, its front or a seat (UP). Between the two they walk, and the old place goes by.
 *
 *   passage(from, to) -> { sec, over, lead, svg(t), joints(t), box(t) } | null
 *
 * over: seconds the finished lift is still the subject; lead: it ends standing where the next way in starts (else on its first
 * rep). Null when either is drawn from the front: turning the camera would be a cut. Pure; t is in seconds.
 */
import { body, joints, worn, add, lerp, FLOOR } from './figure.ts';
import { frontJoints, frontBody } from './figure-views.ts';
import { gripOf } from './grips.ts';
import { gearIn } from './rig.ts';
import { tween } from './tween.ts';
import { moveFor } from './technique.ts';
import { scaled, poseOf, viewOf, reach, toCard, toSvg, esc, repBox, PIC } from './card.ts';
import { wayIn, wayPose, wayScene, wayWorld } from './getin.ts';
import { fromStart } from './leadin.ts';
import type { Pose } from './figure.ts';

/** Our own numbers, seconds: a look at the finished lift, a step of getting up (and the most for all of it), and the walk. */
const HOLD_SEC = 0.7;
/** The finished lift is named for this long. */
const OVER_SEC = 1.8;
const UP_STEP = 0.7;
const UP_MOST = 3.2;
const WALK_SEC = 1.4;
const TURN_SEC = 0.5;
/** Air around the lifter, in the drawing's units, and how long before and after a part would stick out the picture makes room for it, seconds. */
const AIR = 4;
const ROOM_SEC = 0.4;
/** From standing to where a way in begins, or back, when that is not upright. */
const SETTLE_SEC = 0.4;
/** A turn, as they face us halfway: how narrow the side view gets, and the front one, where one becomes the other. */
const NARROW = { side: 0.8, front: 0.6, swap: 0.3 };
/** How far the walk goes, in the drawing's units (a person is about 160), and how many steps that is. */
const FAR = 110;
const STEPS = 5;
/** Where each foot stands, as a part of the way: they start and end side by side. */
const NEAR = [0, 0.4, 0.8, 1];
const BACK = [0, 0.6, 1];

const clamp = (x) => Math.min(Math.max(x, 0), 1);
const ease = (x) => 0.5 - Math.cos(Math.PI * clamp(x)) / 2;

/** Standing, hands empty, the feet about here. */
const stand = (x, face) => ({
  face, hip: [x - 2 * face, 98], lean: 0, head: 0,
  legs: { near: { ankle: [x, 177], foot: face > 0 ? 0 : 180, bend: -face }, far: { ankle: [x - 4 * face, 177], foot: face > 0 ? 0 : 180, bend: -face } },
  arms: { near: { wrist: [x - face, 104.4], bend: face }, far: { wrist: [x - 4 * face, 104], bend: face } },
});

/** Getting up where nobody drew a way in: from the rep's start to standing, by how the body lies. @returns poses, standing first */
function UP(pose: Pose): Pose[] {
  const face = pose.face ?? 1;
  const at = (x, y) => [pose.hip[0] + x * face, y];
  const feet = (x, y = 177, foot = face > 0 ? 0 : 180) => ({ ankle: at(x, y), foot, bend: -face });
  const mid = (pose.legs.near.ankle[0] + pose.legs.far.ankle[0]) / 2;
  const lies = Math.abs(pose.lean ?? 0) > 60;
  if (lies && pose.hip[1] > 155) { // on their back on the floor: sit up, feet under, stand
    const bend = Math.sign(pose.arms.near.bend) || face; // the elbows fold the way they already do
    const sat = { ...stand(0, face), hip: pose.hip, lean: -18 * face, head: 6, nod: 36, legs: { near: feet(33), far: feet(29) }, arms: { near: { wrist: at(25, 138), bend }, far: { wrist: at(22, 137), bend } } };
    const low = { ...sat, nod: 0, hip: at(6, 158), lean: 45 * face, head: -18, arms: { near: { wrist: at(33, 175), bend }, far: { wrist: at(29, 174), bend } } };
    return [stand(at(33, 0)[0], face), low, sat, pose];
  }
  if (lies) { // face down on the bench: push up on both hands, one foot down on this side of it, stand
    const up = { ...stand(0, face), hip: at(-16, 112), lean: 52 * face, head: -12, legs: { near: feet(-24), far: feet(-58, 140, face > 0 ? 80 : 100) }, arms: { near: { wrist: at(48, 138), bend: face }, far: { wrist: at(44, 138), bend: face } } };
    return [stand(at(-22, 0)[0], face), up, pose];
  }
  return [stand(mid, face), pose.hip[1] > 112 ? { ...pose, nod: 34 } : pose]; // seated, leaning or standing: straight up
}

const places = new WeakMap();
/**
 * A lift's place: how to get from standing in it (0) to its first rep (n).
 * */
function placeOf(move): {whole?: (at: number) => Loose[], n: number, lead: Loose|null, face: number, k: number, pose: (at: number) => Pose, world: (at: number) => Loose[]}|null {
  if (!places.has(move)) places.set(move, viewOf(move, 'start') === 'front' ? null : make(move));
  return places.get(move);
}

function make(move) {
  const lead = fromStart(move);
  const k = move.scale ?? 1;
  if (lead) {
    const n = wayIn(lead).length - 1;
    return { n, lead, k, face: wayPose(lead, 0).face ?? 1, pose: (at) => wayPose(lead, at), world: (at) => wayWorld(lead, at), whole: (at) => wayScene(lead, at).slice(2) };
  }
  const poses = UP(poseOf(move, 'start'));
  const n = poses.length - 1;
  const j = joints(poses[n]);
  const held = move.hold(j, 'start');
  const gear = [...held.far, ...held.near];
  const kit = move.kit(j, 'start');
  const low = Math.max(FLOOR - 24, ...gear.filter((p) => p.pts || p.at).flatMap((p) => p.pts ?? [p.at]).map((p) => p[1]));
  /** What the hands held goes down first: it is on the floor by the time they stand. */
  const down = (at) => ease((n - at) / Math.min(n, 0.6)) * (gearIn(gear).some((g) => !g.still) ? FLOOR - 4 - low : 0);
  const shift = (p, y) => ({ ...p, ...(p.a && { a: add(p.a, [0, y]), b: add(p.b, [0, y]) }), ...(p.pts && { pts: p.pts.map((q) => add(q, [0, y])) }), ...(p.at && { at: add(p.at, [0, y]) }) });
  return {
    n, lead: null, k, face: poses[0].face, world: (at) => [...kit, ...gear.map((p) => shift(p, down(at)))],
    pose: (at) => { const i = Math.min(Math.floor(clamp(at / n) * n), n - 1); return tween(poses[i], poses[i + 1], at - i); },
  };
}

const ink = (move, prims) => scaled(move, worn() ? prims.map(worn().mark) : prims);
/** Standing, facing us: the middle of a turn. */
const leg = (x, knee, bend) => ({ ankle: [x, 177], foot: knee, bend });
const FACING = frontJoints({ hip: [0, 98], lean: 0, head: 0, legs: { near: leg(9, 25, -1), far: leg(-9, 155, 1) }, arms: { near: { wrist: [18, 104], bend: 0 }, far: { wrist: [-18, 104], bend: 0 } } });
const facingUs = () => { const f = frontBody(FACING, { load: { near: [], far: [] } }); return ink({}, [...f.farArm, ...f.farLeg, ...f.trunk, ...f.nearLeg, ...f.nearArm]); };

/** The body alone, over whatever is behind it. */
const person = (move, pose) => { const f = body(joints(pose), { load: { near: [], far: [] }, ...gripOf(move.id) }); return ink(move, [...f.farArm, ...f.farLeg, ...f.trunk, ...f.nearLeg, ...f.nearArm]); };

/** A walk: where they are in it, 0 to 1, as a pose about x = 0. Each foot stays put while the other goes. */
function walk(x, face) {
  const foot = (stands) => { // where this foot is, ahead of or behind the hips, and how high: it stands at each of these in turn
    const s = x * STEPS - (stands === NEAR ? 0 : 1);
    const n = Math.min(Math.max(Math.floor(s / 2), 0), stands.length - 2);
    const u = clamp(s - n * 2); // a step to move, a step to stand
    return [(lerp(stands[n], stands[n + 1], ease(u)) - x) * FAR, 177 - 9 * Math.sin(Math.PI * u)];
  };
  const [near, back] = [foot(NEAR), foot(BACK)];
  const swing = Math.sin(Math.PI * (x * STEPS)) * 15 * Math.sin(Math.PI * x) ** 0.5;
  const p = stand(0, face);
  const at = (o, [dx, y]: number[]) => ({ ...o, ankle: [dx * face + (o === p.legs.far ? -4 * face : 0), y] });
  const reachOf = Math.max(Math.abs(near[0]), Math.abs(back[0]));
  return {
    ...p, hip: [-2 * face, 98 + Math.min(reachOf * 0.12, 4)], lean: 3 * face * Math.sin(Math.PI * x),
    legs: { near: at(p.legs.near, near), far: at(p.legs.far, back) },
    arms: { near: { wrist: [-face + swing * face, 104.4 - Math.abs(swing) * 0.15], bend: face }, far: { wrist: [-4 * face - swing * face, 104 - Math.abs(swing) * 0.15], bend: face } },
  };
}

/** A lift's joints as they lie in its picture (move.scale). */
export const onCard = (move, j) => deep(j, (p) => toCard(move, p));

/** A pose somewhere else. */
const moved = (p, dx) => {
  const by = (o, key) => ({ ...o, [key]: add(o[key], [dx, 0]) });
  const limbs = (l, key) => ({ ...l, near: by(l.near, key), far: by(l.far, key) });
  return { ...p, hip: add(p.hip, [dx, 0]), legs: limbs(p.legs, 'ankle'), arms: limbs(p.arms, 'wrist') };
};
/** Seconds to get from this pose to just standing there. */
const settle = (pose) => {
  const [a, b] = [joints(pose), joints(moved(stand(0, pose.face ?? 1), pose.legs.near.ankle[0]))];
  const off = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
  return Math.max(off(a.hip, b.hip), off(a.shoulder, b.shoulder), ...['near', 'far'].flatMap((s) => [off(a[s].wrist, b[s].wrist), off(a[s].ankle, b[s].ankle)])) > 5 ? SETTLE_SEC : 0;
};

/** Room for a place and everyone getting in and out of it, as [x, y, w, h] in its own picture. */
const boxes = new Map();
function boxOf(move, place) {
  if (!boxes.has(move.id)) {
    const all = Array.from({ length: place.n * 3 + 1 }, (_, k) => k / 3).flatMap((at) => ink(move, [...place.world(at)]).concat(person(move, place.pose(at)))).filter((p) => p.k !== 'text').map(reach);
    const [x0, x1, y0] = [Math.min(...all.map((b) => b[0])) - 6, Math.max(...all.map((b) => b[2])) + 6, Math.min(...all.map((b) => b[1])) - 4];
    boxes.set(move.id, [x0, y0, x1 - x0, FLOOR + 15 - y0]);
  }
  return boxes.get(move.id);
}
/** The same box a lift's own way in is seen through (film.ts). */
export const wayBox = (move) => { const place = placeOf(move); return place && boxOf(move, place); };

const mixed = (p, q, u) => Object.fromEntries(Object.entries(p).map(([k, v]) => [k, Array.isArray(v) && typeof v[0] === 'number' ? v.map((x, i) => lerp(x, q[k][i], u)) : v && typeof v === 'object' && !Array.isArray(v) ? mixed(v, q[k], u) : v]));
const map1 = (w) => (p) => [w.dx + p[0] * w.k, FLOOR + (p[1] - FLOOR) * w.k];
const deep = (j, f) => Object.fromEntries(Object.entries(j).map(([k, v]) => [k, Array.isArray(v) && typeof v[0] === 'number' ? f(v) : v && typeof v === 'object' && !Array.isArray(v) ? deep(v, f) : v]));

const points = (j) => Object.values(j).flatMap((v) => (Array.isArray(v) && typeof v[0] === 'number' ? [v] : v && typeof v === 'object' && !Array.isArray(v) ? points(v) : []));

/**
 * The picture as it was aimed, with room for the lifter at every moment: a foot that swings out on the way up is never cut off.
 * What each side lacks is the most of the moments around it, evened out over the same time, so the picture widens before the foot
 * gets there and nobody sees it move. @param lifter the joints
 */
function roomFor(sec, aim: (t: number) => number[], lifter: (t: number) => Loose) {
  const FPS = 20, near = Math.round(ROOM_SEC * FPS), n = Math.ceil(sec * FPS) + 1;
  const lacks = Array.from({ length: n }, (_, i) => {
    const t = Math.min(i / FPS, sec);
    const [x, y, w, h] = aim(t), ps = points(lifter(t));
    const [xs, ys] = [ps.map((p) => p[0]), ps.map((p) => p[1])];
    return [x - Math.min(...xs), y - Math.min(...ys), Math.max(...xs) - x - w, Math.max(...ys) - y - h].map((v) => Math.max(v + AIR, 0));
  });
  const around = (list, i, f) => list[0].map((_, side) => f(Array.from({ length: near * 2 + 1 }, (_, k) => list[Math.min(Math.max(i + k - near, 0), n - 1)][side])));
  const most = lacks.map((_, i) => around(lacks, i, (l) => Math.max(...l)));
  const even = most.map((_, i) => around(most, i, (l) => l.reduce((a, v) => a + v, 0) / l.length));
  return (t) => {
    const i = Math.min(clamp(t / sec) * sec * FPS, n - 1), k = Math.floor(i);
    const ends = Math.min(clamp((sec - t) / ROOM_SEC), clamp(t / ROOM_SEC)); // the pictures before and after have their own
    const [l, u, r, d] = even[k].map((v, side) => lerp(v, even[Math.min(k + 1, n - 1)][side], i - k) * ends);
    const [x, y, w, h] = aim(t);
    return [x - l, y - u, w + l + r, h + u + d];
  };
}

/** @param down steps of getting up already done when it begins: sitting up after a press (put-down.ts) */
export function passage(from, to, down: number = 0) {
  const [a, b] = [moveFor(from), moveFor(to)];
  const [A, B] = [a && placeOf(a), b && placeOf(b)];
  if (!A || !B || from === to) return null;
  const left = Math.max(A.lead ? A.n - down : A.n, 0);
  const up = Math.min(left * UP_STEP, UP_MOST);
  const turn = A.face === B.face ? 0 : TURN_SEC;
  const inSec = B.lead ? 0 : B.n * UP_STEP;
  const [from0, to0] = [A.pose(0), B.pose(0)];
  const [t1, off0, off1] = [HOLD_SEC, settle(from0), settle(to0)];
  const [tu, t2, t3, tt, t4] = [t1 + up, t1 + up + off0, t1 + up + off0 + WALK_SEC, t1 + up + off0 + WALK_SEC + turn, t1 + up + off0 + WALK_SEC + turn + off1];
  const sec = t4 + inSec;
  // the next place's picture is the measure of everything: the old one lies FAR behind it
  const spot = (move, pose) => toCard(move, [pose.legs.near.ankle[0], 177])[0];
  const [xa, xb] = [spot(a, A.pose(0)), spot(b, B.pose(0))];
  const off = xb - A.face * FAR - xa;
  const [boxA, boxB, rep] = [boxOf(a, A), boxOf(b, B), left < A.n ? [0, 0, PIC, PIC] : repBox(a).split(' ').map(Number)];
  const shifted = ([x, ...r]) => [x + off, ...r];
  const repB = B.lead ? boxB : repBox(b).split(' ').map(Number);
  const mix = (p, q, u) => p.map((v, k) => lerp(v, q[k], u));
  const aim = (t) => (t < t2 ? shifted(mix(rep, boxA, ease((t - t1 * 0.5) / (t2 - t1 * 0.5)))) : t < t3 ? mix(shifted(boxA), boxB, ease((t - t2) / WALK_SEC)) : mix(boxB, repB, ease((t - t4) / (inSec || 1))));
  const upAt = (t) => left * (1 - glide(clamp((t - t1) / up), left));
  const inAt = (t) => glide(clamp((t - t4) / (inSec || 1)), B.n) * B.n;
  /** Everyone's place in the next picture. */
  const who = (t): {move?: Loose, pose: Pose, dx: number, k?: number, wide: number, round?: number, front?: boolean} => {
    if (t < tu) return { move: a, pose: A.pose(upAt(t)), dx: off, wide: 1 };
    if (t < t2) return { move: a, pose: tween(from0, moved(stand(0, A.face), from0.legs.near.ankle[0]), (t - tu) / off0), dx: off, wide: 1 };
    if (t < t3) { const u = clamp((t - t2) / WALK_SEC); const x = lerp(u, ease(u), 0.35); return { pose: walk(x, A.face), dx: xa + off + A.face * FAR * x, k: lerp(A.k, B.k, x), wide: 1 }; }
    if (t < tt) { // to the front, and round to the other side
      const x = ease((t - t3) / turn);
      const far = Math.min(x, 1 - x) / 0.5;
      const front = far > NARROW.swap;
      const wide = front ? lerp(NARROW.front, 1, (far - NARROW.swap) / (1 - NARROW.swap)) : lerp(1, NARROW.side, far / NARROW.swap);
      return { pose: walk(x < 0.5 ? 1 : 0, x < 0.5 ? A.face : B.face), round: x, front, dx: xb, k: B.k, wide };
    }
    if (t < t4) return { move: b, pose: tween(moved(stand(0, B.face), to0.legs.near.ankle[0]), to0, (t - tt) / off1), dx: 0, wide: 1 };
    return { move: b, pose: B.pose(inAt(t)), dx: 0, wide: 1 };
  };
  const lifter = (t) => {
    const w = who(t);
    const map = w.move ? (p) => add(toCard(w.move, p), [w.dx, 0]) : (p) => [w.dx + p[0] * w.k * w.wide, FLOOR + (p[1] - FLOOR) * w.k];
    if (w.round != null) return mixed(deep(joints(walk(1, A.face)), map1(w)), deep(joints(walk(0, B.face)), map1(w)), w.round); // each part swings round to its other side
    return deep(joints(w.pose), map);
  };
  let room = null;
  const box = (t) => { room ??= roomFor(sec, aim, lifter); return room(t); };
  const g = (prims, { dx = 0, o = 1, more = '', by = false }: { dx?: number; o?: number; more?: string; by?: boolean } = {}) => (o <= 0 ? '' : `<g${by ? ' class="st-goes-by"' : ''}${dx || more ? ` transform="translate(${dx.toFixed(2)})${more}"` : ''}${o < 1 ? ` opacity="${o.toFixed(2)}"` : ''}>${prims.map(toSvg).join('')}</g>`);
  const floor = { k: 'line', pts: [[Math.min(6, off + 6), FLOOR], [Math.max(PIC - 6, off + PIC - 6), FLOOR]], w: 1.5, c: 'rule' };
  const small = (k) => ({ id: '', scale: k });
  return {
    sec, over: Math.min(OVER_SEC, t2), lead: B.lead, box: (t) => box(t),
    joints: lifter,
    svg(t) {
      const w = who(t);
      const past = t < t2 ? 0 : clamp((t - t2) / WALK_SEC);
      const lone = w.front ? facingUs() : w.move ? person(w.move, w.pose) : person(small(1), w.pose);
      return `<svg class="st-fig" data-drawn="1" viewBox="${box(t).map((v) => v.toFixed(2)).join(' ')}" role="img" aria-label="${esc(`From ${a.name} to ${b.name}`)}">${[
        g([floor]),
        t < tu && A.whole ? g(A.whole(upAt(t)), { dx: off }) : g(ink(a, A.world(t < tu ? upAt(t) : 0)), { dx: off, o: 1 - ease((past - 0.35) / 0.6), by: past > 0 }),
        g(ink(b, B.world(t < t4 ? 0 : inAt(t))), { o: ease((past - 0.05) / 0.6), by: past < 1 }),
        t < tu && A.whole ? '' : g(lone, { dx: w.dx, more: w.move ? '' : ` translate(0 ${FLOOR}) scale(${(w.k * w.wide).toFixed(3)} ${w.k.toFixed(3)}) translate(0 ${-FLOOR})` }),
      ].join('')}</svg>`;
    },
  };
}

/** Through n steps without stopping at each: a soft start and a soft end, and a breath between. */
function glide(x, n) {
  const all = lerp(x, ease(x), 0.8) * n;
  const i = Math.max(0, Math.min(Math.floor(all), n - 1));
  return n ? (i + lerp(all - i, ease(all - i), 0.35)) / n : 1;
}
