/**
 * Light in the room beside him: every mark there is (drawn.ts says when). It says two things, and the shape says which, never a color:
 *   go      it moves: go this way, at this pace. A bright head with a tail, a moment ahead of the weight or the joint, on a thin line that is there on the way out and gone on the way home
 *   lands   it holds still, on the floor: be here. Where a knee comes down, how wide the feet stand
 * So there is no arrow, no second line for the way back, no stroke for where it stops, no frame round him; and while he holds, no light runs. It lies behind him or beside him, hidden by his body and
 * the weight, never over him: no light falls on his skin. A mark that says no more than its words is left out.
 *
 *   LIGHTS[id] = { side: [mark], front: [mark] }: one mark a rep, round and round; front only when he is seen from the front, else side
 *     { light: { of, off, home, lands: [[from, to], ..], say: { text, at, from } } }
 *       of, off   what it runs ahead of ('weight' or a joint) and metres from there to where it lies: farther from the camera than what it goes with, or beside it
 *       home      false: no light on the way home, where it would come out from behind him
 *       lands     lines on the floor, metres in the room; say: the words, under a place, while the rep is past `from`
 *   still(pts, ink, wide)     a light that holds still, for whoever draws one of his own (way-in/scene.ts)
 *   makeLight(scene).draw(strokes, from)     puts them in the room
 */
import * as T from './vendor/three.js';
import { sub, add, mul, cross, unit, len, clamp, mix, smooth } from './maths.ts';

/** Metres: how thick the line, a still line and the head are. glow: how far the light reaches round them, times that. lead: seconds it goes before the weight, in a quick move and in a slow one. */
export const LIGHT = { line: 0.007, still: 0.011, head: 0.03, glow: 5, tail: 0.44, lead: [0.3, 0.5], slow: 1.2, near: '#fffaf0', far: '#ffe2bc' };

/** How long before the weight the light is: longer in a slow move, or it would sit behind the weight all the way; it grows as he goes, so it never jumps where he turns round. p: how far this move is, 0..1 */
export const leadAt = (p, takes) => mix(LIGHT.lead[0], takes > LIGHT.slow ? LIGHT.lead[1] : LIGHT.lead[0], smooth(0, 0.25, p) * (1 - smooth(0.97, 1, p)));

const some = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n)), fade = (x, on, by) => clamp(x + (on ? by : -by) / 220);
/** soft: its ends fade, or the glow would stop as if cut with a knife. */
/** A band of light: where it goes, and how wide and how bright it is along the way. */
type Line = {pts: number[][], wide: (u: number) => number, ink: (u: number) => number, look: string};
export const still = (pts, ink = 1, wide = LIGHT.still, soft = true): Line => ({ pts, wide: () => wide, ink: (u) => ink * (soft ? smooth(0, 0.15, u) * smooth(0, 0.15, 1 - u) : 1), look: 'line' });
export function light({ of, off, home = true, lands = [], say }, { at: place }) {
  const pts = some(60, (k) => add(place(of, k), off)); let line = 1, said = 0;
  const at = (k) => { const n = clamp(k) * 60, i = Math.min(59, Math.floor(n)); return pts[i].map((v, a) => mix(v, pts[i + 1][a], n - i)); };
  const floor = lands.map(([a, b]) => some(10, (u) => a.map((v, i) => mix(v, b[i], u))));
  return {
    keep: () => [...lands.flat(), ...(say ? [[say.at[0], say.at[1] - 0.1, say.at[2]]] : [])],
    clear() { line = 1; said = 0; },
    draw({ k, back, by, soon, takes = 1 }, ink) {
      const gone = back ? 1 - k : k, go = clamp(soon ? soon(leadAt(gone, takes)) : k + (back ? -0.25 : 0.25) * smooth(0, 0.15, gone)), way = Math.sign(go - k) || 1, run = back && !home ? 0 : smooth(0.02, 0.1, Math.abs(go - k));
      line = clamp(line + (back ? -by : by) / 400); const much = 0.85 * line * ink, list: Line[] = floor.map((p) => still(p, ink));
      if (much > 0.02) list.push({ pts, wide: () => LIGHT.line, ink: (u) => much * smooth(0.15, 0.75, u), look: 'line' });
      if (run > 0.02) {
        const from = clamp(go - way * LIGHT.tail * run);
        list.push({ pts: some(30, (u) => at(mix(from, go, u))), wide: (u) => LIGHT.head * mix(0.15, 0.8, u), ink: (u) => ink * run * u ** 1.3, look: 'line' }, { pts: [at(go)], wide: () => LIGHT.head, ink: () => ink * run, look: 'dot' });
      }
      if (say) said = fade(said, k > say.from, by);
      return { strokes: list, say: said > 0.02 ? { at: say.at, text: say.text, show: ink * said, under: true } : null };
    },
  };
}
const FLOOR = 0.012, lane = (z) => [[-1.05, FLOOR, z], [-0.4, FLOOR, z]]; // on the floor in front of his toes and clear of them: up against his soles they looked like spikes
export const LIGHTS = {
  row: {
    side: [{ light: { of: 'weight', off: [0, 0, -0.14], say: { text: 'elbow level with your back', at: [0.15, -0.03, 0.3], from: 0.9 } } }],
    front: [{ light: { of: 'R.elbow', off: [-0.06, 0, 0.065], say: { text: 'elbow close to your ribs', at: [0.85, -0.03, 0.17], from: 0.55 } } }], // along the outside of his arm: out wide the work leaves the side of the back
  },
  'split-squat': {
    side: [{ light: { of: 'R.knee', off: [0, 0, -0.12], home: false, lands: [[[0.19, FLOOR, -0.11], [0.47, FLOOR, -0.11]]], say: { text: 'knee under hip', at: [0.33, -0.05, 0.12], from: 0.85 } } }],
    front: [{ light: { of: 'R.knee', off: [0.1, 0, -0.12], lands: [lane(-0.09), lane(0.09)], say: { text: 'feet under hips', at: [-1, -0.05, 0], from: 0.12 } } }],
  },
};

