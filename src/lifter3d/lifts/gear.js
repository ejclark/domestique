/**
 * Gear the bench press doesn't need: one dumbbell anywhere, an EZ bar, a band, a plate to stand on, the bench's leg
 * lever, a wall, a towel; and the muscles that light up for the other lifts. three.js, so only a page loads it.
 *
 * A lift's gear list: { kind, hand } rides in that hand; { kind, at(solved, k) } goes where it says.
 *   bell    { hand: 'L' | 'R' } or at -> { at, axis }            r: how big its plates are, size: the whole of it, 1 or smaller
 *   bar     { hand: 'both' }                                     an EZ bar through both hands
 *   band    { hand: 'both' } or at -> { points: [a, b, ..] }     thinner the longer it is pulled
 *   plate   { at: [x, y, z] }                                    lying flat, its top y at 0.034
 *   lever   at -> { pivot: [x, y], roller: [x, y], plates?, gap? }  the leg attachment, across the bench at z 0; gap: how far each plate is off the middle
 *   post    { x, y, z? }                                         a pole with a band's loop round it at height y
 *   wall    { x, z? }     towel { at -> { at, axis } }
 *   toes    { height? }   no gear: his own shoes bend at the ball of the foot, so the toes stay flat on what he stands on when the heel is up
 */
import * as T from '../vendor/three.js';
import { COLOR, MUSCLES, makeBell } from '../stage.js';
import { add, sub, mul, unit, cross, len, turn, fromAxes, mix } from '../maths.js';
import { BENCH } from '../bench.js';
import { greenAt } from './green.js';

