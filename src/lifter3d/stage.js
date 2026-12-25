/** The room: the body, the bench, the dumbbells and the light, drawn with three.js (vendor/three.js, loaded only when a lift is shown in 3D). */
import * as T from './vendor/three.js';
import { SIDES, sign } from './rig.js';
import { turn, add, sub, mul, unit, cross, fromAxes, rad } from './maths.js';
import { BENCH } from './bench.js';
import { slab } from './shapes.js';
import { makeBench, makeBell, makeMat, makeStep, bellSize } from './gear.js';
import { backdrop, makeFloor, makeLights } from './light.js';
import { LOOKS, LOOK } from './looks.js';
import { MUSCLES, SHEET, paintMuscles } from './muscles.js';

export { fit } from './views.js';
export { MUSCLES };

const BASE = { night: 0x02050b, skin: 0xad988c, cloth: 0x2f4371, band: 0x7189b8, hair: 0x141b2e, shoe: 0xe9eef7, pad: 0x1d2740, steel: 0x7f8dab, plate: 0x8894ad, grip: 0xdfe6f2, work: 0x1fd655, red: 0xff2a2a };

export const COLOR = { ...BASE };

const paint = (color, rough, metal = 0, more = {}) => new T.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...more });
/** The same body as a flat blue shadow of where he was. Its nearest skin only, so it never shows its own insides. */
function makeGhost(body) {
  const g = makeBody(body), flat = new T.MeshBasicMaterial({ color: 0x4f74c4, transparent: true, opacity: 0, depthWrite: false }), first = new T.MeshBasicMaterial({ colorWrite: false });
  for (const m of [flat, first]) Object.assign(m, { polygonOffset: true, polygonOffsetFactor: 6, polygonOffsetUnits: 600 }); // where the two bodies share a place, the real one is in front
  const twins = [];
  g.group.traverse((m) => { if (!m.isMesh) return; m.castShadow = m.receiveShadow = false; m.material = flat; m.renderOrder = 6; twins.push(m); });
  for (const m of twins) { const t = m.clone(); t.material = first; t.renderOrder = 5; if (m.isSkinnedMesh) { t.bind(m.skeleton, m.bindMatrix); t.frustumCulled = false; } m.parent.add(t); }
  flat.depthFunc = T.LessEqualDepth; g.flat = flat; g.group.visible = false; return g;
}
/** Marks for a lesson: an arrow under the bench where he sat, and strips that light where the body should be held up. */
function makeMarks() {
  const g = new T.Group(), glow = (c) => new T.MeshBasicMaterial({ color: c, transparent: true, opacity: 0, depthWrite: false });
  const tri = new T.Shape(); tri.moveTo(0, 0); tri.lineTo(-0.055, -0.1); tri.lineTo(0.055, -0.1); tri.closePath();
  const seat = new T.Mesh(new T.ExtrudeGeometry(tri, { depth: 0.02, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 2 }), glow(COLOR.work)); g.add(seat);
  const strip = (long) => { const m = new T.Mesh(slab(long, BENCH.wide + 0.02, 0.012, { r: 0.03, soft: 0.005 }), glow(COLOR.work)); g.add(m); return m; };
  const under = { head: strip(0.2), hips: strip(0.24) }, soles = SIDES.map(() => { const m = new T.Mesh(slab(0.32, 0.14, 0.012, { r: 0.05, soft: 0.005 }), glow(COLOR.work)); g.add(m); return m; });
  // the angle between the ribs and the upper arm, as a slice of light on each side
  const fans = SIDES.map(() => { const m = new T.Mesh(new T.BufferGeometry(), new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, side: T.DoubleSide })); m.frustumCulled = false; g.add(m); return m; });
  const fan = (i, S, along, arm, r) => { const v = [...S], t = [], n = 24, a = unit(along), b = unit(arm), w = Math.acos(Math.min(Math.max(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], -1), 1)); for (let k = 0; k <= n; k++) { const u = k / n, d = add(mul(a, Math.sin((1 - u) * w) / Math.sin(w)), mul(b, Math.sin(u * w) / Math.sin(w))); v.push(...add(S, mul(d, r)), ...add(S, mul(d, r + 0.022))); if (k) { const p = 1 + (k - 1) * 2; t.push(0, p, p + 2); } } const rim = []; for (let k = 0; k < n; k++) { const p = 1 + k * 2; rim.push(p, p + 1, p + 2, p + 1, p + 3, p + 2); } const q = fans[i].geometry; q.setAttribute('position', new T.BufferAttribute(new Float32Array(v), 3)); q.setIndex([...t, ...rim]); };
  return { group: g, seat, under, soles, fans, fan };
}

