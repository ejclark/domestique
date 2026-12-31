/**
 * The film man, light enough to run live: one skin, eyes, shorts and hairs over the app's own body, on the same bones. He is made once in full
 * detail and slimmed down by script (tools/lifter3d/film-man/README.md), so the app and the films show one man.
 * The body underneath (lifter.js) stays and is not drawn: it still says where every bone is, how hard each muscle works and what he wears, so
 * all lifts, the tank, the shoes, a breath and a swelling muscle are the ones the app already has.
 */
import * as T from './vendor/three.js';
import { opened, theBody, turn } from './body.js';
import { facing, points, ribbons, unfold } from './film-man-file.js';
import { finer, fitted, lain, lieCode, overCode } from './film-man-bend.js';
import { under as hidden } from './tank-file.js';
import { OVER } from './tank.js';
import { GLOW, GLOWS, SHINES } from './glow.js';

const HERE = new URL('./man/', import.meta.url);
/** A part of him with its places in metres. */
const read = (part) => ({ ...part, P: points(part), N: facing(part) });
/** His shape, read and fitted while the pictures are still on their way. */
async function shape(got, late) { const [meta, bin] = await Promise.all([got('shape.json').then((r) => r.json()), got('shape.bin').then((r) => r.arrayBuffer()).then(opened)]); const still = async () => { await turn(); if (late()) throw new Error('nobody waits for him'); }; await still(); const him = await unfold(meta, new Uint8Array(bin), still); const body = await theBody().catch(() => null); return { ...him, fits: body && await fitted(read(him.parts.skin), read(him.parts.shorts), body, still) }; }
/** His files and how to put him on the stage (stage.js be()), or null where they are not here: then the drawn lifter stays. size: 'phone' or 'laptop'. late(): true once nobody waits for him. */
export async function loadMan(size = 'phone', base = HERE, late = () => false) {
  try {
    const at = new URL(`${size}/`, base), got = async (name, from = at) => { const r = await fetch(new URL(name, from)); if (r.ok === false) throw new Error(`${name} is not here`); return r; };
    const picture = async (name, from) => { const b = await (await got(name, from)).blob(), i = await createImageBitmap(b, { colorSpaceConversion: 'none', imageOrientation: 'flipY' }); return i; };
    const [him, color, normal, shade, iris, pores] = await Promise.all([shape(got, late), ...['color', 'normal', 'shade', 'iris'].map((n) => picture(`${n}.webp`)), picture('pores.webp', base)]);
    return { ...him, color, normal, shade, iris, pores, make: makeMan };
  } catch { return null; }
}
const SRGB = T.SRGBColorSpace;
function texture(image, { color = false, again = false } = {}) {
  const t = new T.CanvasTexture(image); t.flipY = false; t.generateMipmaps = true; t.minFilter = 1008; t.magFilter = 1006; t.anisotropy = 4; if (color) t.colorSpace = SRGB; if (again) t.wrapS = t.wrapT = 1000; if (image.data) { t.isDataTexture = true; t.unpackAlignment = 1; } t.needsUpdate = true; return t; // 1000: it repeats
}

/** Ribs of a knit, only while a dot on screen is small enough to hold one, or they would break up into waves. */
const KNIT = 'float knit(float n) { return sin(vRest.y * n) * (1.0 - smoothstep(0.4, 1.2, fwidth(vRest.y) * n)); }';

/** Light under the skin: red is lit by the broad shape and wraps round it, blue by every pore. It stands in for the one line of three.js that knows only the light on the surface. */
const UNDER = (chunk) => chunk
  .replace('vec3 irradiance = dotNL * directLight.color;', `vec3 irradiance = dotNL * directLight.color; vec3 wr = vec3(0.30, 0.11, 0.055), nl3 = vec3(dot(broadN, directLight.direction), dot(normalize(broadN + midN), directLight.direction), dot(midN, directLight.direction));
vec3 soak = clamp((nl3 + wr) / (1.0 + wr), 0.0, 1.0); soak = soak * soak * (3.0 - 2.0 * soak) * 0.35 + soak * 0.65; vec3 deep = soak * directLight.color;`)
  .replace('reflectedLight.directDiffuse += irradiance * diffuseBRDF', 'reflectedLight.directDiffuse += deep * diffuseBRDF');

