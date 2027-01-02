/**
 * Gear the bench press doesn't need: one dumbbell anywhere, an EZ bar, a band, a plate to stand on, the bench's leg
 * lever, a wall, a towel; and the green on the working muscles. three.js, so only a page loads it.
 *
 * A lift's gear list: { kind, hand } rides in that hand; { kind, at(solved, k) } goes where it says.
 *   bell    { hand: 'L' | 'R' } or at -> { at, axis }            r: how big its plates are, size: the whole of it, 1 or smaller
 *   bar     { hand: 'both' }                                     an EZ bar through both hands
 *   band    { hand: 'both' } or at -> { points: [a, b, ..] }     thinner the longer it is pulled
 *   plate   { at: [x, y, z] }                                    lying flat, its top y at 0.034
 *   lever   at -> { pivot: [x, y], roller: [x, y], plates?, gap? }  the leg attachment, across the bench at z 0; gap: how far each plate is off the middle
 *   legs    { side } at -> { swing, ext, curl }                  the real kind of leg attachment, at the head end (../leg-piece.ts); side: pounds on each horn
 *   post    { x, y, z? }                                         a pole with a band's loop round it at height y
 *   slope   { from: [x, y], to: [x, y], wide, post: x }          a preacher pad: its top face from the armpits down, on a post
 *   pullbar { y }                                               a bar to hang from, y high
 *   frame   { x, z }                                            the edge of a doorway, to hold on to: x its front, z its near face
 *   wall    { x, z? }     towel { at -> { at, axis } }
 *   cloth   at -> { points: [[x, y, z], ..], axis, long, thick }   a folded towel or mat lying along a line of points, `long` across it
 *   toes    { height? }   no gear: his own shoes bend at the ball of the foot, so the toes stay flat on what he stands on when the heel is up
 */
import { SHADES } from './shades.ts';
import { parts } from '../muscles.ts';
import { TINTED } from '../effort.ts';
import * as T from '../vendor/three.js';
import { makeLegPiece } from '../leg-piece.ts';
import { COLOR } from '../lifter.ts';
import { add, sub, mul, unit, cross, len, turn, fromAxes, mix } from '../maths.ts';
import { bendShoes } from '../shoe-bend.ts';
import { BENCH } from '../bench.ts';