const WEAR = { skin: () => paint(COLOR.skin, 0.64), hair: () => paint(COLOR.hair, 0.8, 0, { side: T.DoubleSide }), band: () => paint(COLOR.band, 0.8, 0, { side: T.DoubleSide }) };
/**
 * Bends the skin here instead of on the graphics card: with no card a point is worked out once, not once a triangle and
 * again for the shadow, which is about a third off a frame. The same sums, so the same picture.
 */
function bender({ info, pos, who, how }) {
  const n = info.points, heads = info.bones.map((b) => b.head), at = new T.BufferAttribute(new Float32Array(n * 3), 3), rest = new T.BufferAttribute(pos, 3), parts = [], M = new Float32Array(heads.length * 12);
  const mesh = (g, material) => { const normal = g.attributes.normal, used = new Uint8Array(n); for (const i of g.index.array) used[i] = 1; g.setAttribute('rest', rest); g.setAttribute('restN', normal); g.setAttribute('position', at); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(n * 3), 3)); parts.push({ from: normal.array, to: g.attributes.normal, used }); return new T.Mesh(g, material); };
  const pose = (solved) => {
    solved.bones.forEach(({ p, q: [x, y, z, w] }, i) => { const h = heads[i], r = [1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y), 2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x), 2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)]; for (let k = 0; k < 3; k++) { const a = r[k * 3], b = r[k * 3 + 1], c = r[k * 3 + 2]; M[i * 12 + k * 4] = a; M[i * 12 + k * 4 + 1] = b; M[i * 12 + k * 4 + 2] = c; M[i * 12 + k * 4 + 3] = p[k] - a * h[0] - b * h[1] - c * h[2]; } });
    const out = at.array, m = new Float32Array(12);
    for (let i = 0; i < n; i++) {
      m.fill(0); for (let k = 0; k < 4; k++) { const w = how[i * 4 + k] / 255; if (w) { const o = who[i * 4 + k] * 12; for (let j = 0; j < 12; j++) m[j] += M[o + j] * w; } }
      const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2]; for (let k = 0; k < 3; k++) out[i * 3 + k] = m[k * 4] * x + m[k * 4 + 1] * y + m[k * 4 + 2] * z + m[k * 4 + 3];
      for (const { from, to, used } of parts) if (used[i]) { const a = from[i * 3], b = from[i * 3 + 1], c = from[i * 3 + 2]; for (let k = 0; k < 3; k++) to.array[i * 3 + k] = m[k * 4] * a + m[k * 4 + 1] * b + m[k * 4 + 2] * c; }
    }
    at.needsUpdate = true; for (const p of parts) p.to.needsUpdate = true;
  };
  return { mesh, pose };
}
/** The body as one skinned mesh a part, posed by solve()'s answer. */
export function makeBody(body, { bend = 'card' } = {}) {
  const { info, pos, index, who, how } = body, n = info.points, group = new T.Group();
  const bones = info.bones.map(() => { const b = new T.Bone(); b.matrixAutoUpdate = b.matrixWorldAutoUpdate = false; return b; });
  const skeleton = new T.Skeleton(bones, info.bones.map((b) => new T.Matrix4().makeTranslation(-b.head[0], -b.head[1], -b.head[2])));
  const geo = (from, count) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('skinIndex', new T.BufferAttribute(who, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(how, 4, true)); g.setIndex(new T.BufferAttribute(index.slice(from, from + count), 1)); g.computeVertexNormals(); return g; };
  const own = bend === 'own' ? bender(body) : null, REST = own ? 'rest' : 'position';
  const tone = new T.BufferAttribute(new Uint8Array(who.buffer, who.byteOffset + n * 8, n), 1, true); // how hollow each point is: last in body.bin
  const meshes = {}; let from = 0;
  for (const [name, count] of Object.entries(info.parts)) {
    const m = own ? own.mesh(geo(from, count), WEAR[name]()) : new T.SkinnedMesh(geo(from, count), WEAR[name]());
    from += count; if (!own) m.bind(skeleton, new T.Matrix4()); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; meshes[name] = m; group.add(m);
  }
  // the working muscle: light inside the muscle's own edges, on the skin and through the cloth over it, dim at rest to
  // bright at the hardest part. It is a picture (muscles.js) laid on the body as it stands at rest, so it moves with the skin.
  const load = { value: 0 }, green = { value: new T.Color(COLOR.work) }, sheet = { value: null }, half = { value: new T.Vector2(1, 1) }; // half: his left and right, 0 or 1
  // the joint at risk (lesson only): a small red ball of light, side -1 or 1 or 0 for both
  const sore = { value: new T.Vector3(0, -9, 0) }, hurt = { value: 0 }, red = { value: new T.Color(COLOR.red) };
  const { wear } = info, f3 = (v) => `vec3(${v.map((x) => x.toFixed(4)).join(', ')})`, cloth = { value: new T.Color(COLOR.cloth) }, trim = { value: new T.Color(COLOR.band) };
  { const m = meshes.skin; m.geometry.setAttribute('tone', tone); m.material.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { load, green, sheet, half2: half, cloth, trim, sore, hurt, red });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nattribute float tone; varying vec3 vRest; varying vec3 vRestN; varying float vTone;${own ? ' attribute vec3 rest; attribute vec3 restN;' : ''}`).replace('#include <begin_vertex>', `#include <begin_vertex>\nvRest = ${REST}; vRestN = ${own ? 'restN' : 'normal'}; vTone = tone * 2.0 - 1.0;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vRest; varying vec3 vRestN; varying float vTone; float worn = 0.0; uniform float load; uniform vec3 green; uniform sampler2D sheet; uniform vec2 half2; uniform vec3 cloth; uniform vec3 trim; uniform vec3 sore; uniform float hurt; uniform vec3 red;
float muscle() { vec2 at = vec2(abs(vRest.x) / ${SHEET.wide.toFixed(3)}, vRest.y / ${SHEET.high.toFixed(3)}); vec4 m = texture2D(sheet, at); float n = normalize(vRestN).z; return max(m.r * smoothstep(-0.45, -0.15, n), m.g * smoothstep(-0.45, -0.15, -n)) * (vRest.x > 0.0 ? half2.x : half2.y); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
// what he wears is a color on his skin: how far inside the shorts' waist and leg edges, and the socks', in metres
vec3 at = vec3(abs(vRest.x), vRest.yz); float low = ${wear.waist.toFixed(4)} - ${wear.slope.toFixed(3)} * (at.z - 0.02) - at.y, over = dot(at - ${f3(wear.hem.at)}, ${f3(wear.hem.up)}), near = at.x < 0.26 ? 1.0 : 0.0;
float shorts = smoothstep(-0.0012, 0.0012, low) * smoothstep(-0.0012, 0.0012, over) * near, edge = (1.0 - smoothstep(0.0, 0.0045, min(abs(over), abs(low)))) * near, belt = shorts * (1.0 - smoothstep(0.029, 0.031, low)), sock = 1.0 - smoothstep(${(wear.sock - 0.001).toFixed(4)}, ${(wear.sock + 0.001).toFixed(4)}, at.y); worn = max(shorts, sock);
vec3 cave = vTone < 0.0 ? mix(vec3(1.0), mix(vec3(0.40, 0.27, 0.25), vec3(0.42, 0.45, 0.55), worn), -vTone) : vec3(1.0 + 0.22 * vTone); cave = mix(cave, vec3(1.0), belt); float w = muscle() * (1.0 - belt);
diffuseColor.rgb = mix(mix(diffuseColor.rgb, cloth, shorts), trim, max(belt, sock));
diffuseColor.rgb = mix(diffuseColor.rgb * cave, green * mix(0.26, 1.0, load) * mix(vec3(1.0), cave, 0.6), smoothstep(0.0, 0.55, w) * mix(0.86, 0.95, load) * mix(1.0, 0.9, shorts)) * (1.0 - 0.45 * edge * step(0.0, max(shorts, 0.5 * edge)));
float s = hurt * (1.0 - smoothstep(0.028, 0.06, distance(vec3(abs(vRest.x), vRest.yz), sore))); diffuseColor.rgb = mix(diffuseColor.rgb, red, s);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.88, worn);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += green * w * w * pow(load, 1.7) * 0.42 + red * s * 0.9;');
  }; }
  /** Which muscles light up: 'quads', ['quads', 'glutes'] or { quads: 1, glutes: 0.6 }. side: 'L' or 'R' when only that side works. */
  const work = (want = [], side = null) => { const named = typeof want === 'string' ? { [want]: 1 } : Array.isArray(want) ? Object.fromEntries(want.map((n) => [n, 1])) : want ?? {}; sheet.value?.dispose(); sheet.value = new T.CanvasTexture(paintMuscles(named)); sheet.value.anisotropy = 4; half.value.set(side === 'R' ? 0 : 1, side === 'L' ? 0 : 1); };

  // shoes: a flat trainer, built in metres round the foot's own bone: a sole of one height all round, an upper lofted heel to toe, a padded collar, a tongue and laces
  const { foot } = info, ankle = info.bones.find((b) => b.name === 'foot.L').head, mid = (foot.x[0] + foot.x[1]) / 2, heel = foot.z[0] - 0.009, long = foot.z[1] + 0.012 - heel;
  const shoe = (o) => {
    const g = new T.Group(), SOLE = 0.024, line = (list) => (u) => { const n = Math.max(list.findIndex(([x]) => x >= u), 1), [p, q] = [list[n - 1], list[n]], k = Math.min(Math.max((u - p[0]) / (q[0] - p[0]), 0), 1); return p[1] + (q[1] - p[1]) * k * k * (3 - 2 * k); };
    // half-widths to the big-toe side and the little-toe side, and the height of the ridge, from heel (0) to toe (1)
    const inner = line([[0, 0.036], [0.18, 0.041], [0.42, 0.042], [0.68, 0.05], [1, 0.049]]), outer = line([[0, 0.034], [0.18, 0.037], [0.45, 0.044], [0.68, 0.05], [1, 0.04]]), high = line([[0, 0.086], [0.1, 0.089], [0.3, 0.09], [0.42, 0.087], [0.62, 0.062], [0.78, 0.053], [0.92, 0.048], [1, 0.038]]);
    const round = (u) => (u < 0.16 ? Math.sqrt(Math.max(1 - (1 - u / 0.16) ** 2, 0)) : u > 0.7 ? Math.max(1 - ((u - 0.7) / 0.3) ** 2.7, 0) ** 0.5 : 1);
    const mesh = (pts, t2, m) => { const mean = pts.reduce((c, p) => add(c, p), [0, 0, 0]).map((x) => x / pts.length); let way = 0; /* turned so its faces look out */ for (let i = 0; i < t2.length; i += 3) { const [a, b, c] = [pts[t2[i]], pts[t2[i + 1]], pts[t2[i + 2]]], n = cross(sub(b, a), sub(c, a)), m2 = sub(a, mean); way += n[0] * m2[0] + n[1] * m2[1] + n[2] * m2[2]; }
      if (way < 0) t2.reverse(); const v = pts, s = new T.BufferGeometry(); s.setAttribute('position', new T.BufferAttribute(new Float32Array(v.flat()), 3)); s.setIndex(t2); s.computeVertexNormals(); const x = new T.Mesh(s, m); x.castShadow = x.receiveShadow = true; g.add(x); return x; };
    const grid = (rows, m, ring = false) => { const w = rows[0].length, t2 = []; for (let r = 0; r + 1 < rows.length; r++) for (let k = 0; k + (ring ? 0 : 1) < w; k++) { const p = r * w + k, q = r * w + ((k + 1) % w); t2.push(p, p + w, q, q, p + w, q + w); } return mesh(rows.flat(), t2, m); };
    const N = 44, at = (i) => (1 - Math.cos((Math.PI * i) / N)) / 2; // stations, closer at the ends where it turns
    /** A point of the upper: u heel to toe, a 0 (little-toe edge of the sole) to 1 (big-toe edge), out: how far off it. */
    const upper = (u, a, off = 0) => { const th = a * Math.PI, c = Math.cos(th), w = (c > 0 ? outer(u) : inner(u)) * round(u) + off, e = 0.5 + 0.3 * Math.min(Math.max((u - 0.2) / 0.25, 0), 1) * (1 - Math.min(Math.max((u - 0.6) / 0.25, 0), 1)), h = (high(u) - SOLE) * (0.5 + 0.5 * round(u) ** 0.8) + off; return [Math.sign(c) * Math.abs(c) ** e * w, SOLE - 0.003 + h * Math.sin(th) ** e, heel + u * long + (u < 0.16 ? 0.004 * Math.sin(th) ** 2 * (1 - u / 0.16) ** 2 : 0)]; };
    const cloth = paint(COLOR.cloth, 0.72), white = paint(COLOR.shoe, 0.55), trim = paint(COLOR.band, 0.8), dark = paint(0x111a30, 0.8);
    grid(Array.from({ length: N + 1 }, (_, i) => Array.from({ length: 29 }, (_, k) => upper(at(i), k / 28))), cloth);
    // the sole: the same outline a little larger, its side one even band with soft edges, a dark tread under it
    const loop = (off, y) => [...Array.from({ length: N + 1 }, (_, i) => [outer, i]), ...Array.from({ length: N - 1 }, (_, i) => [inner, N - 1 - i])].map(([side, i]) => { const u = at(i), s = side === outer ? 1 : -1, w = side(u) * round(u), n = 0.004 + off; return [s * (w + n * Math.min(round(u) * 1.6, 1)), y, heel + u * long + (u < 0.16 ? -n * (1 - u / 0.16) : u > 0.7 ? n * ((u - 0.7) / 0.3) ** 2 : 0)]; });
    grid([loop(-0.012, SOLE - 0.001), loop(-0.003, SOLE), loop(-0.0008, SOLE - 0.0012), loop(0, SOLE - 0.004), loop(0.0006, 0.013), loop(0, 0.0055)], white, true); grid([loop(0, 0.0055), loop(-0.0006, 0.001), loop(-0.004, 0), loop(-0.03, 0)], dark, true);
    // the collar: a padded roll round the back and sides of the ankle, its two ends going down beside the tongue
    const RIM = 40, roll = Array.from({ length: RIM + 1 }, (_, i) => { const a = (0.13 + (0.74 * i) / RIM) * Math.PI * 2, tip = Math.min(1, 0.25 + Math.min(i, RIM - i) / 6), c = Math.cos(a), s = Math.sin(a), at2 = [ankle[0] + 0.004 - mid + s * 0.0338, 0.0785 + (c > 0 ? 0.003 * c : 0.006 * -c), 0.012 + c * (c > 0 ? 0.051 : 0.0475)], out = unit([s / 0.0355, 0, c / 0.053]); return Array.from({ length: 11 }, (_, k) => { const b = (k / 10) * Math.PI * 2; return [at2[0] + out[0] * Math.cos(b) * 0.0068 * tip, at2[1] + Math.sin(b) * 0.0125 * tip, at2[2] + out[2] * Math.cos(b) * 0.0068 * tip]; }); });
    grid(roll, cloth);
    // the tongue stands up in front of the ankle; the laces cross it
    const tongue = Array.from({ length: 12 }, (_, i) => { const u = 0.63 - (0.25 * i) / 11, rise = Math.max((i - 7) / 4, 0); return Array.from({ length: 9 }, (_, k) => { const p = upper(u, 0.34 + (0.32 * k) / 8, 0.0016 + 0.004 * rise); return [p[0] * (1 - 0.1 * rise), p[1] + 0.01 * rise, p[2] + 0.013 * rise]; }); }); grid(tongue, trim).material.side = T.DoubleSide;
    for (let i = 0; i < 5; i++) { const u = 0.605 - i * 0.045, rows = Array.from({ length: 13 }, (_, k) => { const a = 0.31 + (0.38 * k) / 12, p = upper(u + (k % 12 ? 0 : 0.002), a, 0.0022), end = Math.min(k, 12 - k) ? 1 : 0.4; return Array.from({ length: 7 }, (_, j) => { const b = (j / 6) * Math.PI * 2; return [p[0], p[1] + Math.sin(b) * 0.0022 * end, p[2] + Math.cos(b) * 0.0034 * end]; }); }); grid(rows, white); }
    const h = new T.Group(); g.position.set(mid - ankle[0], -ankle[1], -ankle[2]); if (o < 0) g.scale.x = -1, g.position.x *= -1; h.add(g); return h;
  };
  const shoes = { L: shoe(1), R: shoe(-1) }, idx = Object.fromEntries(info.bones.map((b, i) => [b.name, i])); group.add(shoes.L, shoes.R);
  const v = new T.Vector3(), q = new T.Quaternion(), one = new T.Vector3(1, 1, 1);
  const pose = (solved) => {
    solved.bones.forEach((b, i) => bones[i].matrixWorld.compose(v.set(...b.p), q.set(...b.q), one)); own?.pose(solved);
    for (const s of SIDES) { const b = solved.bones[idx[`foot.${s}`]]; shoes[s].position.set(...b.p); shoes[s].quaternion.set(...b.q); }
  };
  return { group, meshes, pose, load, work, sore, hurt, material: meshes.skin.material };
}
void sign;

