/**
 * WHAT HE IS FOR: someone looks at him and can copy the lift with good form. That is a first-class job of the app, and everything about him may
 * change to do it better: his build, a muscle drawn larger while it works, the camera, the light, the gear in his hands from today's plan.
 * What works against it: a body that stands for the user's own fitness. Then he is as clear a teacher as they are fit, and he is read as a score.
 * How someone is getting on has a page made for it (../strength/progress-ui.js).
 * Judge a change by its goal: is the form easier to copy? A fresh reader answers that from the picture alone: tools/critic/clip.mjs --ask "Could you copy this?"
 */
/** The lifter himself on screen: his skin with the light in his working muscles, what he wears, hair, headband and shoes. three.js, so only a 3D page loads it. */
import { creaseCode, creaseOf } from './knee.js';
import * as T from './vendor/three.js';
import { SIDES } from './rig.js';
import { makeFace } from './face.js';
import { FOLD, THIGH, drapes, effort, seated, shortness } from './effort.js';
import { smooth } from './maths.js';
import { grower } from './growth.js';
import { FLANK, MOST, NAMES, PAINT, SHEET, makeNow, parts } from './muscles.js';
import { makeShoe } from './shoes.js';
import { outfit as dress } from './outfits.js';
import { makeTank } from './tank.js';
import { layers, shares } from './tank-file.js';
import { GLOW, GLOWS, SHINES, makeGlow } from './glow.js';

export const BASE = { night: 0x02050b, skin: 0xac9082, cloth: 0x2f4371, band: 0x7189b8, hair: 0x1d1712, shoe: 0xe9eef7, pad: 0x1d2740, steel: 0x7f8dab, plate: 0x8894ad, grip: 0xdfe6f2, work: 0x1fd655, red: 0xff2a2a };
/** The colors in use: a look (looks.js) may change some before the body is made. */
export const COLOR = { ...BASE };

/**
 * Colors for a muscle map (body-map.js), on skin and through the shorts. On the lifter himself a muscle at work gets no color and no light, and
 * nothing else of him goes darker: he has one skin, whatever he lifts (Eric, Dec 27; ADR 0096). None of them is the green or red that judge form.
 */