/** Soft balls round the body at rest (arms hanging out about 40 degrees), on the lifter's left; at most four a lift. */
export const MORE_MUSCLES = {
  biceps: [{ at: [0.315, 1.272, 0.052], r: [0.068, 0.072, 0.045] }, { at: [0.29, 1.3, 0.05], r: [0.05, 0.055, 0.045] }],
  triceps: [{ at: [0.292, 1.283, -0.03], r: [0.07, 0.08, 0.044] }, { at: [0.33, 1.235, -0.03], r: [0.055, 0.055, 0.04] }],
  forearms: [{ at: [0.405, 1.165, 0.06], r: [0.05, 0.06, 0.07] }],
  shoulders: [{ at: [0.235, 1.39, 0.026], r: [0.062, 0.06, 0.082] }, { at: [0.285, 1.36, 0.024], r: [0.056, 0.06, 0.066] }, { at: [0.312, 1.325, 0.022], r: [0.034, 0.04, 0.036] }], // the front and side of it, down to where it ties into the arm
  // the side of the shoulder down to where it ties into the arm, so a raised arm still shows it
  'side-delts': [{ at: [0.268, 1.408, 0.008], r: [0.058, 0.06, 0.082] }, { at: [0.298, 1.365, 0.01], r: [0.046, 0.055, 0.06] }, { at: [0.318, 1.33, 0.012], r: [0.03, 0.036, 0.032] }],
  'rear-delts': [{ at: [0.215, 1.375, -0.05], r: [0.06, 0.055, 0.045] }, { at: [0.09, 1.37, -0.09], r: [0.075, 0.06, 0.05] }],
  back: [{ at: [0.11, 1.22, -0.085], r: [0.085, 0.13, 0.07] }, { at: [0.085, 1.35, -0.09], r: [0.09, 0.07, 0.055] }],
  core: [{ at: [0.045, 1.1, 0.12], r: [0.055, 0.13, 0.07] }],
  glutes: [{ at: [0.09, 0.89, -0.12], r: [0.1, 0.1, 0.08] }],
  quads: [{ at: [0.128, 0.72, 0.085], r: [0.082, 0.2, 0.078] }, { at: [0.137, 0.59, 0.08], r: [0.066, 0.075, 0.06] }],
  hamstrings: [{ at: [0.125, 0.72, -0.07], r: [0.075, 0.17, 0.06] }, { at: [0.128, 0.595, -0.035], r: [0.058, 0.085, 0.04] }],
  calves: [{ at: [0.165, 0.38, -0.05], r: [0.06, 0.11, 0.055] }],
};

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
  bell: ({ r, size = 1 }) => { const g = makeBell(r ?? 0.082); g.scale.setScalar(size); return { g, put: (w, s) => along(g, w.at, w.axis, w.side) }; },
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
  plate: ({ at }) => { const g = new T.Group(), m = paint(0x1b2232, 0.6), rim = paint(COLOR.steel, 0.4, 0.6); const d = solid(new T.CylinderGeometry(0.225, 0.225, 0.034, 64), m), h = solid(new T.CylinderGeometry(0.05, 0.05, 0.036, 32), rim), lip = solid(new T.TorusGeometry(0.205, 0.012, 10, 64), paint(0x2a3550, 0.5)); lip.rotation.x = Math.PI / 2; lip.position.y = 0.0056; /* the flatter side up: the rim barely shows */ g.add(d, h, lip); g.position.set(at[0], 0.017, at[2]); return { g }; },
  lever: () => {
    const g = new T.Group(), steel = paint(COLOR.steel, 0.38, 0.75), foam = paint(0x10151f, 0.85), plate = paint(COLOR.plate, 0.42, 0.35), pin = paint(COLOR.grip, 0.3, 0.85);
    const beam = rod(steel, 4), post = rod(steel, 4), axle = rod(pin), roller = rod(foam, 24), peg = rod(pin), hub = rod(pin, 20), weights = [-1, 1].map(() => rod(plate, 40)); g.add(beam, post, axle, roller, peg, hub, ...weights);
    return { g, put: ({ pivot: [x, y], roller: [rx, ry], peg: at = 0.62, plates = 0.03, gap = 0.045, from = [-0.33, 0.33] }) => {
      const P = [x, y, 0], R = [rx, ry, 0], q = [mix(x, rx, at), mix(y, ry, at), 0];
      post.userData.set([from[0], from[1], 0], P, 0.026); beam.userData.set(P, R, 0.024); axle.userData.set([rx, ry, -0.2], [rx, ry, 0.2], 0.011); roller.userData.set([rx, ry, -0.19], [rx, ry, 0.19], 0.048); hub.userData.set([x, y, -0.045], [x, y, 0.045], 0.032);
      peg.userData.set([q[0], q[1], -0.13], [q[0], q[1], 0.13], 0.012); weights.forEach((w, i) => { const o = i ? 1 : -1; w.userData.set([q[0], q[1], o * gap], [q[0], q[1], o * (gap + plates)], 0.1); });
    } };
  },
  wall: ({ x, z = 0 }) => { const g = new T.Group(), m = solid(new T.BoxGeometry(0.05, 2.1, 1.5), paint(0x2a3a60, 0.95, 0, { transparent: true, opacity: 0.5 })); m.castShadow = false; m.position.set(x + (x < 0 ? -0.025 : 0.025), 1.05, z); g.add(m); return { g }; },
  toes: ({ height = 0 }, stage) => {
    const shoes = stage.lifter.group.children.filter((c) => c.isGroup), at = 0.15, soft = 0.03; // the ball of the foot, along the foot at rest
    const parts = shoes.map((h) => { const l = []; h.traverse((m) => { if (m.isMesh) l.push({ m, was: m.geometry.attributes.position.array.slice() }); }); return l; }), last = [0, 0];
    return { g: new T.Group(), put: ({ lift }) => ['L', 'R'].forEach((s, i) => {
      const d = lift(s, height); if (Math.abs(d - last[i]) < 0.05) return; last[i] = d;
      for (const { m, was } of parts[i]) { const p = m.geometry.attributes.position; for (let n = 0; n < p.count; n++) { const y = was[n * 3 + 1], z = was[n * 3 + 2], u = Math.min(Math.max((z - at + soft) / (2 * soft), 0), 1), a = (-d * Math.PI * u) / 180, r = z - at; p.array[n * 3 + 1] = u ? y * Math.cos(a) - r * Math.sin(a) : y; p.array[n * 3 + 2] = u ? at + y * Math.sin(a) + r * Math.cos(a) : z; } p.needsUpdate = true; m.geometry.computeVertexNormals(); }
    }) };
  },
  post: ({ x, y, z = 0 }) => {
    const g = new T.Group(), pole = rod(paint(COLOR.steel, 0.4, 0.7), 24), foot = rod(paint(COLOR.steel, 0.4, 0.7), 32), loop = solid(new T.TorusGeometry(0.052, 0.0085, 10, 32), paint(0x4f9bd8, 0.45));
    pole.userData.set([x, 0, z], [x, y + 0.35, z], 0.045); foot.userData.set([x, 0, z], [x, 0.012, z], 0.1); loop.rotation.x = Math.PI / 2; loop.position.set(x, y, z); g.add(pole, foot, loop); return { g };
  },
  towel: () => { const g = new T.Group(), m = rod(paint(0x55688f, 0.95), 20); g.add(m); return { g, put: ({ at, axis, long = 0.34, r = 0.035 }) => m.userData.set(sub(at, mul(unit(axis), long / 2)), add(at, mul(unit(axis), long / 2)), r) }; },
};
void BENCH; void turn;

