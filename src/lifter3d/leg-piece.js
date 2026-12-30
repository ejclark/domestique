/**
 * The leg attachment, for leg extensions and lying leg curls. It stands at the head end of the bench, not under the seat: the whole bench is one
 * slope of 15 degrees, back up a notch and seat down a notch, high end here (LEG_BENCH). One lever turns on a pivot at his knees and carries three things:
 * the lower rollers for extensions, the upper rollers for curls, and a horn on each side for plates. Two flat pads carry his thighs, two
 * handles run back along the bench. Read off photographs and a size drawing; what isn't given there is ours (README). Our own plain shapes.
 */
import * as T from './vendor/three.js';
import { add, rad } from './maths.js';
import { bendsNew } from './who.js';
import { tube, rod, slab, moved, mesh, plate } from './shapes.js';

export const LEG_BENCH = { incline: 15, seat: -15 };
/** Side view, metres. pivot: the lever's axle; ext, curl, horn: how far each sits from it and at what angle the lever hangs at rest, degrees up from straight out; roller, horns: lengths from a size drawing. */
export const LEG = { pivot: [bendsNew() ? 1.165 : 1.08, 0.75], ext: { far: 0.34, at: -72 }, curl: { far: 0.355, at: 24 }, horn: { far: 0.48, at: -34 }, roller: { r: 0.07, long: 0.24, gap: 0.05 }, horns: { r: 0.025, long: 0.177 }, pad: { x: 1.0, top: bendsNew() ? 0.68 : 0.7, deep: 0.17, wide: 0.25 } };
/** How far a roller can be moved on its arm, from the pivot, so its height at rest stays in the maker's range: extension 0.318 to 0.445 m over the floor, curl 0.853 to 0.9. */
export const ROOM = { ext: [0.29, 0.42], curl: [0.3, 0.39] };
/** Where the three sit when the lever has swung up by so many degrees. */
export function legAt(swing = 0, { ext = LEG.ext.far, curl = LEG.curl.far } = {}) {
  const at = (far, a) => [LEG.pivot[0] + far * Math.cos(rad(a + swing)), LEG.pivot[1] + far * Math.sin(rad(a + swing))];
  return { pivot: LEG.pivot, ext: at(ext, LEG.ext.at), curl: at(curl, LEG.curl.at), horn: at(LEG.horn.far, LEG.horn.at) };
}
/** Iron plates with a 2 inch hole: pounds, radius, thickness (about; ours). */
export const IRON = [[45, 0.222, 0.036], [25, 0.14, 0.036], [10, 0.114, 0.026], [5, 0.1, 0.019], [2.5, 0.08, 0.015]];
/** The plates for one side, biggest first, for a weight a side: the most of each that fits in it. */
export function platesFor(side) { const out = []; let left = side; for (const p of IRON) while (left >= p[0] - 1e-9) { out.push(p); left -= p[0]; } return { on: out, left }; }

