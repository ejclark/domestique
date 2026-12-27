/**
 * Chalk in the room beside him: a line with a place of its own, so it stays there as the camera goes round, and he, his arm and the weight stand in front of it. Rough and
 * pale, as on a dark wall. It is never paint on skin: what is drawn (drawn.js) keeps it behind him, or over the whole picture as on a screen's glass (over); otherwise a body in front of it hides it.
 *
 *   const chalk = makeChalk(scene); chalk.draw([{ pts, wide, ink, tone, over }], from)
 *     pts: points in the room, metres; wide(u), ink(u): how broad, metres, and how strong, 0..1, at u of the way along; tone: 0xrrggbb; over: nothing hides it; from: where the camera stands
 */
import * as T from './vendor/three.js';
import { add, sub, mul, cross, unit, len } from './maths.js';
import { dust, ROUGH } from '../hand.js';

export { dust, ROUGH };

/** How long the picture of a stroke is before it comes again, metres. */
const LONG = 0.62, MOST = 160;
function picture(w = 512, h = 64) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), d = x.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) { const o = (y * w + i) * 4; d.data[o] = d.data[o + 1] = d.data[o + 2] = 255; d.data[o + 3] = 255 * dust(i, y, w, h); }
  x.putImageData(d, 0, 0); const t = new T.CanvasTexture(c); t.wrapS = 1000; t.anisotropy = 4; return t; // 1000: three.js RepeatWrapping
}

export function makeChalk(scene) {
  let map = null; const pool = [];
  const stroke = () => {
    map ??= picture(); const g = new T.BufferGeometry(), n = MOST * 2, index = []; for (let i = 0; i < MOST - 1; i++) { const a = i * 2; index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    for (const [name, size] of [['position', 3], ['uv', 2], ['color', 4]]) g.setAttribute(name, new T.BufferAttribute(new Float32Array(n * size), size)); g.setIndex(index);
    const m = new T.Mesh(g, new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, side: T.DoubleSide, vertexColors: true, toneMapped: false })); m.frustumCulled = false; m.renderOrder = 4; m.castShadow = m.receiveShadow = false; scene.add(m); pool.push(m); return m;
  };
  /** One stroke's band, turned to the camera point by point. */
  const lay = (m, { pts, wide, ink }, from) => {
    const n = Math.min(pts.length, MOST), { position: p, uv, color } = m.geometry.attributes, steps = pts.map((q, i) => (i ? len(sub(q, pts[i - 1])) : 0)), whole = steps.reduce((a, b) => a + b, 0) || 1; let gone = 0, side = [0, 1, 0];
    for (let i = 0; i < n; i++) {
      gone += steps[i]; const u = gone / whole, along = sub(pts[Math.min(i + 1, n - 1)], pts[Math.max(i - 1, 0)]), s = cross(along, sub(from, pts[i])); if (len(s) > 1e-6) side = unit(s);
      [1, -1].forEach((e, k) => { const o = i * 2 + k, q = add(pts[i], mul(side, (e * wide(u)) / 2)); p.setXYZ(o, ...q); uv.setXY(o, gone / LONG, k); color.setXYZW(o, 1, 1, 1, ink(u)); });
    }
    m.geometry.setDrawRange(0, Math.max(0, n - 1) * 6); p.needsUpdate = uv.needsUpdate = color.needsUpdate = true;
  };
  return {
    draw(list, from) {
      list.forEach((s, i) => { const m = pool[i] ?? stroke(); m.visible = s.pts.length > 1; if (!m.visible) return; m.material.color.set(s.tone); m.material.depthTest = !s.over; lay(m, s, from); });
      for (let i = list.length; i < pool.length; i++) pool[i].visible = false;
    },
  };
}