const SPOTS = 6; // the most balls one lift's muscles may use
/**
 * The working muscles in green (green.js has the color), through the shorts too, on the lifter's own materials; answers a function of the load, 0..1.
 * A muscle the scene draws itself (MUSCLES in ../stage.js) is left to it. lift.lights 'L' or 'R': only that side works and lights.
 */
function shine(stage, lift) {
  const names = lift.muscles ?? [], own = names.filter((n) => !MUSCLES[n]), theirs = names.find((n) => MUSCLES[n]); stage.lifter.work(theirs);
  const list = own.flatMap((n) => MORE_MUSCLES[n] ?? []).slice(0, SPOTS), tone = { value: new T.Vector3() }, look = { value: new T.Vector2() }, side = { value: lift.lights === 'L' ? 1 : lift.lights === 'R' ? -1 : 0 };
  const at = { value: Array.from({ length: SPOTS }, (_, i) => new T.Vector3(...(list[i]?.at ?? [0, -9, 0]))) }, size = { value: Array.from({ length: SPOTS }, (_, i) => new T.Vector3(...(list[i]?.r ?? [1, 1, 1]))) };
  for (const part of ['skin', 'shorts']) {
    const m = stage.lifter.meshes[part].material, was = m.onBeforeCompile;
    m.onBeforeCompile = (sh, r) => {
      was?.call(m, sh, r); Object.assign(sh.uniforms, { shineTone: tone, shineLook: look, shineAt: at, shineSize: size, shineSide: side });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 atRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\natRest = position;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 atRest; uniform vec3 shineTone; uniform vec2 shineLook; uniform vec3 shineAt[${SPOTS}]; uniform vec3 shineSize[${SPOTS}]; uniform float shineSide;
float shining() { vec3 p = vec3(shineSide == 0.0 ? abs(atRest.x) : atRest.x * shineSide, atRest.yz); float d = 9.0; for (int i = 0; i < ${SPOTS}; i++) { float e = length((p - shineAt[i]) / shineSize[i]); float h = clamp(0.5 + 0.5 * (d - e) / 0.25, 0.0, 1.0); d = mix(d, e, h) - 0.25 * h * (1.0 - h); } return (1.0 - smoothstep(0.9, 1.02, d)) * smoothstep(0.004, 0.012, p.x); }`)
        .replace('#include <color_fragment>', '#include <color_fragment>\nfloat lit = shining(); diffuseColor.rgb = mix(diffuseColor.rgb, shineTone, lit * shineLook.x);')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += shineTone * lit * shineLook.y;');
    };
    m.customProgramCacheKey = () => `shine-${part}`; m.needsUpdate = true;
  }
  return (load) => { const g = greenAt(load); tone.value.set(...g.tone); look.value.set(list.length ? g.cover : 0, list.length ? g.glow : 0); };
}

/** The gear of a lift on a stage: put(solved, k) moves it. */
export function makeGear(stage, lift) {
  const light = shine(stage, lift);
  const list = (lift.gear ?? []).map((g) => { const m = MAKE[g.kind](g, stage); stage.scene.add(m.g); return { g, m }; });
  return {
    /** load: how hard the muscle works now, 0..1 (perform()'s own `load`). */
    put(solved, k, load = 0) { light(load); for (const { g, m } of list) m.put?.(whereIs(g, solved, k)); },
    list,
  };
}
export { whereIs } from './where.js';
import { whereIs } from './where.js';
