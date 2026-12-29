/**
 * Light in the room beside him: the other way to draw what drawn.js tells (MARKS), in place of chalk. The same marks at the same places; a lift gets nothing extra written for it.
 * It says two things, and the shape says which, never a color:
 *   it moves          go this way, at this pace: a bright head with a tail behind it, a moment ahead of the weight, on a thin line that is bright to the end he goes to and gone where he came from
 *   it holds still    be here: a level or a plumb line, there only while he should be at it
 * So there is no arrow, no second line for the way back and no stroke for where it stops. What moves is never on him: it lies behind him, hidden by his arm and the weight, and where
 * a trail lies in the middle of him it runs the way of the joint the words are about (drawn.js trail `lights`), never beside him in empty space: there it was taken for a gauge. A still line that has to lie over him has a dark edge and no glow (bare), so no light ever falls on his skin. Calm: at each end of the rep the head goes out, and nothing blinks.
 *
 *   makeLive(canvas, ids, { hand: LIGHT_HAND })     (live.js) draws in light; left out, in chalk
 */
import * as T from './vendor/three.js';
import { sub, add, mul, cross, unit, len, clamp, mix, smooth } from './maths.js';
import { KINDS } from './drawn.js';

/** Metres: how thick the line, a still line and the head are. glow: how far the light reaches round them, times that. lead: seconds it goes before the weight, in a quick move and in a slow one. */
export const LIGHT = { line: 0.007, still: 0.011, head: 0.03, glow: 5, tail: 0.44, lead: [0.3, 0.5], slow: 1.2, near: '#fffaf0', far: '#ffe2bc' };

/** How long before the weight the light is: longer in a slow move, or it would sit behind the weight all the way; it grows as he goes, so it never jumps where he turns round. p: how far this move is, 0..1 */
export const leadAt = (p, takes) => mix(LIGHT.lead[0], takes > LIGHT.slow ? LIGHT.lead[1] : LIGHT.lead[0], smooth(0, 0.25, p) * (1 - smooth(0.97, 1, p)));

/** Behind him its ends go soft, or the glow would stop as if cut with a knife. */
const still = (s) => (s.over ? { ...s, look: 'bare', wide: () => LIGHT.still } : { ...s, look: 'line', wide: () => LIGHT.still, ink: (u) => s.ink(u) * smooth(0, 0.1, u) * smooth(0, 0.1, 1 - u) });
const lit = (kind) => (m, o) => { const mark = KINDS[kind](m, o); return { ...mark, draw(now, ink) { const d = mark.draw(now, ink); return { ...d, strokes: d.strokes.map(still) }; } }; };

/** The way something goes, and the light that runs along it. Where he should stop comes from the chalk's own trail: its first stroke, the way itself, is the only one that is drawn anew. */
function trail(m, o) {
  const { of, off } = m.lights ?? m, stops = KINDS.trail({ ...m, head: false, back: false, pace: false, ticks: null }, o), pts = Array.from({ length: 61 }, (_, i) => add(o.at(of, i / 60), off)); let ahead = 1;
  const at = (k) => { const n = clamp(k) * 60, i = Math.min(59, Math.floor(n)); return pts[i].map((v, a) => mix(v, pts[i + 1][a], n - i)); };
  return {
    ...stops,
    clear() { stops.clear(); ahead = 1; },
    draw(now, ink) {
      const { k, back, by, soon, takes = 1 } = now, { strokes: [, ...rest], say } = stops.draw(now, ink); ahead = clamp(ahead + (back ? -by : by) / 400);
      const to = ahead, go = soon ? clamp(soon(leadAt(back ? 1 - k : k, takes))) : k, way = Math.sign(go - k) || 1, run = smooth(0.02, 0.1, Math.abs(go - k)), list = [{ pts, wide: () => LIGHT.line, ink: (u) => ink * 0.85 * smooth(0, 0.7, mix(1 - u, u, to)), look: 'line' }];
      if (run > 0.02) {
        const from = clamp(go - way * LIGHT.tail * run);
        list.push({ pts: Array.from({ length: 31 }, (_, i) => at(mix(from, go, i / 30))), wide: (u) => LIGHT.head * mix(0.15, 0.8, u), ink: (u) => ink * run * u ** 1.3, look: 'line' }, { pts: [at(go)], wide: () => LIGHT.head, ink: () => ink * run, look: 'dot' });
      }
      return { strokes: [...list, ...rest.map(still)], say };
    },
  };
}
export const LIT = { trail, gap: lit('gap'), drops: lit('drops'), fence: lit('fence') };

/** How much of a light is at d from its middle, 0..1: [how much, how near its middle]. reach: how far it goes, times half its own thickness; bare: a dark edge in place of the glow */
export function shine(d, reach, bare = false) {
  const core = 1 - smooth(0.75, 1.15, d * reach); return bare ? [Math.max(core, 0.75 * (1 - smooth(0.8, 1, d))), core] : [Math.max(core, 0.7 * (1 - d) ** 2.4), core];
}
const REACH = { line: LIGHT.glow, dot: LIGHT.glow * 0.62, bare: 2 };
const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)), NEAR = hex(LIGHT.near), FAR = hex(LIGHT.far), EDGE = [4, 7, 14];
/** One look as a picture: a line's is the same all along it, a dot's goes round. */
function picture(look) {
  const dot = look === 'dot', bare = look === 'bare', h = 96, w = dot ? h : 2, c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), d = x.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) { const v = ((y + 0.5) / h) * 2 - 1, u = dot ? ((i + 0.5) / w) * 2 - 1 : 0, [much, core] = shine(Math.min(1, Math.hypot(u, v)), REACH[look], bare), n = (y * w + i) * 4; for (let a = 0; a < 3; a++) d.data[n + a] = mix((bare ? EDGE : FAR)[a], NEAR[a], core); d.data[n + 3] = 255 * much; }
  x.putImageData(d, 0, 0); const t = new T.CanvasTexture(c); t.colorSpace = 'srgb'; return t;
}

const MOST = 80;
/** As makeChalk (chalk.js): bands and dots turned to the camera, out of a pool. draw([{ pts, wide, ink, look, over }], from) */
export function makeLight(scene) {
  const maps = {}, pool = {};
  const one = (look) => {
    const g = new T.BufferGeometry(), index = []; for (let i = 0; i < MOST - 1; i++) { const a = i * 2; index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    for (const [name, size] of [['position', 3], ['uv', 2], ['color', 4]]) g.setAttribute(name, new T.BufferAttribute(new Float32Array(MOST * 2 * size), size)); g.setIndex(index);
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
    const used = {}; strokes.forEach((s, i) => { const list = (pool[s.look] ??= []), n = (used[s.look] = (used[s.look] ?? 0) + 1), m = (list[n - 1] ??= one(s.look)); m.visible = true; m.material.depthTest = !s.over; m.renderOrder = (s.over ? 40 : 4) + i / 100; lay(m, s, from); });
    for (const [look, list] of Object.entries(pool)) list.forEach((m, i) => { if (i >= (used[look] ?? 0)) m.visible = false; });
  } };
}
/** What makeLive is given to draw in light. */
export const LIGHT_HAND = { kinds: LIT, pen: makeLight };