const paint = (color, rough, metal = 0, more = {}) => new T.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...more });
const solid = (g, m) => { const x = new T.Mesh(g, m); x.castShadow = x.receiveShadow = true; return x; };
/** A rod between two points, as a mesh to be moved with rod.set(a, b, radius). */
function rod(mat, sides = 14) {
  const m = solid(new T.CylinderGeometry(1, 1, 1, sides), mat);
  m.userData.set = (a, b, r) => { const d = sub(b, a), l = len(d) || 1e-4, y = unit(d), x = unit(cross(y, Math.abs(y[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), z = cross(x, y); m.quaternion.set(...fromAxes(x, y, z)); m.position.set(...mul(add(a, b), 0.5)); m.scale.set(r, l, r); };
  return m;
}
/** Place a thing whose own z is its handle. side: which way its x should lean, so round things don't spin on their own. */
const along = (g, at, axis, side) => { const z = unit(axis), y = unit(cross(z, side ?? (Math.abs(z[1]) < 0.9 ? [1, 0.02, 0.01] : [1, 0, 0]))), x = cross(y, z); g.quaternion.set(...fromAxes(x, y, z)); g.position.set(...at); };

const MAKE = {
  bell: ({ lb, size = 1 }, stage) => { const g = stage.bell(lb); g.scale.setScalar(size); return { g, put: (w, s) => along(g, w.at, w.axis, w.side) }; },
  bar: () => {
    // an EZ bar: two gentle bends on each side of the middle, plates at the ends; its line runs along the row of knuckles
    const g = new T.Group(), steel = paint(COLOR.grip, 0.3, 0.85), plate = paint(COLOR.plate, 0.42, 0.35);
    const pts = [[-0.6, 0], [-0.24, 0], [-0.17, 0.028], [-0.085, -0.002], [0, 0.022], [0.085, -0.002], [0.17, 0.028], [0.24, 0], [0.6, 0]];
    for (let i = 1; i < pts.length; i++) { const p = rod(steel); p.userData.set([0, pts[i - 1][1], pts[i - 1][0]], [0, pts[i][1], pts[i][0]], 0.0135); g.add(p); const j = solid(new T.SphereGeometry(0.0135, 12, 8), steel); j.position.set(0, pts[i][1], pts[i][0]); g.add(j); }
    for (const o of [-1, 1]) for (const [z, r, w] of [[0.42, 0.1, 0.028], [0.45, 0.082, 0.022], [0.475, 0.028, 0.02]]) { const d = solid(new T.CylinderGeometry(r, r, w, 40), z > 0.46 ? steel : plate); d.rotation.x = Math.PI / 2; d.position.z = o * z; g.add(d); }
    return { g, put: (w) => along(g, w.at, w.axis, w.side) };
  },
  band: () => {
    const g = new T.Group(), mat = paint(0x4f9bd8, 0.45), rods = Array.from({ length: 8 }, () => { const r = rod(mat, 10); g.add(r); return r; }), ends = Array.from({ length: 9 }, () => { const b = solid(new T.SphereGeometry(1, 10, 8), mat); g.add(b); return b; });
    return { g, put: ({ points, slack = 0.42 }) => { let long = 0; for (let i = 1; i < points.length; i++) long += len(sub(points[i], points[i - 1])); const r = 0.0085 * Math.min(1, Math.sqrt(slack / Math.max(long, 0.1))) + 0.002; rods.forEach((m, i) => { m.visible = i < points.length - 1; if (m.visible) m.userData.set(points[i], points[i + 1], r); }); ends.forEach((m, i) => { m.visible = i < points.length; if (m.visible) { m.position.set(...points[i]); m.scale.setScalar(r); } }); } };
  },
  strap: () => { const g = new T.Group(), mat = paint(0x2f5f8c, 0.7), rods = [rod(mat, 8), rod(mat, 8)], tie = solid(new T.SphereGeometry(0.0095, 12, 8), mat); g.add(...rods, tie); return { g, put: ({ points: [a, b, c] }) => { rods[0].userData.set(a, b, 0.0055); rods[1].userData.set(c, b, 0.0055); tie.position.set(...b); } }; },
  plate: ({ at }) => { const g = new T.Group(), m = paint(0x1b2232, 0.6), rim = paint(COLOR.steel, 0.4, 0.6); const d = solid(new T.CylinderGeometry(0.225, 0.225, 0.034, 64), m), h = solid(new T.CylinderGeometry(0.05, 0.05, 0.036, 32), rim), lip = solid(new T.TorusGeometry(0.205, 0.012, 10, 64), paint(0x2a3550, 0.5)); lip.rotation.x = Math.PI / 2; lip.position.y = 0.0056; /* the flatter side up: the rim barely shows */ g.add(d, h, lip); g.position.set(at[0], 0.017, at[2]); return { g }; },
  legs: ({ side }, stage) => { const g = makeLegPiece(stage.wear); return { g, put: (w) => g.userData.set({ swing: w.swing, ext: w.ext, curl: w.curl, side: stage.side(side) }) }; },
  lever: () => {
    const g = new T.Group(), steel = paint(COLOR.steel, 0.38, 0.75), foam = paint(0x10151f, 0.85), plate = paint(COLOR.plate, 0.42, 0.35), pin = paint(COLOR.grip, 0.3, 0.85);
    const beam = rod(steel, 4), post = rod(steel, 4), axle = rod(pin), roller = rod(foam, 24), peg = rod(pin), hub = rod(pin, 20), weights = [-1, 1].map(() => rod(plate, 40)); g.add(beam, post, axle, roller, peg, hub, ...weights);
    return { g, put: ({ pivot: [x, y], roller: [rx, ry], peg: at = 0.62, plates = 0.03, gap = 0.045, from = [-0.33, 0.33] }) => {
      const P = [x, y, 0], R = [rx, ry, 0], q = [mix(x, rx, at), mix(y, ry, at), 0];
      post.userData.set([from[0], from[1], 0], P, 0.026); beam.userData.set(P, R, 0.024); axle.userData.set([rx, ry, -0.2], [rx, ry, 0.2], 0.011); roller.userData.set([rx, ry, -0.19], [rx, ry, 0.19], 0.048); hub.userData.set([x, y, -0.045], [x, y, 0.045], 0.032);
      peg.userData.set([q[0], q[1], -0.13], [q[0], q[1], 0.13], 0.012); weights.forEach((w, i) => { const o = i ? 1 : -1; w.userData.set([q[0], q[1], o * gap], [q[0], q[1], o * (gap + plates)], 0.1); });
    } };
  },
  wall: ({ x, z = 0 }) => { const g = new T.Group(), m = solid(new T.BoxGeometry(0.05, 2.1, 1.5), paint(0x232f4c, 0.95, 0, { transparent: true, opacity: 0.85 })); m.castShadow = false; m.position.set(x + (x < 0 ? -0.025 : 0.025), 1.05, z); g.add(m); return { g }; },
  slope: ({ from, to, wide = 0.58, thick = 0.06, post: px }) => {
    const g = new T.Group(), foam = paint(0x1d2740, 0.8), steel = paint(COLOR.steel, 0.38, 0.75), A = [...from, 0], B = [...to, 0], d = unit(sub(B, A)), up = [d[1], -d[0], 0], n = up[1] < 0 ? mul(up, -1) : up, long = len(sub(B, A));
    const at = (u, v, z) => add(add(A, mul(d, u)), add(mul(n, v), [0, 0, z])), r = thick / 2, slab = solid(new T.BoxGeometry(long - 2 * r, thick, wide - 2 * r), foam), m = at(long / 2, -r, 0), board = solid(new T.BoxGeometry(long * 0.8, 0.012, wide * 0.8), steel), b = at(long / 2, -thick - 0.004, 0);
    for (const [x, c] of [[slab, m], [board, b]]) { x.quaternion.set(...fromAxes(d, n, cross(d, n))); x.position.set(...c); g.add(x); }
    // round edges all the way about: an arm rests on padding, not on a corner
    const c = [at(r, -r, r - wide / 2), at(long - r, -r, r - wide / 2), at(long - r, -r, wide / 2 - r), at(r, -r, wide / 2 - r)];
    c.forEach((p, i) => { const e = rod(foam, 20), k = solid(new T.SphereGeometry(r, 16, 12), foam); e.userData.set(p, c[(i + 1) % 4], r); k.position.set(...p); g.add(e, k); });
    const pole = rod(steel, 4), foot = rod(steel, 4), t = (px - A[0]) / d[0]; pole.userData.set([px, 0.02, 0], at(t, -thick, 0), 0.026); foot.userData.set([px, 0.02, -0.2], [px, 0.02, 0.2], 0.026); g.add(pole, foot); return { g };
  },
  frame: ({ x = 0, z }) => { // the wall runs away behind him, its near edge is the jamb he holds
    const g = new T.Group(), jamb = solid(new T.BoxGeometry(0.1, 2.05, 0.05), paint(0x55688f, 0.8)), wall = solid(new T.BoxGeometry(0.7, 2.05, 0.036), paint(0x2a3a60, 0.95, 0, { transparent: true, opacity: 0.45 }));
    wall.castShadow = false; jamb.position.set(x + 0.05, 1.025, z - 0.025); wall.position.set(x + 0.45, 1.025, z - 0.025); g.add(jamb, wall); return { g };
  },
  pullbar: ({ y }) => { // the bar he hangs from: straight, with a grip in the middle, held from above by two short arms that end out of the way of him
    const g = new T.Group(), steel = paint(COLOR.steel, 0.35, 0.75), arm = paint(0x55688f, 0.7), bar = rod(steel, 24), sleeve = rod(paint(0x2a3350, 0.85), 24);
    bar.userData.set([0, y, -0.56], [0, y, 0.56], 0.014); sleeve.userData.set([0, y, -0.36], [0, y, 0.36], 0.0148); g.add(bar, sleeve);
    for (const o of [-1, 1]) { const up = rod(arm, 16), cap = solid(new T.CylinderGeometry(0.03, 0.03, 0.03, 24), arm); up.userData.set([0, y, o * 0.5], [0.16, y + 0.24, o * 0.5], 0.013); cap.rotation.x = Math.PI / 2; cap.position.set(0, y, o * 0.5); g.add(up, cap); }
    return { g };
  },
  toes: ({ height = 0 }, stage) => ({ g: new T.Group(), put: ({ lift }) => bendShoes(stage, { L: lift('L', height), R: lift('R', height) }) }),
  post: ({ x, y, z = 0 }) => {
    const g = new T.Group(), pole = rod(paint(COLOR.steel, 0.4, 0.7), 24), foot = rod(paint(COLOR.steel, 0.4, 0.7), 32), loop = solid(new T.TorusGeometry(0.052, 0.0085, 10, 32), paint(0x4f9bd8, 0.45));
    pole.userData.set([x, 0, z], [x, y + 0.35, z], 0.045); foot.userData.set([x, 0, z], [x, 0.012, z], 0.1); loop.rotation.x = Math.PI / 2; loop.position.set(x, y, z); g.add(pole, foot, loop); return { g };
  },
  cloth: ({ color = 0x55688f, count = 13 }) => {
    // a closed band round the line, five slices across so its sides are round and not cut
    const g = new T.Group(), ACROSS = [[-1, 0.35], [-0.94, 0.85], [0, 1], [0.94, 0.85], [1, 0.35]], n = count * 2, geo = new T.BufferGeometry(), pos = new Float32Array(ACROSS.length * n * 3), idx = [];
    for (let a = 0; a < ACROSS.length - 1; a++) for (let i = 0; i < n; i++) { const p = a * n + i, q = a * n + ((i + 1) % n); idx.push(p, q, p + n, q, q + n, p + n); }
    for (const a of [0, ACROSS.length - 1]) for (let i = 0; i < count - 1; i++) { const p = a * n + i, q = a * n + (n - 1 - i); idx.push(p, p + 1, q, p + 1, q - 1, q); }
    geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setIndex(idx); const m = solid(geo, paint(color, 0.95, 0, { side: T.DoubleSide })); m.frustumCulled = false; g.add(m);
    return { g, put: ({ points, axis, long = 0.34, thick = 0.02 }) => {
      const z = unit(axis), up = points.map((p, i) => unit(cross(z, sub(points[Math.min(i + 1, count - 1)], points[Math.max(i - 1, 0)]))));
      ACROSS.forEach(([w, h], a) => { for (let i = 0; i < n; i++) { const k = i < count ? i : n - 1 - i, side = i < count ? 1 : -1, end = k === 0 || k === count - 1 ? 0.45 : 1, p = add(points[k], add(mul(z, (w * long) / 2), mul(up[k], (side * h * end * thick) / 2))); pos.set(p, (a * n + i) * 3); } });
      geo.attributes.position.needsUpdate = true; geo.computeVertexNormals();
    } };
  },
  towel: () => { const g = new T.Group(), m = rod(paint(0x55688f, 0.95), 20); g.add(m); return { g, put: ({ at, axis, long = 0.34, r = 0.035 }) => m.userData.set(sub(at, mul(unit(axis), long / 2)), add(at, mul(unit(axis), long / 2)), r) }; },
};
void BENCH; void turn;

/** Flesh that answers: the ribs fill with his breath, the belly fills with it too and draws in as he braces. Bones made a little wider after the pose, so no joint moves; the most, as shares. The muscles' own bellies are effort.ts's. */
export const SWELL = { chest: 0.17, sides: 0.07, belly: 0.09, tight: 0.07 };
/** How much wider each bone of his trunk is now: { bone name: [side to side, front to back] }. brace comes from perform().at(). */
export function swells({ fill, core }) {
  const u = fill - 0.4, ribs = [SWELL.sides * u, SWELL.chest * u], belly = [0.01 * u, SWELL.belly * u - SWELL.tight * core];
  return { spine01: ribs, spine02: ribs, spine03: belly, spine04: belly };
}
/** Which parts tighten without doing the lift, from the brace: names of muscles.ts. A part that does the work keeps to the lift's own load. */
const HELD = { 'abs-upper': 'core', 'abs-lower': 'core', obliques: 'core', erectors: 'back', grip: 'forearms', 'traps-upper': 'neck', 'delt-front': 'shoulders', 'delt-rear': 'shoulders', 'glute-upper': 'glutes', 'glute-lower': 'glutes', 'quad-front': 'quads', 'quad-outer': 'quads', 'quad-inner': 'quads', 'ham-outer-long': 'hamstrings', 'ham-inner-round': 'hamstrings', 'calf-outer': 'calves', 'calf-inner': 'calves' };
export const holding = (brace, does) => Object.fromEntries(Object.entries(HELD).filter(([p]) => !((does[p] ?? 0) >= TINTED)).map(([p, from]) => [p, brace[from]]));
/** Lets a stage's lifter show swells(): answers a setter. Needs the body bent by the graphics card (its bones' matrices); elsewhere it does nothing. */
function fleshy(stage, body) {
  if (stage.flesh) return stage.flesh; // several lifts on one stage share it
  const { lifter } = stage, bones = lifter.meshes.skin.skeleton?.bones, at = body?.rig.at; let now: Record<string, [number, number]>|null = null; if (!bones || !at) return () => {};
  const m = new T.Matrix4(), was = lifter.pose;
  lifter.pose = (solved) => { was(solved); for (const [n, [x, z]] of Object.entries(now ?? {})) bones[at[n]].matrixWorld.multiply(m.makeScale(1 + x, 1, 1 + z)); };
  return (stage.flesh = (s) => { now = s; });
}

/** The gear of a lift on a stage: put(solved, k, moment) moves it; moment: what perform().at() answered, so his trunk breathes and the rest of him tightens (optional). */
export function makeGear(stage, lift, body = null) {
  const does = SHADES[lift.id] ?? lift.muscles ?? [], share = parts(does), flesh = fleshy(stage, body);
  const works = () => stage.lifter.work(does, lift.lights); works(); // the whole muscles, on the skin and through the shorts (../muscles.ts)
  const list = (lift.gear ?? []).map((g) => { const m = MAKE[g.kind](g, stage); stage.scene.add(m.g); return { g, m }; });
  return {
    put(solved, k, moment = null) { const b = moment?.brace; flesh(b ? swells(b) : null); stage.lifter.tense(b ? holding(b, share) : {}); for (const { g, m } of list) m.put?.(whereIs(g, solved, k)); },
    list, works,
  };
}
import { whereIs } from './where.ts';