/** How much of a light is at d from its middle, 0..1: [how much, how near its middle]. reach: how far it goes, times half its own thickness */
export function shine(d, reach) {
  const core = 1 - smooth(0.75, 1.15, d * reach); return [Math.max(core, 0.7 * (1 - d) ** 2.4), core];
}
const REACH = { line: LIGHT.glow, dot: LIGHT.glow * 0.62 };
const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)), NEAR = hex(LIGHT.near), FAR = hex(LIGHT.far);
/** One look as a picture: a line's is the same all along it, a dot's goes round. */
function picture(look) {
  const dot = look === 'dot', h = 96, w = dot ? h : 2, c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), d = x.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) { const v = ((y + 0.5) / h) * 2 - 1, u = dot ? ((i + 0.5) / w) * 2 - 1 : 0, [much, core] = shine(Math.min(1, Math.hypot(u, v)), REACH[look]), n = (y * w + i) * 4; for (let a = 0; a < 3; a++) d.data[n + a] = mix(FAR[a], NEAR[a], core); d.data[n + 3] = 255 * much; }
  x.putImageData(d, 0, 0); const t = new T.CanvasTexture(c); t.colorSpace = 'srgb'; return t;
}

const MOST = 80;
/** Bands and dots turned to the camera, out of a pool. draw([{ pts, wide, ink, look }], from) */
export function makeLight(scene) {
  const maps: Loose = {}, pool: Loose = {};
  const one = (look) => {
    const g = new T.BufferGeometry(), index = []; for (let i = 0; i < MOST - 1; i++) { const a = i * 2; index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    for (const [name, size] of [['position', 3], ['uv', 2], ['color', 4]] as [string, number][]) g.setAttribute(name, new T.BufferAttribute(new Float32Array(MOST * 2 * size), size)); g.setIndex(index);
    const m = new T.Mesh(g, new T.MeshBasicMaterial({ map: (maps[look] ??= picture(look)), transparent: true, depthWrite: false, side: T.DoubleSide, vertexColors: true, toneMapped: false })); m.frustumCulled = false; m.castShadow = m.receiveShadow = false; scene.add(m); return m;
  };
  const lay = (m, { pts, wide, ink, look }, from) => {
    const { position: p, uv, color } = m.geometry.attributes, reach = REACH[look]; let list = pts.slice(0, MOST), side = [0, 1, 0];
    if (look === 'dot') { const out = unit(sub(from, pts[0])), right = unit(cross([0, 1, 0], out)), r = (wide(1) / 2) * reach; side = cross(out, right); list = [-r, r].map((x) => add(pts[0], mul(right, x))); }
    const n = list.length;
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1); if (look !== 'dot') { const s = cross(sub(list[Math.min(i + 1, n - 1)], list[Math.max(i - 1, 0)]), sub(from, list[i])); if (len(s) > 1e-6) side = unit(s); }
      [1, -1].forEach((e, k) => { const o = i * 2 + k; p.setXYZ(o, ...add(list[i], mul(side, (e * wide(u) * reach) / 2))); uv.setXY(o, u, k); color.setXYZW(o, 1, 1, 1, ink(u)); });
    }
    m.geometry.setDrawRange(0, (n - 1) * 6); p.needsUpdate = uv.needsUpdate = color.needsUpdate = true;
  };
  return { draw(strokes, from) {
    const used: Loose = {}; strokes.forEach((s, i) => { const list = (pool[s.look] ??= []), n = (used[s.look] = (used[s.look] ?? 0) + 1), m = (list[n - 1] ??= one(s.look)); m.visible = true; m.renderOrder = 4 + i / 100; lay(m, s, from); });
    for (const [look, list] of Object.entries(pool)) list.forEach((m, i) => { if (i >= (used[look] ?? 0)) m.visible = false; });
  } };
}