/** How far his skin draws back where the tank or the shorts cover it, metres, so the cloth stays outside at every bend. */
const TUCK = 0.007, TUCK_LEG = 0.012;

/**
 * @param {object} files from loadMan() @param {object} lifter from makeBody() @param {object} body from loadBody()
 * @param {{ hairs?: number, lamps?: object[] }} [more] hairs: share of the strands; lamps: the stage's lights, for the hairs
 */
export function makeMan(files, lifter, body, { hairs = 1, lamps = [] } = {}) {
  const { head, parts } = files, { flesh } = lifter, group = new T.Group(), out = {}, wearing = { value: 0 };
  const solid = (name, material, { shadow = true, made = read(parts[name]) } = {}) => {
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(made.P, 3)); g.setAttribute('normal', new T.BufferAttribute(made.N, 4, true)); g.setIndex(new T.BufferAttribute(made.I, 1));
    g.setAttribute('skinIndex', new T.BufferAttribute(made.Q, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(made.W, 4, true)); if (made.U) g.setAttribute('uv', new T.BufferAttribute(made.U, 2, true));
    const m = new T.SkinnedMesh(g, material); m.bind(flesh.skeleton, new T.Matrix4()); m.frustumCulled = false; m.castShadow = m.receiveShadow = shadow; m.name = `man-${name}`; group.add(m); out[name] = m; return m;
  };
  const { wear } = flesh, f3 = (v) => `vec3(${v.map((x) => x.toFixed(4)).join(', ')})`;
  /** How far inside the shorts' waist and leg edges a point at rest is, metres: they hang a little lower than the ones drawn on the app's body. */
  const hung = points(parts.shorts), legs = hung.reduce((a, v, i) => (i % 3 === 1 ? Math.min(a, v) : a), 9), topAt = (there) => { let y = 0; for (let i = 0; i < hung.length; i += 3) if (there(hung[i + 2])) y = Math.max(y, hung[i + 1]); return y; }, fore = topAt((z) => z > 0.12), aft = topAt((z) => z < -0.055);
  /** How far under the shorts' own top edge, metres: at his back it hangs lower than the drawn shorts' did, and a strip of his skin there had the cloth's color. */
  const COVERED = `float covered = ${(aft - 0.003).toFixed(4)} + ${((fore - aft) / 0.19).toFixed(4)} * (at.z + 0.06) - at.y;`, INSIDE = `vec3 at = vec3(abs(vRest.x), vRest.yz); float low = ${wear.waist.toFixed(4)} - ${wear.slope.toFixed(3)} * (at.z - 0.02) - at.y, over = at.y - ${(legs + 0.018).toFixed(4)};`;
  /** Every part of him moves as the skin of the app's body does there: what swells, breathes and creases. */
  const moves = (sh, more = '', tucked = '') => {
    Object.assign(sh.uniforms, flesh.uniforms);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vRest; varying vec3 vRestN; ${flesh.declare}${more}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvRest = position; vRestN = normal.xyz;${tucked}\n${flesh.moved}`).replace('#include <skinning_vertex>', `#include <skinning_vertex>${flesh.bent}`);
  };

  const shade = { value: texture(files.shade) }, pores = { value: texture(files.pores, { again: true }) };
  const skin = new T.MeshStandardMaterial({ map: texture(files.color, { color: true }), normalMap: texture(files.normal), roughness: 1 });
  skin.onBeforeCompile = (sh) => {
    moves(sh, ' attribute float grow; attribute float under; varying float vGrow; uniform float wearing;', ` vGrow = grow; ${INSIDE} transformed -= vRestN * (${TUCK} * wearing * smoothstep(0.002, 0.014, under) + ${TUCK_LEG} * smoothstep(0.0, 0.012, min(low, over)) * step(at.x, 0.26));`); Object.assign(sh.uniforms, { shadeMap: shade, poreMap: pores, wearing });
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest; varying vec3 vRestN; varying float vGrow; uniform sampler2D shadeMap; uniform sampler2D poreMap; uniform vec3 cloth; uniform vec3 sockColor; uniform float sockTop; uniform vec3 sore; uniform float hurt; uniform vec3 red; vec3 broadN; vec3 midN; float open1;\n' + KNIT + GLOW)
      .replace('#include <color_fragment>', `#include <color_fragment>
{ diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11))), diffuseColor.rgb, 0.72) * 1.3; // the app's picture keeps every color as strong as it is, where a film's lets bright ones pale
${INSIDE} ${COVERED}
diffuseColor.rgb = mix(diffuseColor.rgb, cloth, smoothstep(0.0, 0.004, min(covered, over)) * step(at.x, 0.26)); // under the shorts his skin has their color, so a fold that bends too far never shows him through
diffuseColor.rgb = mix(diffuseColor.rgb, sockColor * (0.9 + 0.1 * knit(2600.0)), 1.0 - smoothstep(sockTop - 0.001, sockTop + 0.001, vRest.y));
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.05, 0.027, 0.014), smoothstep(0.05, 0.9, vGrow) * 0.82);
diffuseColor.rgb = mix(diffuseColor.rgb, red, hurt * (1.0 - smoothstep(0.028, 0.06, distance(at, sore)))); ${GLOWS} }`)
      .replace('#include <roughnessmap_fragment>', 'vec2 sr = texture2D(shadeMap, vMapUv).rg; open1 = sr.r; float roughnessFactor = clamp(sr.g * 0.9 + (texture2D(poreMap, vMapUv * 5.0).x - 0.5) * 0.25, 0.3, 1.0);')
      .replace('#include <normal_fragment_maps>', `vec3 mapN = texture2D(normalMap, vNormalMapUv).xyz * 2.0 - 1.0, mapB = texture2D(normalMap, vNormalMapUv, 2.5).xyz * 2.0 - 1.0; vec2 pore = texture2D(poreMap, vNormalMapUv * 34.0).xy * 2.0 - 1.0;
broadN = normalize(tbn * vec3(mapB.xy * 1.4, mapB.z)); midN = normalize(tbn * vec3(mapN.xy * 1.5 + pore * 0.12, mapN.z)); normal = normalize(tbn * vec3(mapN.xy * 1.5 + pore, mapN.z));`)
      .replace('#include <lights_physical_pars_fragment>', () => UNDER(T.ShaderChunk.lights_physical_pars_fragment)).replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor *= 0.75;')
      .replace('#include <aomap_fragment>', 'vec3 ao3 = pow(vec3(open1), vec3(0.62, 0.95, 1.1)); reflectedLight.indirectDiffuse *= ao3; reflectedLight.directDiffuse *= mix(vec3(1.0), ao3, 0.55); reflectedLight.indirectSpecular *= open1 * open1; reflectedLight.directSpecular *= smoothstep(0.1, 0.7, open1);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += red * hurt * (1.0 - smoothstep(0.028, 0.06, distance(vec3(abs(vRest.x), vRest.yz), sore))) * 0.9;' + SHINES);
  };
  const whole = files.fits?.skin ?? finer(read(parts.skin), body), near = whole.A;
  solid('skin', skin, { made: whole });
  const many = near.length, g = out.skin.geometry, at = g.attributes.position.array, asMade = at.slice();
  { const n4 = g.attributes.normal.array, grow = new Uint8Array(many), under = new Float32Array(many); for (let i = 0; i < many; i++) { grow[i] = Math.max(n4[i * 4 + 3], 0) * 2; under[i] = flesh.tank ? flesh.tank.edge[near[i]] : -1; } g.setAttribute('grow', new T.BufferAttribute(grow, 1, true)); g.setAttribute('under', new T.BufferAttribute(under, 1)); }
  // while he wears the tank, the skin well under it isn't drawn: the same line as on the app's own body (tank-file.js)
  const all = g.index, left = flesh.tank ? new T.BufferAttribute(all.array.filter((_, i, a) => { const t = i - (i % 3); return [0, 1, 2].some((k) => { const v = near[a[t + k]]; return flesh.tank.edge[v] <= hidden(body.pos, v); }); }), 1) : all;

  const sewn = read(parts.shorts), top = sewn.P, laid = files.fits?.laid ?? lain(sewn, whole), waist = top.reduce((a, v, i) => (i % 3 === 1 ? Math.max(a, v) : a), 0);
  const shorts = new T.MeshStandardMaterial({ roughness: 0.92, side: T.DoubleSide });
  shorts.onBeforeCompile = (sh) => {
    // he sits, squats or lies: the cloth lies down on his thigh. What swells or turns under it moves the cloth as it moves his skin there, not each fold its own way
    moves(sh, ' attribute vec3 onSkin; attribute vec3 skinWay; attribute float mayLie; uniform vec2 drape;', ' vRest = onSkin; vRestN = skinWay;');
    sh.vertexShader = sh.vertexShader.replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
${lieCode} objectNormal = normalize(mix(objectNormal, skinWay, 0.6 * lie));`)
      .replace('#include <skinning_vertex>', `transformed += (onSkin + skinWay * ${overCode} - position) * lie; vRest = position;\n#include <skinning_vertex>`)
      .replace('#include <project_vertex>', `#include <project_vertex>${OVER('0.012 * smoothstep(0.95, 0.80, vRest.y)')}`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest; uniform vec3 cloth; uniform vec3 trim; uniform vec3 stripe; uniform float striped; varying vec3 vRestN;\n' + KNIT + GLOW).replace('#include <color_fragment>', `#include <color_fragment>
{ float band = smoothstep(${(waist - 0.036).toFixed(4)}, ${(waist - 0.034).toFixed(4)}, vRest.y), seam = smoothstep(0.0012, 0.0004, abs(vRest.y - 0.672)), line = striped * smoothstep(0.0125, 0.0115, abs(vRest.z - 0.036)) * smoothstep(0.1, 0.12, abs(vRest.x));
diffuseColor.rgb = mix(mix(cloth, stripe, line), trim * (0.85 + 0.15 * knit(3500.0)), band) * (1.0 - 0.45 * seam); ${GLOWS} }`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${SHINES}`);
  };
  solid('shorts', shorts, { made: { ...sewn, Q: laid.Q, W: laid.W } }); for (const [name, a, wide] of [['onSkin', laid.at, 3], ['skinWay', laid.out, 3], ['mayLie', laid.lies, 1]]) out.shorts.geometry.setAttribute(name, new T.BufferAttribute(a, wide));
  solid('white', new T.MeshStandardMaterial({ color: 0x8d7f77, roughness: 0.3 })); solid('iris', new T.MeshStandardMaterial({ map: texture(files.iris, { color: true }), color: 0x9a9a9a, roughness: 0.6 }), { shadow: false });
  solid('dome', new T.MeshStandardMaterial({ color: 0x000000, roughness: 0.04, transparent: true, opacity: 0.06, depthWrite: false }), { shadow: false }).renderOrder = 2;

  // hairs: flat ribbons that turn to the camera. Each point knows how much light reaches it from every side through all the other hairs.
  const suns = lamps.filter((l) => l.isDirectionalLight), round = lamps.find((l) => l.isHemisphereLight), n = Math.max(suns.length, 1);
  const hu = { sunD: { value: Array.from({ length: n }, () => new T.Vector3(0, 1, 0)) }, sunC: { value: Array.from({ length: n }, () => new T.Color(0)) }, sky: { value: new T.Color(0) }, ground: { value: new T.Color(0) }, head: { value: new T.Matrix4() }, eye: { value: new T.Vector3() }, dot1: { value: 0.0004 } };
  {
    const r = ribbons(parts.hair, hairs), h = new T.BufferGeometry(); h.setIndex(new T.BufferAttribute(r.I, 1));
    for (const [name, a, wide, unit] of [['position', r.P, 3, false], ['along', r.T, 4, true], ['wide', r.R, 1, false], ['tint', r.C, 4, true], ['open4', r.S, 4, true]]) h.setAttribute(name, new T.BufferAttribute(a, wide, unit));
    const m = new T.MeshBasicMaterial({ side: T.DoubleSide }); // its program is all our own: only the frame round it is three.js's
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, hu);
      sh.vertexShader = `attribute vec4 along; attribute float wide; attribute vec4 tint; attribute vec4 open4; uniform mat4 head; uniform vec3 eye; uniform float dot1; varying vec3 vT; varying vec3 vP; varying vec3 vC; varying vec4 vO;
void main() { vec3 p = (head * vec4(position, 1.0)).xyz, t = normalize(mat3(head) * along.xyz), v = eye - p; float far1 = length(v); v /= far1;
// never thinner than a third of a dot, or it would flicker: far away fewer strands are drawn instead, each by its own lot
float aw = max(abs(wide), dot1 * far1 * 0.32); p += normalize(cross(t, v)) * sign(wide) * aw * step(along.w, abs(wide) / aw * 1.02);
vT = t; vP = p; vC = tint.rgb * tint.rgb; vO = vec4(open4.x, mat3(head) * open4.yzw); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`;
      sh.fragmentShader = `#include <common>
uniform vec3 sunD[${n}]; uniform vec3 sunC[${n}]; uniform vec3 sky; uniform vec3 ground; uniform vec3 eye; varying vec3 vT; varying vec3 vP; varying vec3 vC; varying vec4 vO;
void main() { vec3 v = normalize(eye - vP), t = normalize(vT), c = vec3(0.0); float a = dot(t, v), sv = sqrt(max(0.0, 1.0 - a * a));
for (int i = 0; i < ${n}; i++) { vec3 l = sunD[i]; float tl = dot(t, l), s1 = sqrt(max(0.0, 1.0 - tl * tl)), through = pow(clamp(vO.x + dot(vO.yzw, l), 0.0, 1.0), 1.35);
 float r1 = pow(clamp(s1 * sv - (tl + 0.09) * a, 0.0, 1.0), 60.0), r2 = pow(clamp(s1 * sv - (tl - 0.12) * a, 0.0, 1.0), 14.0), back = pow(clamp(dot(-v, l), 0.0, 1.0), 3.0);
 c += sunC[i] * through * (vC * (0.62 * s1 + 0.54 * r2 + 0.5 * back * s1) + vec3(0.016) * r1 * s1); }
float up = 0.5 + 0.5 * clamp(vO.z / max(vO.x, 0.05), -1.0, 1.0); c += vC * mix(ground, sky, up) * clamp(vO.x, 0.0, 1.0) * 1.15; gl_FragColor = vec4(c, 1.0);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;
    };
    const mesh = new T.Mesh(h, m); mesh.frustumCulled = false; mesh.name = 'man-hair'; group.add(mesh); out.hair = mesh;
  }
  lifter.meshes.skin.visible = false;
  const origin = body.info.bones[head].head, back = new T.Matrix4().makeTranslation(...origin.map((v) => -v));
  /** After the body underneath has been posed: the hairs go with the head, and the skin draws back under a tank. */
  const pose = () => { hu.head.value.copy(flesh.skeleton.bones[head].matrixWorld).multiply(back); const tank = flesh.wearsTank(); wearing.value = tank ? 1 : 0; const shown = tank ? left : all; if (g.index !== shown) g.setIndex(shown); };
  /** For the camera and the lamps as they are now. high: how many dots the picture is high. */
  const look = (cam, high) => {
    hu.eye.value.copy(cam.position); hu.dot1.value = (2 * Math.tan((cam.fov * Math.PI) / 360)) / high;
    suns.forEach((l, i) => { hu.sunD.value[i].copy(l.position).sub(l.target.position).normalize(); hu.sunC.value[i].copy(l.color).multiplyScalar(l.intensity / Math.PI); });
    if (round) { hu.sky.value.copy(round.color).multiplyScalar(round.intensity / Math.PI); hu.ground.value.copy(round.groundColor).multiplyScalar(round.intensity / Math.PI); }
  };
  /** He has grown (growth.js): his skin moves as far out as the body underneath did there. */
  const grown = () => { for (let i = 0; i < many; i++) for (let k = 0; k < 3; k++) at[i * 3 + k] = asMade[i * 3 + k] + flesh.pos[near[i] * 3 + k] - body.pos[near[i] * 3 + k]; g.attributes.position.needsUpdate = true; };
  /** He goes, and the drawn one stands there again. */
  const off = () => { group.removeFromParent(); lifter.meshes.skin.visible = true; for (const m of Object.values(out)) { m.geometry.dispose(); m.material.map?.dispose(); m.material.normalMap?.dispose(); m.material.dispose(); } shade.value.dispose(); pores.value.dispose(); };
  return { group, parts: out, pose, look, grown, off };
}