const both = (f) => [f(1), f(-1)].flat();
/** The attachment as a group with set({ swing, ext, curl, side }): swing degrees up, ext and curl where the rollers sit, side: pounds on each horn. */
export function makeLegPiece(paint) {
  const g = new T.Group(), lever = new T.Group(), rollers = { ext: new T.Group(), curl: new T.Group() }, iron = new T.Group(), { pivot: [px, py], pad, roller, horns } = LEG;
  const y0 = 0.02, post = 1.015, slope = rad(15), down = (x, y, l) => [x - Math.cos(slope) * l, y - Math.sin(slope) * l];
  // what stands still: base, post, the bar under the pads, the plates that hold the axle
  g.add(mesh([
    tube([0.87, y0, 0], [1.4, y0, 0], 0.2, 0.01), ...both((s) => tube([0.9, y0 + 0.024, s * 0.06], [1.36, y0 + 0.024, s * 0.06], 0.036, 0.036)), tube([post, y0, 0], [post, pad.top - 0.105, 0], 0.064, 0.064),
    tube([post + 0.02, pad.top - 0.088, -0.3], [post + 0.02, pad.top - 0.088, 0.3], 0.05, 0.034, [1, 0, 0]),
    ...both((s) => plate([[post - 0.035, pad.top - 0.2], [post + 0.035, pad.top - 0.2], [px + 0.045, py - 0.03], [px + 0.03, py + 0.04], [px - 0.03, py + 0.04], [post - 0.035, pad.top - 0.1]], 0.006, s * 0.036)),
    ...both((s) => plate([[1.12, y0 + 0.04], [1.3, y0 + 0.04], [1.26, y0 + 0.12], [1.13, y0 + 0.2], [1.09, y0 + 0.17]], 0.006, s * 0.05)),
    // the two that stay on the bench: a foot bracket behind its rear foot, and a tongue under the end of its back pad
    tube([0.8, 0.06, 0], [0.9, 0.06, 0], 0.09, 0.05), plate([[0.86, 0.575], [0.94, 0.6], [0.97, 0.66], [0.9, 0.64], [0.85, 0.62]], 0.05, 0),
  ], paint.steel));
  g.add(mesh([...both((s) => rod([1.385, 0.036, s * 0.1], [1.385, 0.036, s * 0.128], 0.036, 28)), ...both((s) => rod([0.88, 0.06, s * 0.05], [0.88, 0.06, s * 0.085], 0.016, 20))], paint.dark));
  g.add(mesh([rod([px, py, -0.05], [px, py, 0.05], 0.014), rod([post - 0.05, 0.36, 0], [post - 0.032, 0.36, 0], 0.012)], paint.bright));
  const cushion = both((s) => { const c = slab(pad.deep, pad.wide, 0.062, { soft: 0.022, r: 0.03 }); c.rotateZ(rad(6)); return moved(c, pad.x + 0.015, pad.top, s * (0.055 + pad.wide / 2)); }); g.add(mesh(cushion, paint.pad));
  for (const s of [1, -1]) { // the handles, back and down along the bench's slope
    const a = [pad.x + 0.01, pad.top - 0.09, s * 0.29], b = [pad.x - 0.06, pad.top - 0.105, s * 0.325], [ex, ey] = down(b[0], b[1], 0.03), [fx, fy] = down(b[0], b[1], 0.24);
    g.add(mesh([rod(a, b, 0.012), rod(b, [ex, ey, b[2]], 0.012)], paint.steel), mesh([rod([ex, ey, b[2]], [fx, fy, b[2]], 0.0165, 22)], paint.dark));
  }
  // the lever, drawn at rest about its axle
  const way = (far, a) => [far * Math.cos(rad(a)), far * Math.sin(rad(a)), 0], H = way(LEG.horn.far, LEG.horn.at), E = way(LEG.ext.far + 0.07, LEG.ext.at), C = way(LEG.curl.far + 0.055, LEG.curl.at), elbow = way(0.36, LEG.ext.at + 6);
  lever.add(mesh([rod([0, 0, -0.03], [0, 0, 0.03], 0.055, 36), tube([0, 0, 0], E, 0.04, 0.05), tube([0, 0, 0], C, 0.04, 0.05), tube(way(0.05, LEG.horn.at + 22), H, 0.036, 0.046), tube(elbow, add(H, way(0.12, 200)), 0.03, 0.04), tube(add(H, way(0.12, 200)), H, 0.03, 0.04)], paint.steel));
  lever.add(mesh(both((s) => [rod([H[0], H[1], s * 0.022], [H[0], H[1], s * 0.032], 0.036, 30), rod([H[0], H[1], s * 0.03], [H[0], H[1], s * (0.032 + horns.long)], horns.r, 30)]), paint.bright));
  for (const r of Object.values(rollers)) {
    r.add(mesh([rod([0, 0, -roller.gap / 2 - roller.long], [0, 0, roller.gap / 2 + roller.long], 0.014), tube([0, 0, -0.024], [0, 0, 0.024], 0.062, 0.062)], paint.steel));
    r.add(mesh(both((s) => { const z = s * (roller.gap / 2 + roller.long / 2), e = 0.012, p = [[0.0001, -roller.long / 2], [roller.r - e, -roller.long / 2], [roller.r - e * 0.3, -roller.long / 2 + e * 0.3], [roller.r, -roller.long / 2 + e], [roller.r, roller.long / 2 - e], [roller.r - e * 0.3, roller.long / 2 - e * 0.3], [roller.r - e, roller.long / 2], [0.0001, roller.long / 2]]; const c = new T.LatheGeometry(p.map(([x, y]) => new T.Vector2(x, y)), 44); c.rotateX(Math.PI / 2); return moved(c, 0, 0, z); }), paint.pad));
    r.add(mesh(both((s) => rod([0, 0, s * (roller.gap / 2 + roller.long)], [0, 0, s * (roller.gap / 2 + roller.long + 0.004)], 0.026, 28)), paint.dark)); lever.add(r);
  }
  iron.position.set(H[0], H[1], 0); lever.add(iron); lever.position.set(px, py, 0); g.add(lever);
  let had = null; const fit = (v, [a, b]) => Math.min(Math.max(v, a), b), now = { swing: 0, ext: LEG.ext.far, curl: LEG.curl.far, side: 0 };
  g.userData.set = (want = {}) => {
    for (const [k, v] of Object.entries(want)) if (v !== undefined) now[k] = v; lever.rotation.z = rad(now.swing); for (const k of ['ext', 'curl']) { const p = way(fit(now[k], ROOM[k]), LEG[k].at); rollers[k].position.set(...p); }
    if (now.side === had) return; had = now.side; iron.clear(); const { on } = platesFor(now.side); let z = 0.036;
    for (const [, r, w] of on) { iron.add(mesh(both((s) => disc(r, w).map((c) => moved(c, 0, 0, s * (z + w / 2)))), paint.plate ?? paint.steel)); z += w + 0.001; }
    if (on.length) iron.add(mesh(both((s) => rod([0, 0, s * z], [0, 0, s * (z + 0.014)], horns.r + 0.007, 24)), paint.bright)); // the spring clip
  };
  g.userData.set(); return g;
}
/** A plain iron plate: a rim, a thinner web, a hub. */
function disc(r, w) { const p = [[0.026, -w / 2], [0.045, -w / 2], [0.047, -w * 0.28], [r * 0.8, -w * 0.28], [r * 0.83, -w / 2], [r - 0.003, -w / 2], [r, -w / 2 + 0.003]], c = new T.LatheGeometry([...p, ...p.map(([x, y]) => [x, -y]).reverse()].map(([x, y]) => new T.Vector2(x, y)), 72); c.rotateX(Math.PI / 2); return [c]; }