export const TINTS = { violet: [0x5f4598, 0x7f68b4], green: [0x1f7d46, 0x1f7d46], blue: [0x2449a8, 0x4a6cc4] };
/** Bytes as a picture for the graphics card. three.js as trimmed here has no DataTexture, so a plain one is told that its image is data. */
function picture(data, width, height, fine = false) {
  const deep = data instanceof Uint16Array, t = new T.CanvasTexture({ data, width, height }); t.isDataTexture = true; t.flipY = false; t.unpackAlignment = 1; t.generateMipmaps = fine; t.anisotropy = fine ? 4 : 1;
  t.format = 1023; t.type = deep ? 1016 : 1009; t.magFilter = 1006; t.minFilter = fine ? 1008 : 1006; t.needsUpdate = true; return t; // four numbers a dot, one byte or two each, read smoothly
}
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
  let over = null;
  /** A layer over the skin, on the same points and bones but with its own place at rest (the tank). */
  const layer = (g, material, his = { who, how }) => {
    const used = [...new Set(g.index.array)], from = g.attributes.position.array, fromN = g.attributes.normal, to = new T.BufferAttribute(new Float32Array(n * 3), 3), toN = new T.BufferAttribute(new Float32Array(n * 3), 3);
    g.setAttribute('rest', g.attributes.position); g.setAttribute('restN', fromN); g.setAttribute('position', to); g.setAttribute('normal', toN); const m = new T.Mesh(g, material); over = { used, from, fromN: fromN.array, to, toN, mesh: m, his }; return m;
  };
  const cover = () => {
    const { used, from, fromN, to, toN, his: { who, how } } = over, m = new Float32Array(12);
    for (const i of used) {
      m.fill(0); for (let k = 0; k < 4; k++) { const w = how[i * 4 + k] / 255; if (w) { const o = who[i * 4 + k] * 12; for (let j = 0; j < 12; j++) m[j] += M[o + j] * w; } }
      for (let k = 0; k < 3; k++) { to.array[i * 3 + k] = m[k * 4] * from[i * 3] + m[k * 4 + 1] * from[i * 3 + 1] + m[k * 4 + 2] * from[i * 3 + 2] + m[k * 4 + 3]; toN.array[i * 3 + k] = m[k * 4] * fromN[i * 3] + m[k * 4 + 1] * fromN[i * 3 + 1] + m[k * 4 + 2] * fromN[i * 3 + 2]; }
    }
    to.needsUpdate = toN.needsUpdate = true;
  };
  const pose = (solved) => {
    solved.bones.forEach(({ p, q: [x, y, z, w] }, i) => { const h = heads[i], r = [1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y), 2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x), 2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)]; for (let k = 0; k < 3; k++) { const a = r[k * 3], b = r[k * 3 + 1], c = r[k * 3 + 2]; M[i * 12 + k * 4] = a; M[i * 12 + k * 4 + 1] = b; M[i * 12 + k * 4 + 2] = c; M[i * 12 + k * 4 + 3] = p[k] - a * h[0] - b * h[1] - c * h[2]; } });
    const out = at.array, m = new Float32Array(12);
    for (let i = 0; i < n; i++) {
      m.fill(0); for (let k = 0; k < 4; k++) { const w = how[i * 4 + k] / 255; if (w) { const o = who[i * 4 + k] * 12; for (let j = 0; j < 12; j++) m[j] += M[o + j] * w; } }
      const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2]; for (let k = 0; k < 3; k++) out[i * 3 + k] = m[k * 4] * x + m[k * 4 + 1] * y + m[k * 4 + 2] * z + m[k * 4 + 3];
      for (const { from, to, used } of parts) if (used[i]) { const a = from[i * 3], b = from[i * 3 + 1], c = from[i * 3 + 2]; for (let k = 0; k < 3; k++) to.array[i * 3 + k] = m[k * 4] * a + m[k * 4 + 1] * b + m[k * 4 + 2] * c; }
    }
    at.needsUpdate = true; for (const p of parts) p.to.needsUpdate = true; if (over?.mesh.visible) cover();
  };
  return { mesh, layer, pose };
}
const WEAR = { skin: () => paint(COLOR.skin, 0.64), band: () => paint(COLOR.band, 0.8, 0, { side: T.DoubleSide }) };
/** The body as one skinned mesh a part, posed by solve()'s answer. outfit: a name in outfits.js or data like it; wear() changes it later. pictures: painting.js has them ready; without, they are painted here. */
export function makeBody(body, { bend = 'card', band = false, outfit = 'plain', pictures = null } = {}) {
  const { info, index, who, how } = body, pos = body.pos.slice(), group = new T.Group(); // his own copy: he can grow (growth.js) while the body stays as it was baked
  const bones = info.bones.map(() => { const b = new T.Bone(); b.matrixAutoUpdate = b.matrixWorldAutoUpdate = false; return b; });
  const skeleton = new T.Skeleton(bones, info.bones.map((b) => new T.Matrix4().makeTranslation(-b.head[0], -b.head[1], -b.head[2])));
  const geo = (from, count) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('skinIndex', new T.BufferAttribute(who, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(how, 4, true)); g.setIndex(new T.BufferAttribute(index.slice(from, from + count), 1)); g.computeVertexNormals(); return g; };
  const firm = new T.BufferAttribute(new Float32Array(info.points).fill(1), 1), tone = new T.BufferAttribute(body.tone, 1, true); // how hollow each point is
  const own = bend === 'own' ? bender({ ...body, pos }) : null, meshes = {}; let from = 0;
  for (const [name, count] of Object.entries(info.parts)) {
    const m = own ? own.mesh(geo(from, count), WEAR[name]()) : new T.SkinnedMesh(geo(from, count), WEAR[name]());
    from += count; if (!own) m.bind(skeleton, new T.Matrix4()); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; meshes[name] = m; group.add(m);
  }
  // the muscles: every part has its place on pictures (muscles.js) laid on the body as it stands at rest, so it moves with the
  // skin, and four numbers for how it is just now (effort.js): its tint, its tension, how far its belly stands out, how gathered.
  const load = { value: 0 }, light = { value: 1 }, mapped = { value: 0 }, tint = { value: new T.Color(TINTS.violet[0]) }, tintWorn = { value: new T.Color(TINTS.violet[1]) }, levelsNow = new Float32Array(NAMES.length * 8), now = { value: null }, relief = { value: null }, soft = { value: null }, ends = { value: null }, side = { value: null }, sideRise = { value: null }, grain = { value: null }, sideGrain = { value: null }, bunch = { value: new T.Vector2() }, bent = { value: new T.Vector2() }, sits = { value: new T.Vector2() }, drape = { value: new T.Vector2() }, kneels = { value: new T.Vector2() }, creaseAt = { value: SIDES.map(() => new T.Vector3()) }, creaseBack = { value: SIDES.map(() => new T.Vector3(0, 0, -1)) }, creaseOn = { value: new T.Vector2() }, crease = creaseCode(info.bones.find((b) => b.name === 'knee.L').head), air = { value: 0 };
  const page = typeof document !== 'undefined';
  const drawn = (name) => pictures?.[name] ?? PAINT[name](), moment = page ? makeNow(drawn('plan')) : null;
  if (page) { now.value = picture(moment.data, moment.w, moment.h); const p = drawn('parts'), r = drawn('relief'); soft.value = picture(p.soft, p.w, p.h, true); ends.value = picture(p.ends, p.w, p.h, true); relief.value = picture(r.data, r.w, r.h, true); side.value = picture(p.side, p.w, p.h, true); sideRise.value = picture(r.side, r.w, r.h, true); const g = drawn('grain'); grain.value = picture(g.data, g.w, g.h); sideGrain.value = picture(g.side, g.w, g.h); }
  const onBody = `
uniform vec2 bunch; uniform vec2 bent; uniform vec2 sits; uniform vec2 kneels; uniform float air;
// a breath: air 1 full, -1 let go. The ribs lift and the belly fills with it, and both draw in as he pushes; metres outward
float breathes(vec3 n) { float x = abs(vRest.x), y = vRest.y, f = smoothstep(-0.2, 0.5, n.z), out1 = smoothstep(0.4, 0.8, abs(n.x)); return air * (0.006 * smoothstep(1.06, 1.12, y) * smoothstep(1.24, 1.17, y) * f * smoothstep(0.14, 0.07, x) + 0.0045 * smoothstep(1.12, 1.24, y) * smoothstep(1.42, 1.34, y) * max(f, 0.8 * out1) * smoothstep(0.21, 0.16, x)); }
// the hollow behind a bent knee: its shade opens, like the bend of the elbow (its shape: knee.js)
float hollow(vec3 n) { return (vRest.x > 0.0 ? kneels.x : kneels.y) * smoothstep(0.075, 0.015, abs(vRest.y - 0.505)) * smoothstep(0.3, -0.25, n.z); }
// evens out the thigh's outline as the hip bends (effort.js, THIGH), metres outward
float even(vec3 n) { float t = (0.929 - vRest.y) / 0.42, x = abs(vRest.x); if (t < -0.2 || t > 0.95 || x > 0.3) return 0.0; float f = smoothstep(0.0, 0.5, n.z), b = smoothstep(0.0, 0.5, -n.z), o = 0.0; ${THIGH.map(([w, at, reach, out]) => `o += ${w === 'front' ? 'f' : 'b'} * ${out.toFixed(4)} * (1.0 - smoothstep(0.0, ${reach.toFixed(3)}, abs(t - ${at.toFixed(3)})));`).join(' ')} return o * smoothstep(0.015, 0.05, x) * (vRest.x > 0.0 ? sits.x : sits.y); }
// the flesh in the bend of the elbow: pressed out as it closes, so no pocket opens between the two halves of the arm
float crook(vec3 n) { vec2 p = vec2(abs(vRest.x), vRest.y) - vec2(0.2, 1.39); float t = dot(p, vec2(0.671, -0.741)), off = dot(p, vec2(0.741, 0.671)); return (vRest.x > 0.0 ? bent.x : bent.y) * smoothstep(0.1, 0.0, abs(t - 0.22)) * smoothstep(0.08, 0.02, abs(off)) * smoothstep(-0.1, 0.6, n.z); }
vec2 sides(vec3 n) { float wrap = 0.55 * max(vRest.x > 0.0 ? n.x : -n.x, 0.0); return vec2(smoothstep(0.0, 0.3, n.z + wrap), smoothstep(0.0, 0.3, wrap - n.z)); }
// a biceps that shortens pulls away from the elbow: its thickest place slides up the arm, from the bend towards the shoulder. How far down the arm the skin shows what lies lower.
float slide(vec3 n) { vec2 p = vec2(abs(vRest.x), vRest.y) - vec2(0.2, 1.39); float t = dot(p, vec2(0.671, -0.741)) / 0.256, off = abs(dot(p, vec2(0.741, 0.671))); return (vRest.x > 0.0 ? bunch.x : bunch.y) * 0.256 * sin(3.1416 * clamp((t - 0.17) / 0.83, 0.0, 1.0)) * smoothstep(0.09, 0.05, off) * smoothstep(-0.25, 0.25, n.z); }
vec2 onSheet() { float d = slide(normalize(vRestN)); return vec2((abs(vRest.x) + 0.671 * d) / ${SHEET.wide.toFixed(3)}, 1.0 - (vRest.y - 0.741 * d) / ${SHEET.high.toFixed(3)}); }
// where his skin faces outward: x how much, yz its place on the picture from the side; the arm, slanted at rest, has its own half of it
vec3 outside(vec3 n) { float x = abs(vRest.x), y = vRest.y, o = vRest.x > 0.0 ? n.x : -n.x, edge = mix(0.232, 0.195, smoothstep(1.33, 1.4, y)), arm = step(edge, x) * step(1.15, y);
float much = arm > 0.5 ? smoothstep(0.62, 0.86, 0.73 * o + 0.685 * n.y) * (1.0 - smoothstep(0.35, 0.385, x) * smoothstep(1.235, 1.2, y)) * smoothstep(edge, edge + 0.035, x) * (1.0 - smoothstep(0.03, 0.055, vRest.z) * smoothstep(1.335, 1.31, y)) : smoothstep(0.6, 0.85, o) * (y > 1.15 ? smoothstep(edge, edge - 0.02, x) : 1.0) * (1.0 - smoothstep(0.03, 0.07, vRest.z) * smoothstep(1.17, 1.22, y)) * smoothstep(0.2, 0.25, y) * smoothstep(1.36, 1.33, y) * smoothstep(0.3, 0.27, x);
return vec3(much, (vRest.z + mix(${FLANK.body.toFixed(3)}, ${FLANK.arm.toFixed(3)}, arm)) / ${SHEET.wide.toFixed(3)}, 1.0 - (y - 0.741 * slide(n)) / ${SHEET.high.toFixed(3)}); }
// view 0 the front, 1 the back, 2 his outside: tint, tension, belly in metres, how gathered
vec4 level(vec2 at, float view) { vec4 m = texture2D(now, vec2((view * 2.0 + (vRest.x > 0.0 ? 0.0 : 1.0) + clamp(at.x, 0.004, 0.996)) / 6.0, at.y)); return vec4(m.xy, m.z * ${MOST.toFixed(3)}, 1.0 + m.w); }
`;
  // how the muscles, a breath and a bent elbow move the surface: for his skin, and for the cloth over it
  const swellsAlong = (out) => `{ vec2 at = onSheet(); vec4 s = texture2D(soft, at), a = level(at, 0.0), b = level(at, 1.0); vec3 o = outside(normalize(vRestN)); vec4 q = texture2D(side, o.yz), c = level(o.yz, 2.0);
transformed += ${out} * (crook(normalize(vRestN)) * ${FOLD.toFixed(3)} + even(normalize(vRestN)) + breathes(normalize(vRestN)) + mix(mix(pow(s.a, b.w) * b.z, pow(s.b, a.w) * a.z, smoothstep(-0.6, 0.6, normalize(vRestN).z)), pow(q.g, c.w) * c.z, o.x)); }`; const swells = swellsAlong(own ? 'objectNormal' : 'normalize(vRestN)');
  // the joint at risk (lesson only): a small red ball of light, side -1 or 1 or 0 for both
  const sore = { value: new T.Vector3(0, -9, 0) }, hurt = { value: 0 }, red = { value: new T.Color(COLOR.red) }, glow = makeGlow();
  const { wear } = info, f3 = (v) => `vec3(${v.map((x) => x.toFixed(4)).join(', ')})`, cloth = { value: new T.Color(COLOR.cloth) }, hairColor = { value: new T.Color(COLOR.hair) }, trim = { value: new T.Color(COLOR.band) }, head = makeFace(wear);
  const worn = { sockColor: { value: new T.Color() }, sockTop: { value: wear.sock }, ringColor: { value: new T.Color() }, ringAt: { value: new T.Vector2() }, ringWide: { value: new T.Vector2() }, stripe: { value: new T.Color() }, striped: { value: 0 } };
  { const m = meshes.skin; m.geometry.setAttribute('tone', tone); m.geometry.setAttribute('firm', firm); m.material.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { light, mapped, tint, tintWorn, now, soft, ends, side, sideRise, grain, sideGrain, bunch, bent, sits, kneels, creaseAt, creaseBack, creaseOn, air, relief, cloth, hairColor, trim, sore, hurt, red, ...glow.uniforms, ...worn, ...head.uniforms });
    const own2 = own ? ['rest', 'restN'] : ['position', 'normal'];
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nattribute float tone; attribute float firm; varying float vFirm; ${own ? 'attribute vec3 rest; attribute vec3 restN; ' : ''}varying vec3 vRest; varying vec3 vRestN; varying float vTone; uniform sampler2D now; uniform sampler2D soft; uniform sampler2D side;${crease.declare}${onBody}`)
      // a tensed belly stands out along the skin's own direction: as it is at rest where the card bends the skin after this (objectNormal has turned with the bones by then, and would turn twice)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvRest = ${own2[0]}; vRestN = ${own2[1]}; vTone = tone * 2.0 - 1.0; vFirm = firm;
${swells}`).replace('#include <skinning_vertex>', `#include <skinning_vertex>${crease.bent}`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vRest; varying vec3 vRestN; varying float vTone; varying float vFirm; float worn = 0.0; uniform float light; uniform float mapped; uniform vec3 tint; uniform vec3 tintWorn; uniform sampler2D now; uniform sampler2D soft; uniform sampler2D ends; uniform sampler2D side; uniform sampler2D sideRise; uniform sampler2D grain; uniform sampler2D sideGrain; uniform sampler2D relief; float tall = 0.0; float swell = 0.0; uniform vec3 cloth; uniform vec3 hairColor; uniform vec3 trim; uniform vec3 sore; uniform float hurt; uniform vec3 red;
uniform vec3 sockColor; uniform float sockTop; uniform vec3 ringColor; uniform vec2 ringAt; uniform vec2 ringWide; uniform vec3 stripe; uniform float striped;
float dots(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float noise(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(dots(i), dots(i + vec3(1, 0, 0)), f.x), mix(dots(i + vec3(0, 1, 0)), dots(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(dots(i + vec3(0, 0, 1)), dots(i + vec3(1, 0, 1)), f.x), mix(dots(i + vec3(0, 1, 1)), dots(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
${head.declare}${GLOW}
float spot(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float strand(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(spot(i), spot(i + vec2(1, 0)), f.x), mix(spot(i + vec2(0, 1)), spot(i + vec2(1, 1)), f.x), f.y) - 0.5; }
// a muscle's fibres at a place across and along it, metres: faint bundles, threads in them, grain in those; each only while a dot on screen is small enough to hold it
float fibres(vec2 g) { float dot1 = length(vec2(dFdx(g.x), dFdy(g.x))); if (dot1 > 0.004) return 0.0; vec4 seen = 1.0 - smoothstep(vec4(0.22), vec4(0.55), dot1 * vec4(170.0, 420.0, 900.0, 1900.0));
vec2 b = g + vec2(0.0011 * strand(g * vec2(60.0, 14.0)), 0.0); float f = dot(vec4(strand(b * vec2(190.0, 5.0)), strand(b * vec2(430.0, 11.0) + 7.0), seen.z > 0.0 ? strand(b * vec2(950.0, 28.0) + 13.0) : 0.0, seen.w > 0.0 ? strand(g * vec2(1900.0, 95.0) + 3.0) : 0.0), seen * vec4(0.45, 0.75, 0.7, 0.5)); return f > 0.0 ? 0.25 * f : 1.25 * f; } // deeper between the threads than bright on them
// one picture for the front of him and one for the back, the front's carried round his outside${onBody}
// what the muscles do here: tint, tension, belly in metres
// four looks round the spot, half a dot apart: one look alone shows the picture's dots as beads on a crest
vec4 smoothly(vec2 at) { vec2 d = vec2(${(0.7 / (SHEET.wide * SHEET.rough)).toFixed(6)}, ${(0.7 / (SHEET.high * SHEET.rough)).toFixed(6)}); return 0.25 * (texture2D(soft, at + d) + texture2D(soft, at - d) + texture2D(soft, at + vec2(d.x, -d.y)) + texture2D(soft, at + vec2(-d.x, d.y))); }
vec3 works(vec3 n) { vec2 at = onSheet(), k = sides(n); vec4 s = smoothly(at), f = level(at, 0.0), b = level(at, 1.0);
vec2 got = max(f.xy * s.r * vec2(0.25 + 0.75 * s.b, 1.0) * k.x, b.xy * s.g * vec2(0.25 + 0.75 * s.a, 1.0) * k.y);
vec3 o = outside(n); vec4 q = texture2D(side, o.yz), c = level(o.yz, 2.0);
return mix(vec3(got, mix(pow(max(s.a, 0.001), b.w) * b.z, pow(max(s.b, 0.001), f.w) * f.z, smoothstep(-0.6, 0.6, n.z))), vec3(c.xy * q.r * vec2(0.25 + 0.75 * q.g, 1.0), pow(max(q.g, 0.001), c.w) * c.z), o.x); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
// what he wears is a color on his skin: how far inside the shorts' waist and leg edges, and the socks', in metres
vec3 at = vec3(abs(vRest.x), vRest.yz); float low = ${wear.waist.toFixed(4)} - ${wear.slope.toFixed(3)} * (at.z - 0.02) - at.y, over = dot(at - ${f3(wear.hem.at)}, ${f3(wear.hem.up)}), near = at.x < 0.26 ? 1.0 : 0.0;
float shorts = smoothstep(-0.0012, 0.0012, low) * smoothstep(-0.0012, 0.0012, over) * near, edge = (1.0 - smoothstep(0.0, 0.0045, min(abs(over), abs(low)))) * near, belt = shorts * (1.0 - smoothstep(0.029, 0.031, low)), sock = 1.0 - smoothstep(sockTop - 0.001, sockTop + 0.001, at.y); worn = max(shorts, sock);
vec3 rn = normalize(vRestN), doing = works(rn); vec4 rise = texture2D(relief, vec2(abs(vRest.x) / ${SHEET.wide.toFixed(3)}, 1.0 - vRest.y / ${SHEET.high.toFixed(3)})); float face = smoothstep(-0.35, 0.35, rn.z + 0.4 * max(vRest.x > 0.0 ? rn.x : -rn.x, 0.0)); vec3 lat = outside(rn); vec4 flank = texture2D(side, lat.yz), flankRise = texture2D(sideRise, vec2(lat.y, lat.z - 0.741 * slide(rn) / ${SHEET.high.toFixed(3)})); float stands = mix(mix(rise.g, rise.r, face), flankRise.r, lat.x); stands = mix(stands, 0.45, smoothstep(0.375, 0.41, at.x) * smoothstep(0.75, 0.1, abs(rn.z))); // the forearm's edge has no picture of its own: one seen from the front would smear into grooves
stands = mix(mix(stands, 0.5, 0.9), stands, vFirm); // an untrained man's muscles hardly show their edges
float fold = max(crook(rn), hollow(rn)); stands = mix(stands, mix(stands, 0.6, 0.65), (vRest.x > 0.0 ? bent.x : bent.y) * smoothstep(0.225, 0.26, at.x) * smoothstep(1.17, 1.21, at.y)); stands = mix(stands, max(stands, 0.6), fold); // the creases of a straight elbow open as it bends
 vec4 run = texture2D(grain, onSheet()); float fibre = mix(face > 0.5 ? fibres(run.xy) : fibres(run.zw), fibres(texture2D(sideGrain, lat.yz).xy), step(0.5, lat.x)) * abs(2.0 * smoothstep(0.35, 0.65, lat.x) - 1.0); tall = stands; swell = doing.z * (1.0 + 0.3 * doing.y);
// effort draws him sharper: deeper grooves and the threads of the fibres
vec4 body4 = texture2D(soft, onSheet()); float full = smoothstep(0.08, 0.5, mix(mix(body4.a, body4.b, face), flank.g, lat.x)); // as the work grows his shape comes first, then the fibres rise from the middle of the belly outward, as shape under the lamp (effort.js); on a map the tone deepens too
fibre *= 1.0 - 0.5 * smoothstep(0.25, 0.21, at.x) * smoothstep(1.2, 1.26, at.y) * face; // the chest is wide and close under the skin: its threads are fainter
float taut = smoothstep(0.0, 0.6, doing.y), core = mix(mix(body4.a, body4.b, face), flank.g, lat.x), rise2 = smoothstep(0.2 + 0.35 * (1.0 - core), 0.55 + 0.35 * (1.0 - core), doing.y), threads = fibre * full * (1.0 - worn) * mix(0.12, 1.0, rise2 * smoothstep(0.02, 0.2, doing.x)), shows = smoothstep(0.02, 0.2, doing.x); vec4 end4 = texture2D(ends, onSheet()); float ridge = mix(mix(end4.g, end4.r, face), flank.b, lat.x); ridge *= ridge; float seamed = mix(mix(end4.a, end4.b, face), flank.a, lat.x) * smoothstep(0.15, 0.9, taut); tall = tall * (1.0 + mix(0.2, 0.35, shows) * taut) + threads * 0.06 - 0.08 * seamed + 0.22 * ridge * taut * shows; tall *= 1.0 - 0.5 * near * smoothstep(0.0, 0.025, min(low, over)); // cloth lies over the grooves
// in the armpit the lamp's own shadow is dark enough, so his own shade is lighter there
vec3 cave = vTone < 0.0 ? mix(vec3(1.0), mix(vec3(0.56, 0.42, 0.39), vec3(0.5, 0.53, 0.62), worn), -vTone) : vec3(1.0 + 0.22 * vTone); cave = mix(cave, vec3(1.0), max(belt, 0.35 * smoothstep(0.17, 0.19, at.x) * smoothstep(1.24, 1.28, at.y))); cave = mix(cave, max(cave, vec3(0.95)), 0.8 * fold); // from here on only a map's color hears how hard a muscle works; his skin is the same at rest and at the hardest rep
cave *= mix(0.86 - 0.05 * taut * mapped, 1.04, smoothstep(0.1, 0.7, stands)); cave *= (1.0 + mix(0.12 * fibre * full * (1.0 - worn), threads, mapped) * 0.24) * (1.0 - 0.16 * seamed * shows * mapped); float w = clamp(doing.x, 0.0, 1.0) * (1.0 - belt) * light * mapped;
float seam = striped * smoothstep(0.0125, 0.0115, abs(at.z - 0.036)) * smoothstep(0.1, 0.12, at.x) * step(0.0, normalize(vRestN).x * vRest.x); vec2 ring = abs(sockTop - at.y - ringAt) - ringWide * 0.5; // a stripe down the leg of the shorts, rings round the socks
diffuseColor.rgb = mix(mix(mix(diffuseColor.rgb, mix(cloth, stripe, seam), shorts), trim, belt), mix(sockColor, ringColor, smoothstep(0.0005, -0.0005, min(ring.x, ring.y))), sock);
// real skin is never one color: warmer where blood is near, a little uneven, with pores that catch the light
float bare = 1.0 - max(worn, 0.0), blotch = noise(vRest * 26.0) * 0.6 + noise(vRest * 74.0) * 0.4 - 0.5, dot1 = length(fwidth(vRest)), fine = bare * (1.0 - smoothstep(0.0005, 0.0015, dot1)), pore = fine > 0.01 ? ((noise(vRest * 620.0) - 0.5) + 0.6 * (noise(vRest * 1400.0) - 0.5)) * fine : 0.0; diffuseColor.rgb *= mix(vec3(1.0), vec3(1.0 + 0.10 * blotch, 1.0 - 0.10 * blotch, 1.0 - 0.14 * blotch) * (1.0 + 0.05 * pore), bare); swell += pore * 0.00016; // pores only where a dot on screen is small enough to hold one, so they never crawl
diffuseColor.rgb *= cave * mix(1.0, 1.08, bare); // his body is as light as his face (tools/lifter3d/skin-page.js measures both)
// a map's working muscle: a wash under the same lamp, one hue, always a little of it and more with the work; his own shading and fibres stay under it
// like the muscle chart at a doctor's, seen through skin: many fine threads along the muscle, its ends paling into tendon. Light goes through the skin, through the
// blood and back out, so the tint is a filter over his own skin (each step takes the same share), never a coat on it: browner at the edge, deepest in the belly
float pale = mix(mix(end4.g, end4.r, face), flank.b, lat.x) * (1.0 - worn);
float pit = (1.0 - worn) * smoothstep(0.05, 0.012, distance(vec2(at.x, at.y), vec2(0.372, 1.2))) * smoothstep(-0.2, 0.4, rn.z) * (1.0 - 0.8 * (vRest.x > 0.0 ? bent.x : bent.y)); diffuseColor.rgb *= 1.0 - 0.18 * pit; // the fold of the elbow: no lamp shines in there
float depth = clamp(w * mix(1.0, 0.8, worn) * (1.0 - 0.4 * threads) * (1.0 - 0.82 * pale), 0.0, 1.0); vec3 under = max(mix(mix(tint * vec3(1.15, 1.9, 1.35), tint, core), tintWorn, worn), 0.002);
vec3 lit = mix(diffuseColor.rgb, tintWorn, min(depth * mix(1.45, 1.0, core), 0.65)); // under cloth nothing filters through: the muscle lights the cloth, over its whole shape
diffuseColor.rgb = exp(mix(log(max(diffuseColor.rgb, 0.002)), log(under), depth)); diffuseColor.rgb = mix(diffuseColor.rgb, lit, worn); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.5, 0.36, 0.27) * cave, 0.4 * pale * taut * min(w * 4.0, 1.0)) * (1.0 - 0.4 * edge * max(shorts, 0.5) * (1.0 - w));
${head.color.replaceAll('RISE_M', RISE.toFixed(4))}
float s = hurt * (1.0 - smoothstep(0.028, 0.06, distance(vec3(abs(vRest.x), vRest.yz), sore))); diffuseColor.rgb = mix(diffuseColor.rgb, red, s); ${GLOWS}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(mix(roughnessFactor, 0.74, taut * full * mapped), 0.88, worn);' + head.shine)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition), a = cross(py, normal), b = cross(normal, px); float up = tall * ${RISE.toFixed(4)} + swell, det = dot(px, a) * faceDirection; vec3 g = sign(det) * (dFdx(up) * a + dFdy(up) * b) * smoothstep(0.12, 0.5, abs(dot(normal, normalize(vViewPosition)))); normal = normalize(abs(det) * normal - g); }`)
      // the lamps' sheen is as bright on a deep color as on pale skin and would gray it, so a tinted muscle keeps only some of it
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor *= (1.0 - 0.4 * taut * full * mapped) * (1.0 - 0.9 * pit); material.specularF90 *= (1.0 - 0.4 * taut * full * mapped) * (1.0 - 0.9 * pit);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * mix(vec3(0.115, 0.066, 0.058), vec3(0.04), worn) + red * s * 0.9;' + SHINES + head.glow);
  }; }
  // the tank (tank.js): cloth on the skin's own points; while he wears it, the skin well under it isn't drawn
  let shirt = null; const all = meshes.skin.geometry.index;
  if (body.tank) {
    const cut = layers(all.array, body.tank.edge, body.pos), cloth4 = shares(body, cut.cloth), g0 = meshes.skin.geometry, rest = own ? g0.attributes.restN : g0.attributes.normal;
    const skinned = (g, material) => { const m = own ? own.layer(g, material, cloth4) : new T.SkinnedMesh(g, material); if (!own) m.bind(skeleton, new T.Matrix4()); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; return m; };
    shirt = makeTank({ pos, who: new T.BufferAttribute(cloth4.who, 4), how: new T.BufferAttribute(cloth4.how, 4, true), index: cut.cloth, skinNormal: rest, tank: body.tank, skinned, own: Boolean(own), uniforms: { now, soft, side, bunch, bent, sits, kneels, air, sore, hurt, red, ...glow.uniforms }, vertex: { declare: `uniform sampler2D now; uniform sampler2D soft; uniform sampler2D side; ${onBody}`, moved: swells } });
    shirt.left = new T.BufferAttribute(cut.skin, 1); shirt.mesh.visible = false; meshes.tank = shirt.mesh; group.add(shirt.mesh);
  }
  let share = {}, only = null, levels = {}, done = {};
  /** Which muscles work: 'quads', ['quads', 'glutes'] or { quads: 1, 'biceps-long': 0.5 }, groups or parts (muscles.js). Under 0.4 a part only braces: it tightens less. side: 'L' or 'R' when only that side works. */
  const work = (want = [], side = null) => { share = parts(want); only = side; levels = {}; };
  /** How tense parts are just now, 0..1, over what `load` says: { 'biceps-long': 0.8, core: 0.3, grip: { L: 1, R: 0 } }. {} goes back to `load`. */
  const tense = (want = {}) => { levels = {}; for (const [name, v] of Object.entries(want)) for (const p of Object.keys(parts(name))) levels[p] = v; };
  /** How much each has done this workout, 0..1 (say, sets done of sets planned): { biceps: 0.5, chest: 1 }. On a map a faint tint that stays between sets; {} clears it. */
  const worked = (want = {}) => { done = Object.keys(want).length ? parts(want) : {}; };
  let shape = null;
  /** How far each muscle group has grown, 0..1: 0 day one, 1 about three months of training: { chest: 0.4, quads: 0.3 }, the rest day one. No argument: the body as it was made. */
  const grown = (want) => {
    if (!want && !shape) return; shape ??= grower(body); const now2 = shape(want); pos.set(now2.pos); firm.array.set(now2.firm); firm.needsUpdate = true; let at = 0;
    for (const [name, count] of Object.entries(info.parts)) { const g = meshes[name].geometry, fresh = geo(at, count); at += count; const to = g.attributes[own ? 'restN' : 'normal']; to.array.set(fresh.attributes.normal.array); to.needsUpdate = true; const p2 = g.attributes[own ? 'rest' : 'position']; p2.needsUpdate = true; fresh.dispose(); }
    shirt?.fit();
  };
  /** Makes him a map: his working muscles in this hue, a name in TINTS, any color, or two (on skin, through the shorts). */
  const hueOf = (want) => { const [skin, worn2 = skin] = [TINTS[want] ?? want].flat(); tint.value.set(skin); tintWorn.value.set(worn2); mapped.value = 1; };

  // what he wears (outfits.js): colors on the skin, a headband, and shoes
  const hue = (c) => (typeof c === 'string' ? COLOR[c] : c), shod = (o) => Object.fromEntries(Object.entries(o.shoe).map(([k, c]) => [k, k === 'shape' ? c : hue(c)])), first = dress(outfit), shoe = { L: makeShoe(info, 1, shod(first)), R: makeShoe(info, -1, shod(first)) };
  const dressed = (want) => { const o = dress(want), { socks } = o; for (const s of SIDES) shoe[s].wear(shod(o)); cloth.value.set(hue(o.shorts)); trim.value.set(hue(o.waist)); worn.striped.value = o.stripe === null ? 0 : 1; worn.stripe.value.set(hue(o.stripe ?? 0)); worn.sockColor.value.set(hue(socks.color)); worn.sockTop.value = socks.high ?? wear.sock; worn.ringColor.value.set(hue(socks.ring ?? socks.color)); [worn.ringAt, worn.ringWide].forEach((v, k) => v.value.set(...[0, 1].map((n) => (socks.rings[n] ?? [9, 0])[k]))); meshes.band.visible = band || o.headband !== null; meshes.band.material.color.set(hue(o.headband ?? 'band')); if (shirt) { shirt.mesh.visible = Boolean(o.top); meshes.skin.geometry.setIndex(o.top ? shirt.left : all); if (o.top) shirt.wear({ ...o.top, cloth: hue(o.top.cloth), mark: hue(o.top.mark) }); } return o; };
  dressed(outfit);
  const shoes = { L: shoe.L.group, R: shoe.R.group }, idx = Object.fromEntries(info.bones.map((b, i) => [b.name, i])); group.add(shoes.L, shoes.R);
  const v = new T.Vector3(), q = new T.Quaternion(), one = new T.Vector3(1, 1, 1);
  const pose = (solved) => {
    solved.bones.forEach((b, i) => bones[i].matrixWorld.compose(v.set(...b.p), q.set(...b.q), one)); own?.pose(solved); SIDES.forEach((s2, k) => { const c = creaseOf(solved, s2); creaseAt.value[k].set(...c.at); creaseBack.value[k].set(...c.back); creaseOn.value.setComponent(k, c.on); }); sits.value.set(...SIDES.map((s2) => seated(solved, s2))); drape.value.set(...SIDES.map((s2) => drapes(solved, s2))); kneels.value.set(...SIDES.map((s2) => smooth(25, 95, solved.off?.[s2]?.kneeBend ?? 0))); bent.value.set(...SIDES.map((s2) => smooth(50, 140, solved.off?.[s2]?.elbowBend ?? 0))); bunch.value.set(...SIDES.map((s2) => 0.005 + 0.02 * shortness(body.rig, solved, s2).biceps)); effort(body.rig, solved, { share, side: only, load: load.value, levels, worked: done }, levelsNow); if (moment) { moment.paint(levelsNow); now.value.needsUpdate = true; }
    for (const s of SIDES) { const b = solved.bones[idx[`foot.${s}`]]; shoes[s].position.set(...b.p); shoes[s].quaternion.set(...b.q); shoe[s].bend(b.q, solved.bones[idx[`lowerleg02.${s}`]].q); }
  };
  /** What a shader on the body calls the skin's place at rest, and what it must declare first (the skin's own shader already has). */
  const atRest = own ? { name: 'rest', declare: (part) => (part === 'skin' ? '' : 'attribute vec3 rest;') } : { name: 'position', declare: () => '' };
  /** What another skin on these bones needs to move as this one does (film-man.js): the muscles that swell, the breath, the creases, and the colors he wears. */
  const flesh = { skeleton, pos, tank: body.tank, wearsTank: () => Boolean(shirt?.mesh.visible), uniforms: { now, soft, side, bunch, bent, sits, drape, kneels, creaseAt, creaseBack, creaseOn, air, cloth, trim, sore, hurt, red, ...glow.uniforms, ...worn }, declare: `uniform sampler2D now; uniform sampler2D soft; uniform sampler2D side;${crease.declare}${onBody}`, moved: swellsAlong('normalize(vRestN)'), bent: crease.bent, wear };
  return { flesh, group, meshes, pose, wear: dressed, air, load, light, work, tense, worked, grown, tint: hueOf, atRest, sore, hurt, glow: glow.set, material: meshes.skin.material };
}