/** How hard the picture works, by machine: shadow map size, smoothed edges, dots a point of screen. */
export const QUALITY = { film: { shadow: 2048, smooth: true, dots: 1, bend: 'own' }, laptop: { shadow: 2048, smooth: true, dots: 1.5 }, phone: { shadow: 1024, smooth: true, dots: 1.25 }, draft: { shadow: 512, smooth: false, dots: 1, bend: 'own' } };
/**
 * A whole stage in a canvas: draw(solved, camera). look: a name in looks.js or a look itself. quality: a name in QUALITY.
 * set({ bench: { incline, seat, at: [x, z], turn } or false, mat, step: [x, z] or true or false, lb, bells: 'round' or 'square' }) puts the gear out.
 */
export function makeStage(canvas, body, { width, height, look = LOOK, quality = 'film', ratio = QUALITY[quality].dots, keep = quality === 'film' || quality === 'draft' } = {}) {
  const q = QUALITY[quality], L = typeof look === 'string' ? LOOKS[look] : look; Object.assign(COLOR, BASE, L.body);
  const r = new T.WebGLRenderer({ canvas, antialias: q.smooth, preserveDrawingBuffer: keep, powerPreference: 'high-performance' }); r.setPixelRatio(ratio); r.setSize(width, height, false);
  r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.toneMapping = T.NeutralToneMapping; r.toneMappingExposure = L.exposure;
  const scene = new T.Scene(); scene.background = backdrop(L.back);
  const { key, all, reflect } = makeLights(r, scene, L, q), floor = makeFloor(L, { fine: q.smooth }); scene.add(floor);
  const wear = Object.fromEntries(Object.entries(L.gear).map(([k, [color, rough, metal = 0]]) => [k, paint(color, rough, metal, { envMap: reflect, envMapIntensity: L.room.power })]));
  const lifter = makeBody(body, { bend: q.bend }), bench = makeBench(wear), mat = makeMat(wear), step = makeStep(wear), bells = { L: new T.Group(), R: new T.Group() }; scene.add(lifter.group, bench, mat, step, bells.L, bells.R); mat.visible = step.visible = false;
  const ghost = makeGhost(body), marks = makeMarks(); scene.add(ghost.group, marks.group);
  const cam = new T.PerspectiveCamera(30, width / height, 0.05, 40); let lb = 0, kind = 'round', still = [];
  const set = (want = {}) => {
    if (want.bench !== undefined) { bench.visible = !!want.bench; if (want.bench) { const { at = [0, 0], turn: way = 0 } = want.bench; bench.userData.set(want.bench); bench.position.set(at[0], 0, at[1]); bench.rotation.y = (way * Math.PI) / 180; } }
    if (want.mat !== undefined) { mat.visible = !!want.mat; if (Array.isArray(want.mat)) mat.position.set(want.mat[0], 0, want.mat[1]); }
    if (want.step !== undefined) { step.visible = !!want.step; if (Array.isArray(want.step)) step.position.set(want.step[0], 0, want.step[1]); }
    if ((want.lb ?? lb) !== lb || (want.bells ?? kind) !== kind) { lb = want.lb ?? lb; kind = want.bells ?? kind; for (const s of SIDES) { bells[s].clear(); bells[s].add(makeBell(lb, wear, kind)); } }
    // what always stands in the same place: the ends of the bench
    const out = (x, z) => { const t = bench.rotation.y, c = Math.cos(t), n = Math.sin(t); return [bench.position.x + x * c + z * n, bench.position.z - x * n + z * c]; }, across = [Math.sin(bench.rotation.y), Math.cos(bench.rotation.y)];
    still = bench.visible ? [{ at: out(-0.338, 0), half: 0.15, thin: 0.5, way: across, dark: 0.8 }, { at: out(0.84, 0), half: 0.36, thin: 0.2, way: across, dark: 0.8 }] : [];
  };
  set({ bench: {}, lb: 30 });
  /** Dark patches under what stands on the floor now: the shoes, and a dumbbell near the floor. */
  const touching = (solved, held) => [...still, ...SIDES.map((s) => { const b = solved.bones[foot[s]], w = turn(b.q, [0, 0, 1]), lift = Math.max(b.p[1] - 0.085, 0); return { at: [b.p[0] + w[0] * 0.05, b.p[2] + w[2] * 0.05], half: 0.17 + lift, thin: 0.42, way: [w[0], w[2]], dark: 0.85 * Math.max(1 - lift * 5, 0) }; }),
    ...SIDES.filter((s) => held && bells[s].visible).map((s) => { const g = solved.grip[s], up = Math.max(g.at[1] - bellSize(lb).r, 0); return { at: [g.at[0], g.at[2]], half: 0.17, thin: 0.45, way: [g.axis[0], g.axis[2]], dark: 0.8 * Math.max(1 - up * 4, 0) }; })];
  const bell = (pounds) => makeBell(pounds, wear, kind);
  const foot = Object.fromEntries(SIDES.map((s) => [s, body.info.bones.findIndex((b) => b.name === `foot.${s}`)]));
  /**
   * Lesson marks for the next picture. seat: { x, tone, show }, touch: 0..1 the green where head, hips and feet are held,
   * shade: { solved, show } the shadow of where he was, sore: { at, show } the red spot. Nothing given: nothing shown.
   */
  const mark = ({ seat = null, touch = 0, shade = null, sore = null, fan = null, solved = null } = {}) => {
    SIDES.forEach((s, i) => { const m = marks.fans[i]; m.visible = (fan?.show ?? 0) > 0.01; if (!m.visible) return; const j = solved.joints[s], ribs = sub(solved.joints.hips, solved.joints.neck), over = [0, -0.02, 0]; marks.fan(i, add(j.shoulder, over), ribs, sub(j.elbow, j.shoulder), 0.25); m.material.color.set(fan.tone); m.material.opacity = fan.show * 0.5; });
    marks.seat.material.opacity = seat?.show ?? 0; if (seat) { marks.seat.material.color.set(seat.tone); marks.seat.position.set(seat.x, BENCH.top - 0.11, BENCH.wide / 2 + 0.05); }
    for (const m of [marks.under.head, marks.under.hips, ...marks.soles]) m.material.opacity = touch * 0.95;
    if (touch && solved) { const j = solved.joints; marks.under.head.position.set(j.crown[0] - 0.1, BENCH.top + 0.006, 0); marks.under.hips.position.set(j.hips[0] + 0.01, BENCH.top + 0.006, 0); SIDES.forEach((s, i) => { const a = j[s].ankle; marks.soles[i].position.set(a[0] - 0.066, 0.006, a[2] + sign(s) * 0.017); marks.soles[i].rotation.y = sign(s) * 0.24; }); }
    for (const m of [marks.seat, marks.under.head, marks.under.hips, ...marks.soles]) m.visible = m.material.opacity > 0.01;
    ghost.group.visible = (shade?.show ?? 0) > 0.01; if (ghost.group.visible) { ghost.pose(shade.solved); ghost.flat.opacity = shade.show * 0.42; }
    lifter.hurt.value = sore?.show ?? 0; if (sore) lifter.sore.value.set(...sore.at);
  };
  /** One picture. held: true, false, or the one side that holds a dumbbell. view: [left, bottom, width, height] of the canvas. */
  const draw = (solved, { from, to, fov = 30, up = [0, 1, 0] }, { held = true, view = null, load = 0 } = {}) => {
    lifter.load.value = load;
    lifter.pose(solved);
    for (const s of SIDES) { const g = solved.grip[s]; bells[s].visible = held === true || held === s; bells[s].position.set(...g.at); const z = unit(g.axis), y = unit(cross(z, turn(g.q, body.rig[s].hand.palm))), x = cross(y, z); bells[s].quaternion.set(...fromAxes(x, y, z)); }
    floor.userData.touch(touching(solved, held));
    const [vx, vy, vw, vh] = view ?? [0, 0, width, height];
    cam.fov = fov; cam.aspect = vw / vh; cam.updateProjectionMatrix(); cam.up.set(...up); cam.position.set(...from); cam.lookAt(...to);
    r.setScissorTest(!!view); r.setViewport(vx, vy, vw, vh); r.setScissor(vx, vy, vw, vh); r.render(scene, cam);
  };
  /** Where a point in the room is on the canvas of the last picture, in shares of its width and height from the top left. */
  const spot = new T.Vector3(), project = (p) => { spot.set(...p).project(cam); return [(spot.x + 1) / 2, (1 - spot.y) / 2]; };
  return { renderer: r, scene, lifter, bench, bells, bell, project, floor, draw, mark, set, key, lights: all };
}
