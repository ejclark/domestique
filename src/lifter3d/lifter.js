/** The lifter himself on screen: his skin with the light in his working muscles, what he wears, hair, headband and shoes. three.js, so only a 3D page loads it. */
import * as T from './vendor/three.js';
import { SIDES } from './rig.js';
import { add, sub, unit, cross } from './maths.js';
import { SHEET, paintMuscles, paintRelief } from './muscles.js';

export const BASE = { night: 0x02050b, skin: 0xad988c, cloth: 0x2f4371, band: 0x7189b8, hair: 0x1d1712, shoe: 0xe9eef7, pad: 0x1d2740, steel: 0x7f8dab, plate: 0x8894ad, grip: 0xdfe6f2, work: 0x1fd655, red: 0xff2a2a };
/** The colors in use: a look (looks.js) may change some before the body is made. */
export const COLOR = { flesh: 0x1f7d46, ...BASE };

/** How far the relief makes a muscle stand out, metres. */
const RISE = 0.0055;
export const paint = (color, rough, metal = 0, more = {}) => new T.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...more });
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
const WEAR = { skin: () => paint(COLOR.skin, 0.64), band: () => paint(COLOR.band, 0.8, 0, { side: T.DoubleSide }) };
/** The body as one skinned mesh a part, posed by solve()'s answer. */
export function makeBody(body, { bend = 'card', band = false } = {}) {
  const { info, pos, index, who, how } = body, group = new T.Group();
  const bones = info.bones.map(() => { const b = new T.Bone(); b.matrixAutoUpdate = b.matrixWorldAutoUpdate = false; return b; });
  const skeleton = new T.Skeleton(bones, info.bones.map((b) => new T.Matrix4().makeTranslation(-b.head[0], -b.head[1], -b.head[2])));
  const geo = (from, count) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('skinIndex', new T.BufferAttribute(who, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(how, 4, true)); g.setIndex(new T.BufferAttribute(index.slice(from, from + count), 1)); g.computeVertexNormals(); return g; };
  const tone = new T.BufferAttribute(body.tone, 1, true); // how hollow each point is
  const own = bend === 'own' ? bender(body) : null, meshes = {}; let from = 0;
  for (const [name, count] of Object.entries(info.parts)) {
    const m = own ? own.mesh(geo(from, count), WEAR[name]()) : new T.SkinnedMesh(geo(from, count), WEAR[name]());
    from += count; if (!own) m.bind(skeleton, new T.Matrix4()); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; meshes[name] = m; group.add(m);
  }
  meshes.band.visible = band; // the headband is there for whoever wants it, off as he comes
  // the working muscle: light inside the muscle's own edges, on the skin and through the cloth over it, dim at rest to
  // bright at the hardest part. It is a picture (muscles.js) laid on the body as it stands at rest, so it moves with the skin.
  const load = { value: 0 }, green = { value: new T.Color(COLOR.flesh) }, sheet = { value: null }, relief = { value: null }, half = { value: new T.Vector2(1, 1) }; // half: his left and right, 0 or 1
  // the joint at risk (lesson only): a small red ball of light, side -1 or 1 or 0 for both
  const sore = { value: new T.Vector3(0, -9, 0) }, hurt = { value: 0 }, red = { value: new T.Color(COLOR.red) };
  const { wear } = info, f3 = (v) => `vec3(${v.map((x) => x.toFixed(4)).join(', ')})`, cloth = { value: new T.Color(COLOR.cloth) }, hairColor = { value: new T.Color(COLOR.hair) }, line = wear.hair.line, trim = { value: new T.Color(COLOR.band) };
  { const m = meshes.skin; m.geometry.setAttribute('tone', tone); m.material.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { load, green, sheet, relief, half2: half, cloth, hairColor, trim, sore, hurt, red });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nattribute float tone; ${own ? 'attribute vec3 rest; attribute vec3 restN; ' : ''}varying vec3 vRest; varying vec3 vRestN; varying float vTone;`).replace('#include <begin_vertex>', `#include <begin_vertex>\nvRest = ${own ? 'rest' : 'position'}; vRestN = ${own ? 'restN' : 'normal'}; vTone = tone * 2.0 - 1.0;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vRest; varying vec3 vRestN; varying float vTone; float worn = 0.0; uniform float load; uniform vec3 green; uniform sampler2D sheet; uniform sampler2D relief; float tall = 0.0; uniform vec2 half2; uniform vec3 cloth; uniform vec3 hairColor; uniform vec3 trim; uniform vec3 sore; uniform float hurt; uniform vec3 red;
float dots(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float noise(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(dots(i), dots(i + vec3(1, 0, 0)), f.x), mix(dots(i + vec3(0, 1, 0)), dots(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(dots(i + vec3(0, 0, 1)), dots(i + vec3(1, 0, 1)), f.x), mix(dots(i + vec3(0, 1, 1)), dots(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
// how thick the hair is here, 0..1: degrees above the hairline, its edge broken up like real short hair
float hair(vec3 at) { vec3 d = at - ${f3(wear.hair.from)}; if (d.y < -0.075 || at.x > 0.083) return 0.0; float a = degrees(atan(at.x, d.z)), e = degrees(atan(d.y, length(d.xz))), from = ${line[0][1].toFixed(1)};
${line.slice(1).map(([a, e], i) => `from = mix(from, ${e.toFixed(1)}, smoothstep(${line[i][0].toFixed(1)}, ${a.toFixed(1)}, a));`).join(' ')}
return smoothstep(-1.0, 7.0 + 9.0 * smoothstep(60.0, 90.0, a), e - from + (noise(at * 900.0) - 0.5) * 7.0); }
// one picture for the front of him and one for the back, the front's carried round his outside
vec2 sides() { vec3 n = normalize(vRestN); float wrap = 0.55 * max(vRest.x > 0.0 ? n.x : -n.x, 0.0); return vec2(smoothstep(0.0, 0.3, n.z + wrap), smoothstep(0.0, 0.3, wrap - n.z)); }
vec2 onSheet() { return vec2(abs(vRest.x) / ${SHEET.wide.toFixed(3)}, vRest.y / ${SHEET.high.toFixed(3)}); }
float muscle() { vec4 m = texture2D(sheet, onSheet()); vec2 k = sides(); return max(m.r * k.x, m.g * k.y) * (vRest.x > 0.0 ? half2.x : half2.y); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
// what he wears is a color on his skin: how far inside the shorts' waist and leg edges, and the socks', in metres
vec3 at = vec3(abs(vRest.x), vRest.yz); float low = ${wear.waist.toFixed(4)} - ${wear.slope.toFixed(3)} * (at.z - 0.02) - at.y, over = dot(at - ${f3(wear.hem.at)}, ${f3(wear.hem.up)}), near = at.x < 0.26 ? 1.0 : 0.0;
float shorts = smoothstep(-0.0012, 0.0012, low) * smoothstep(-0.0012, 0.0012, over) * near, edge = (1.0 - smoothstep(0.0, 0.0045, min(abs(over), abs(low)))) * near, belt = shorts * (1.0 - smoothstep(0.029, 0.031, low)), sock = 1.0 - smoothstep(${(wear.sock - 0.001).toFixed(4)}, ${(wear.sock + 0.001).toFixed(4)}, at.y); worn = max(shorts, sock);
vec4 rise = texture2D(relief, onSheet()); vec3 rn = normalize(vRestN); tall = mix(rise.g, rise.r, smoothstep(-0.35, 0.35, rn.z + 0.4 * max(vRest.x > 0.0 ? rn.x : -rn.x, 0.0)));
vec3 cave = vTone < 0.0 ? mix(vec3(1.0), mix(vec3(0.56, 0.42, 0.39), vec3(0.5, 0.53, 0.62), worn), -vTone) : vec3(1.0 + 0.22 * vTone); cave = mix(cave, vec3(1.0), belt); cave *= mix(0.84, 1.04, smoothstep(0.1, 0.7, tall)); float w = muscle() * (1.0 - belt);
diffuseColor.rgb = mix(mix(diffuseColor.rgb, cloth, shorts), trim, max(belt, sock));
diffuseColor.rgb *= cave;
// the working muscle: one natural green laid thin over him. A hint at rest, deep at the peak: only how much and how deep changes, never the hue, and his own shading stays under it
float much = smoothstep(0.0, 0.62, w) * mix(0.12, 0.94, load), own = dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1)) / mix(0.34, 0.07, worn); diffuseColor.rgb = mix(diffuseColor.rgb, green * mix(1.0, clamp(own, 0.35, 1.25), 0.75), much) * (1.0 - 0.4 * edge * max(shorts, 0.5) * (1.0 - much));
float crop = at.y > ${(wear.hair.from[1] - 0.08).toFixed(3)} ? hair(at) : 0.0; if (crop > 0.0) { float strand = noise(vec3(at.x * 1500.0, at.y * 500.0, at.z * 700.0)) * 0.6 + noise(at * 260.0) * 0.4; diffuseColor.rgb = mix(diffuseColor.rgb, hairColor * mix(0.55, 1.75, strand), crop * 0.94); worn = max(worn, crop); }
if (at.y > ${(wear.eye.at[1] - 0.02).toFixed(4)} && at.z > ${(wear.eye.at[2] - 0.004).toFixed(4)} && crop < 0.5) { vec3 e = at - ${f3(wear.eye.at)}; float far = length(e.xy - vec2(0.0, 0.0008)), k = 1.0 - smoothstep(${(wear.eye.r + 0.00025).toFixed(5)}, ${(wear.eye.r + 0.0006).toFixed(5)}, length(e));
vec3 ball = mix(vec3(0.42, 0.40, 0.385) * (1.0 - 0.5 * smoothstep(0.001, 0.007, abs(e.y))), vec3(0.10, 0.055, 0.03), 1.0 - smoothstep(0.0052, 0.0060, far)); ball = mix(ball, vec3(0.004), 1.0 - smoothstep(0.0021, 0.0027, far)); diffuseColor.rgb = mix(diffuseColor.rgb, ball, k); worn = mix(worn, 0.0, k);
float up = e.y - 0.0225 + (e.x - 0.004) * (e.x - 0.004) * 7.0, brow = exp(-up * up / 0.000016) * (1.0 - smoothstep(0.017, 0.027, abs(e.x - 0.001))) * (0.55 + 0.45 * noise(vec3(at.x * 900.0, at.y * 1700.0, 0.0))); diffuseColor.rgb = mix(diffuseColor.rgb, hairColor, brow * 0.85); }
if (at.z > ${wear.eye.at[2].toFixed(4)} && at.y < ${(wear.eye.at[1] - 0.045).toFixed(4)}) { vec2 m = vec2(at.x / 0.029, (at.y - ${(wear.eye.at[1] - 0.0705).toFixed(4)}) / 0.0125); diffuseColor.rgb *= mix(vec3(1.0), vec3(0.72, 0.5, 0.49), 1.0 - smoothstep(0.55, 1.05, length(m))); }
float s = hurt * (1.0 - smoothstep(0.028, 0.06, distance(vec3(abs(vRest.x), vRest.yz), sore))); diffuseColor.rgb = mix(diffuseColor.rgb, red, s);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.88, worn);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition), a = cross(py, normal), b = cross(normal, px); float up = tall * ${RISE.toFixed(4)}, det = dot(px, a) * faceDirection; vec3 g = sign(det) * (dFdx(up) * a + dFdy(up) * b); normal = normalize(abs(det) * normal - g); }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += green * w * w * load * load * 0.16 + red * s * 0.9;');
  }; }
  relief.value = typeof document === 'undefined' ? null : new T.CanvasTexture(paintRelief()); if (relief.value) relief.value.anisotropy = 4;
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
  /** What a shader on the body calls the skin's place at rest, and what it must declare first (the skin's own shader already has). */
  const atRest = own ? { name: 'rest', declare: (part) => (part === 'skin' ? '' : 'attribute vec3 rest;') } : { name: 'position', declare: () => '' };
  return { group, meshes, pose, load, work, atRest, sore, hurt, material: meshes.skin.material };
}
