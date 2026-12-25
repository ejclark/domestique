/** The lifter himself on screen: his skin with the light in his working muscles, what he wears, hair, headband and shoes. three.js, so only a 3D page loads it. */
import * as T from './vendor/three.js';
import { SIDES } from './rig.js';
import { SHEET, paintMuscles, paintRelief } from './muscles.js';
import { makeShoe } from './shoes.js';
import { outfit as dress } from './outfits.js';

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
/** The body as one skinned mesh a part, posed by solve()'s answer. outfit: a name in outfits.js or data like it; wear() changes it later. */
export function makeBody(body, { bend = 'card', band = false, outfit = 'plain' } = {}) {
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
  // the working muscle: light inside the muscle's own edges, on the skin and through the cloth over it, dim at rest to
  // bright at the hardest part. It is a picture (muscles.js) laid on the body as it stands at rest, so it moves with the skin.
  const load = { value: 0 }, green = { value: new T.Color(COLOR.flesh) }, sheet = { value: null }, relief = { value: null }, half = { value: new T.Vector2(1, 1) }; // half: his left and right, 0 or 1
  // the joint at risk (lesson only): a small red ball of light, side -1 or 1 or 0 for both
  const sore = { value: new T.Vector3(0, -9, 0) }, hurt = { value: 0 }, red = { value: new T.Color(COLOR.red) };
  const { wear } = info, f3 = (v) => `vec3(${v.map((x) => x.toFixed(4)).join(', ')})`, cloth = { value: new T.Color(COLOR.cloth) }, hairColor = { value: new T.Color(COLOR.hair) }, line = wear.hair.line, trim = { value: new T.Color(COLOR.band) };
  const worn = { sockColor: { value: new T.Color() }, sockTop: { value: wear.sock }, ringColor: { value: new T.Color() }, ringAt: { value: new T.Vector2() }, ringWide: { value: new T.Vector2() }, stripe: { value: new T.Color() }, striped: { value: 0 } };
  { const m = meshes.skin; m.geometry.setAttribute('tone', tone); m.material.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { load, green, sheet, relief, half2: half, cloth, hairColor, trim, sore, hurt, red, ...worn });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nattribute float tone; ${own ? 'attribute vec3 rest; attribute vec3 restN; ' : ''}varying vec3 vRest; varying vec3 vRestN; varying float vTone;`).replace('#include <begin_vertex>', `#include <begin_vertex>\nvRest = ${own ? 'rest' : 'position'}; vRestN = ${own ? 'restN' : 'normal'}; vTone = tone * 2.0 - 1.0;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vRest; varying vec3 vRestN; varying float vTone; float worn = 0.0; uniform float load; uniform vec3 green; uniform sampler2D sheet; uniform sampler2D relief; float tall = 0.0; uniform vec2 half2; uniform vec3 cloth; uniform vec3 hairColor; uniform vec3 trim; uniform vec3 sore; uniform float hurt; uniform vec3 red;
uniform vec3 sockColor; uniform float sockTop; uniform vec3 ringColor; uniform vec2 ringAt; uniform vec2 ringWide; uniform vec3 stripe; uniform float striped;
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
float shorts = smoothstep(-0.0012, 0.0012, low) * smoothstep(-0.0012, 0.0012, over) * near, edge = (1.0 - smoothstep(0.0, 0.0045, min(abs(over), abs(low)))) * near, belt = shorts * (1.0 - smoothstep(0.029, 0.031, low)), sock = 1.0 - smoothstep(sockTop - 0.001, sockTop + 0.001, at.y); worn = max(shorts, sock);
vec4 rise = texture2D(relief, onSheet()); vec3 rn = normalize(vRestN); tall = mix(rise.g, rise.r, smoothstep(-0.35, 0.35, rn.z + 0.4 * max(vRest.x > 0.0 ? rn.x : -rn.x, 0.0)));
vec3 cave = vTone < 0.0 ? mix(vec3(1.0), mix(vec3(0.56, 0.42, 0.39), vec3(0.5, 0.53, 0.62), worn), -vTone) : vec3(1.0 + 0.22 * vTone); cave = mix(cave, vec3(1.0), belt); cave *= mix(0.84, 1.04, smoothstep(0.1, 0.7, tall)); float w = muscle() * (1.0 - belt);
float seam = striped * smoothstep(0.0125, 0.0115, abs(at.z - 0.036)) * smoothstep(0.1, 0.12, at.x) * step(0.0, normalize(vRestN).x * vRest.x); vec2 ring = abs(sockTop - at.y - ringAt) - ringWide * 0.5; // a stripe down the leg of the shorts, rings round the socks
diffuseColor.rgb = mix(mix(mix(diffuseColor.rgb, mix(cloth, stripe, seam), shorts), trim, belt), mix(sockColor, ringColor, smoothstep(0.0005, -0.0005, min(ring.x, ring.y))), sock);
diffuseColor.rgb *= cave;
// the working muscle: one natural green laid thin over him. A hint at rest, deep at the peak: only how much and how deep changes, never the hue, and his own shading stays under it
float much = smoothstep(0.0, 0.62, w) * mix(0.12, 0.94, load); diffuseColor.rgb = mix(diffuseColor.rgb, green * dot(cave, vec3(0.3, 0.6, 0.1)), much) * (1.0 - 0.4 * edge * max(shorts, 0.5) * (1.0 - much));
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

  // what he wears (outfits.js): colors on the skin, a headband, and shoes
  const hue = (c) => (typeof c === 'string' ? COLOR[c] : c), shod = (o) => Object.fromEntries(Object.entries(o.shoe).map(([k, c]) => [k, k === 'shape' ? c : hue(c)])), first = dress(outfit), shoe = { L: makeShoe(info, 1, shod(first)), R: makeShoe(info, -1, shod(first)) };
  const dressed = (want) => { const o = dress(want), { socks } = o; for (const s of SIDES) shoe[s].wear(shod(o)); cloth.value.set(hue(o.shorts)); trim.value.set(hue(o.waist)); worn.striped.value = o.stripe === null ? 0 : 1; worn.stripe.value.set(hue(o.stripe ?? 0)); worn.sockColor.value.set(hue(socks.color)); worn.sockTop.value = socks.high ?? wear.sock; worn.ringColor.value.set(hue(socks.ring ?? socks.color)); [worn.ringAt, worn.ringWide].forEach((v, k) => v.value.set(...[0, 1].map((n) => (socks.rings[n] ?? [9, 0])[k]))); meshes.band.visible = band || o.headband !== null; meshes.band.material.color.set(hue(o.headband ?? 'band')); return o; };
  dressed(outfit);
  const shoes = { L: shoe.L.group, R: shoe.R.group }, idx = Object.fromEntries(info.bones.map((b, i) => [b.name, i])); group.add(shoes.L, shoes.R);
  const v = new T.Vector3(), q = new T.Quaternion(), one = new T.Vector3(1, 1, 1);
  const pose = (solved) => {
    solved.bones.forEach((b, i) => bones[i].matrixWorld.compose(v.set(...b.p), q.set(...b.q), one)); own?.pose(solved);
    for (const s of SIDES) { const b = solved.bones[idx[`foot.${s}`]]; shoes[s].position.set(...b.p); shoes[s].quaternion.set(...b.q); shoe[s].bend(b.q, solved.bones[idx[`lowerleg02.${s}`]].q); }
  };
  /** What a shader on the body calls the skin's place at rest, and what it must declare first (the skin's own shader already has). */
  const atRest = own ? { name: 'rest', declare: (part) => (part === 'skin' ? '' : 'attribute vec3 rest;') } : { name: 'position', declare: () => '' };
  return { group, meshes, pose, wear: dressed, load, work, atRest, sore, hurt, material: meshes.skin.material };
}
