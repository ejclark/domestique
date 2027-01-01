/** Small solid shapes the gym is built from, joined into one mesh a material so a phone draws few pieces. Metres. */
import * as T from './vendor/three.js';
import { sub, unit, cross, fromAxes } from './maths.ts';

/** The matrix that lays a shape's own x along a -> b with its middle half way, `across` giving its z. */
export function along(a, b, across = [0, 0, 1]) {
  const x = unit(sub(b, a)), y = unit(cross(across, x)), z = cross(x, y);
  return new T.Matrix4().compose(new T.Vector3((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), new T.Quaternion(...fromAxes(x, y, z)), new T.Vector3(1, 1, 1));
}
/** The outline of a rectangle with round corners, w by h, r the corner. */
function rounded(w, h, r) {
  const [a, b] = [w / 2, h / 2], s = new T.Shape();
  s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.quadraticCurveTo(a, -b, a, -b + r); s.lineTo(a, b - r); s.quadraticCurveTo(a, b, a - r, b);
  s.lineTo(-a + r, b); s.quadraticCurveTo(-a, b, -a, b - r); s.lineTo(-a, -b + r); s.quadraticCurveTo(-a, -b, -a + r, -b); return s;
}
/** A box tube with softened corners from a to b: `wide` across, `deep` the other way. */
export function tube(a, b, wide, deep, across?) {
  const l = Math.hypot(...sub(b, a)), soft = Math.min(wide, deep) * 0.22, g = new T.ExtrudeGeometry(rounded(wide, deep, soft), { depth: l, bevelEnabled: false, curveSegments: 3 });
  g.translate(0, 0, -l / 2); g.rotateY(Math.PI / 2); // its length along x, its width along z
  return g.applyMatrix4(along(a, b, across));
}
/** A round bar from a to b. */
export function rod(a, b, r, sides = 16) {
  const g = new T.CylinderGeometry(r, r, Math.hypot(...sub(b, a)), sides); g.rotateZ(Math.PI / 2);
  const v = unit(sub(b, a)); return g.applyMatrix4(along(a, b, Math.abs(v[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1]));
}
/** Shades neighbouring faces as one round surface where they meet at less than `crease` degrees, so a soft edge has no facets. */
function smoothed(geometry, crease = 50) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry, p = g.attributes.position.array, faces = [], at = new Map(), n = new Float32Array(p.length), least = Math.cos((crease * Math.PI) / 180);
  for (let i = 0; i < p.length; i += 9) { const v = [0, 3, 6].map((k) => [p[i + k], p[i + k + 1], p[i + k + 2]]), big = cross(sub(v[1], v[0]), sub(v[2], v[0])); faces.push({ big, u: Math.hypot(...big) > 1e-12 ? unit(big) : [0, 0, 0] }); v.forEach((q) => { const key = q.map((x) => Math.round(x * 1e5)).join(); if (!at.has(key)) at.set(key, []); at.get(key).push(i / 9); }); }
  for (const [i, f] of faces.entries()) for (const k of [0, 3, 6]) { const o = i * 9 + k, sum = [0, 0, 0]; for (const j of at.get([p[o], p[o + 1], p[o + 2]].map((x) => Math.round(x * 1e5)).join())) { const h = faces[j]; if (h.u[0] * f.u[0] + h.u[1] * f.u[1] + h.u[2] * f.u[2] >= least) for (const a of [0, 1, 2]) sum[a] += h.big[a]; } const l = Math.hypot(...sum) || 1; n.set(sum.map((x) => x / l), o); }
  g.setAttribute('normal', new T.BufferAttribute(n, 3)); return g;
}
/** A slab with round corners and soft edges, its top middle at the origin. narrow: how wide its -x end is, when it tapers. */
export function slab(long, wide, thick, { r = 0.04, soft = 0.016, narrow = wide, steps = 5 }: { r?: number; soft?: number; narrow?: any; steps?: number } = {}) {
  const [a, b] = [long / 2 - soft, wide / 2 - soft], n = narrow / 2 - soft, s = new T.Shape(), q = Math.min(r, long / 3, n);
  s.moveTo(-a + q, -n); s.lineTo(a - q, -b); s.quadraticCurveTo(a, -b, a, -b + q); s.lineTo(a, b - q); s.quadraticCurveTo(a, b, a - q, b); s.lineTo(-a + q, n); s.quadraticCurveTo(-a, n, -a, n - q); s.lineTo(-a, -n + q); s.quadraticCurveTo(-a, -n, -a + q, -n);
  const g = new T.ExtrudeGeometry(s, { depth: thick - soft * 2, bevelEnabled: true, bevelSize: soft, bevelThickness: soft, bevelSegments: steps, curveSegments: 8 });
  g.rotateX(-Math.PI / 2); g.translate(0, -thick + soft, 0); return smoothed(g);
}
/** A flat plate seen from the side: its outline [[x, y], ..], how thick across z, where its middle is on z, and any holes. */
export function plate(edge, thick, z, holes = []) {
  const path = (c, pts) => { pts.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p))); c.closePath(); return c; }, s = path(new T.Shape(), edge); s.holes = holes.map((h) => path(new T.Path(), h));
  const g = new T.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false, curveSegments: 1 }); g.translate(0, 0, z - thick / 2); return g;
}
/** A turned shape about the z axis from [radius, z] points. */
export function turned(points, sides = 48) { const g = new T.LatheGeometry(points.map((p) => new T.Vector2(...p)), sides); g.rotateX(Math.PI / 2); return g; }
export const moved = (g, x, y, z) => { g.translate(x, y, z); return g; };

/** Several shapes as one. Each may be indexed or not; only places and facings are kept. */
export function joined(list) {
  const flat = list.map((g) => (g.index ? g.toNonIndexed() : g)), n = flat.reduce((a, g) => a + g.attributes.position.count, 0), p = new Float32Array(n * 3), q = new Float32Array(n * 3); let at = 0;
  for (const g of flat) { p.set(g.attributes.position.array, at); q.set(g.attributes.normal.array, at); at += g.attributes.position.count * 3; }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('normal', new T.BufferAttribute(q, 3)); for (const x of list) x.dispose(); return g;
}
/** Those shapes as one mesh that throws and takes shadows. */
export function mesh(list, material) { const m = new T.Mesh(joined([list].flat()), material); m.castShadow = m.receiveShadow = true; return m; }
