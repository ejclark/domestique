/**
 * The tank: a layer of cloth on the skin's own points, with bones of its own round the shoulders (tank-file.js shares()), so a strap stays on his trunk when the arm goes up. For every point of the
 * trunk the baked file says how far the settled cloth stands off the skin at rest and how far inside the sewn edge it is
 * (tools/lifter3d/tank/README.md: how it was cut and dropped, and how to do it again for another body).
 * Its color, knit, mark and wear are drawn in the shader from the place on the body; the room's light is never baked in.
 */
import * as T from './vendor/three.js';
import { GLOW, GLOWS, SHINES } from './glow.js';

export { layers } from './tank-file.js';

/**
 * Cloth lies over skin, even where a joint folds the two into each other: the card counts it this much nearer to the eye than it stands, metres,
 * so skin that rises over a strap doesn't tear it. Goes after the point is on the picture.
 */
export const OVER = (metres) => `
{ vec4 over1 = projectionMatrix * vec4(mvPosition.xyz * (1.0 - (${metres}) / max(length(mvPosition.xyz), 0.1)), 1.0); gl_Position.z = over1.z / over1.w * gl_Position.w; }`;

/** The slanted bars, as in the front page's mark (index.html, .ap-mark): each bar's near top corner on a picture 86 wide and 70 high. */
const BARS = [[59, 17], [45, 34], [31, 51], [17, 68]].map(([x, y]) => [x - 6, y - 14]);
const KNIT = `
uniform vec3 yarn; uniform vec3 mark; uniform vec3 wears; uniform float chalky; varying float vInside;
// one of the four bars: p on the mark's own picture, soft over one dot of the screen
float bars(vec2 p) { float s = max(fwidth(p.y), 0.001), m = 0.0; vec2 q; ${BARS.map(([x, y]) => `q = p - vec2(${x.toFixed(1)}, ${y.toFixed(1)}); q.x += q.y * 0.9167; m = max(m, smoothstep(-s, s, q.x) * smoothstep(30.0 + s, 30.0 - s, q.x) * smoothstep(-s, s, q.y) * smoothstep(12.0 + s, 12.0 - s, q.y));`).join(' ')} return m; }
float tDots(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float tNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(tDots(i), tDots(i + vec2(1, 0)), f.x), mix(tDots(i + vec2(0, 1)), tDots(i + vec2(1, 1)), f.x), f.y); }
float tRise = 0.0;`;

/**
 * Makes the cloth. The skin's own way of moving comes in, so a muscle that swells lifts the shirt over it.
 * @param {{ pos: Float32Array, who: object, how: object, index: Uint16Array, tank: {off: Float32Array, edge: Float32Array}, skinned: (g: object, m: object) => object,
 *   own: boolean, vertex: { declare: string, moved: string }, uniforms: object }} o
 */
export function makeTank({ pos, who, how, index, skinNormal, tank, skinned, own, vertex, uniforms }) {
  const n = tank.edge.length, g = new T.BufferGeometry(), at = new Float32Array(n * 3), cloth = { yarn: { value: new T.Color() }, mark: { value: new T.Color() }, wears: { value: new T.Vector3() }, chalky: { value: 0 } };
  const lay = () => { for (let i = 0; i < at.length; i++) at[i] = pos[i] + tank.off[i]; };
  lay(); g.setAttribute('position', new T.BufferAttribute(at, 3)); g.setAttribute('skinIndex', who); g.setAttribute('skinWeight', how); g.setIndex(new T.BufferAttribute(index, 1)); g.computeVertexNormals();
  g.setAttribute('atRest', new T.BufferAttribute(pos, 3)); g.setAttribute('skinN', skinNormal); g.setAttribute('inside', new T.BufferAttribute(tank.edge, 1));
  const material = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, metalness: 0, alphaToCoverage: true, side: T.DoubleSide, shadowSide: 1 }); // where a strap stands off him you look in under it; the shadow is cast by its far side (BackSide), or it speckles itself
  material.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms, cloth);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nattribute vec3 atRest; attribute vec3 skinN; attribute float inside; varying float vInside; varying vec3 vRest; varying vec3 vRestN; ${vertex.declare}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvRest = atRest; vRestN = skinN; vInside = inside; ${vertex.moved}`)
      .replace('#include <project_vertex>', `#include <project_vertex>${OVER('0.012 + 0.032 * smoothstep(1.33, 1.40, vRest.y)')}`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vRest; varying vec3 vRestN; uniform vec3 sore; uniform float hurt; uniform vec3 red; ${KNIT}${GLOW}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
float cut = clamp(vInside / max(fwidth(vInside), 0.0001) + 0.5, 0.0, 1.0); if (cut < 0.02) discard; diffuseColor.a = cut;
vec3 tn = normalize(vRestN); float ax = abs(vRest.x), dotM = length(fwidth(vRest)), low = smoothstep(0.985, 0.96, vRest.y), front = step(0.0, tn.z);
// ribs run up and down (a whole number of them, so they meet at the back; way is for clouds and folds, which must meet there too): round the trunk they are counted by the way round, over the shoulders straight across
float round_ = atan(vRest.x, vRest.z - 0.005) * 0.165, side0 = sqrt(round_ * round_ + 0.0003), way = 1.5184 - sqrt((0.5184 - side0) * (0.5184 - side0) + 0.0003) + 0.35 * vRest.x, wales = mix(round_, vRest.x * 1.1, smoothstep(1.32, 1.42, vRest.y)), see = 1.0 - smoothstep(0.0005, 0.0010, dotM), rib = (0.5 + 0.5 * sin(wales * 1963.636)) * see + 0.5 * (1.0 - see);
// nothing here is ever thinner than a dot of the screen, or it breaks up into dots; a strap is all band, too narrow for a seam at either side
float strap = smoothstep(1.375, 1.395, vRest.y), wide = max(0.0010, 0.8 * dotM), band = max(1.0 - smoothstep(0.0100 - wide, 0.0100 + wide, vInside), strap) * (1.0 - low), line = (exp(-pow((vInside - 0.0118) / wide, 2.0)) * (1.0 - low) * (1.0 - strap) + low * exp(-pow((vInside - 0.0205) / wide, 2.0))) * min(1.0, 0.0016 / wide);
rib = mix(rib, 0.62, band);
// soft folds: up and down where it hangs loose round the waist, slanting from under the arm to the chest
float hangs = smoothstep(1.24, 1.10, vRest.y) * smoothstep(0.945, 0.99, vRest.y), pulls = smoothstep(0.075, 0.14, ax) * smoothstep(1.16, 1.22, vRest.y) * smoothstep(1.36, 1.29, vRest.y), fold = hangs * tNoise(vec2(way * 34.0 + 2.0 * tNoise(vRest.xy * 9.0), vRest.y * 5.0 + 3.0)) + 0.55 * pulls * tNoise(vec2((vRest.y + 0.55 * ax) * 48.0, ax * 9.0 + 7.0 * front)); fold = fold * fold;
tRise = 0.00045 * rib + 0.0009 * band - 0.0005 * line * see + 0.0085 * fold;
float cloudy = tNoise(vec2(way * 9.0, vRest.y * 7.0)) * 0.6 + tNoise(vec2(way * 31.0, vRest.y * 23.0) + 5.0) * 0.4, thread = tNoise(vec2(wales * 900.0, vRest.y * 170.0)) * see;
diffuseColor.rgb = yarn * (0.90 + 0.16 * rib) * (1.0 - 0.34 * line) * (0.90 + 0.16 * fold) * (0.95 + 0.12 * thread);
// washed many times: paler where cloth is rubbed, on the shoulders, the chest and the sewn edges, and never evenly
float rubbed = wears.x * clamp(0.55 * (cloudy - 0.35) + 0.30 * smoothstep(1.30, 1.44, vRest.y) + 0.55 * band * tNoise(vec2(vRest.x * 90.0, vRest.y * 90.0)) + 0.18 * smoothstep(0.012, 0.0, vInside) , 0.0, 0.55); diffuseColor.rgb = mix(diffuseColor.rgb, yarn * 1.9 + 0.035, rubbed);
// the bars: small over his heart, large and nearly the cloth's own tone across the shoulder blades
float heart = front * step(0.0, vRest.x) * bars(vec2((vRest.x - 0.058) / 0.052 * 86.0, (1.338 - vRest.y) / 0.0423 * 70.0)), back = (1.0 - front) * bars(vec2((0.100 - vRest.x) / 0.200 * 86.0, (1.322 - vRest.y) / 0.163 * 70.0)), worn1 = 1.0 - 0.45 * wears.x * smoothstep(0.45, 0.75, cloudy);
diffuseColor.rgb = mix(diffuseColor.rgb, mark * (0.85 + 0.2 * rib), heart * wears.y * worn1); diffuseColor.rgb = mix(diffuseColor.rgb, mix(yarn * 2.1 + 0.012, mark, max(wears.z - 1.0, 0.0)) * (0.86 + 0.2 * rib), back * min(wears.z, 1.0) * worn1);
// chalk from a hand wiped low at his right, half way from the front to the side: three fingers slanting down and out, already half gone
vec2 wipe = vec2((round_ + 0.135) - 0.35 * (vRest.y - 1.045), vRest.y - 1.045); wipe.x += 0.004 * tNoise(vRest.xy * 60.0);
float fingers = smoothstep(0.30, 0.75, 0.5 + 0.5 * cos(wipe.x * 285.0)) * smoothstep(0.034, 0.026, abs(wipe.x)) * smoothstep(0.050, 0.012, abs(wipe.y + 9.0 * wipe.x * wipe.x)), dust = tNoise(vec2(round_ * 210.0, vRest.y * 60.0)) * 0.55 + tNoise(vec2(round_, vRest.y) * 70.0) * 0.45;
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.50, 0.50, 0.47), chalky * fingers * smoothstep(0.22, 0.70, dust) * 0.55);
float ts = hurt * (1.0 - smoothstep(0.028, 0.06, distance(vec3(ax, vRest.yz), sore))); diffuseColor.rgb = mix(diffuseColor.rgb, red, ts); ${GLOWS}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition), a = cross(py, normal), b = cross(normal, px); float det = dot(px, a) * faceDirection; vec3 g = sign(det) * (dFdx(tRise) * a + dFdy(tRise) * b) * smoothstep(0.15, 0.5, abs(dot(normal, normalize(vViewPosition))));
#if NUM_DIR_LIGHTS > 0
g *= 0.2 + 0.8 * smoothstep(0.05, 0.4, dot(normal, directionalLights[0].direction)); // where he turns from the lamp its shadow begins in steps, and a fold tipped into the light would show them
#endif
normal = normalize(abs(det) * normal - g); }`)
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor *= 0.35; material.specularF90 *= 0.35;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * 0.05 + red * ts * 0.9;' + SHINES);
  };
  const mesh = skinned(g, material); mesh.name = 'tank';
  /** He has grown (growth.js): the cloth lies on the new shape. */
  const fit = () => { lay(); const p = own ? g.attributes.rest : g.attributes.position; if (own) p.array.set(at); p.needsUpdate = true; const f = new T.BufferGeometry(); f.setAttribute('position', new T.BufferAttribute(at, 3)); f.setIndex(new T.BufferAttribute(index, 1)); f.computeVertexNormals(); const to = own ? g.attributes.restN : g.attributes.normal; to.array.set(f.attributes.normal.array); to.needsUpdate = true; f.dispose(); g.attributes.atRest.needsUpdate = true; };
  /** Its colors and how it is worn: { cloth, mark, worn 0..1, heart 0..1, back 0..2 (over 1 it takes the mark's own color), chalk 0..1 }. */
  const wear = ({ cloth: c, mark, worn = 0, heart = 0, back = 0, chalk = 0 }) => { cloth.yarn.value.set(c); cloth.mark.value.set(mark); cloth.wears.value.set(worn, heart, back); cloth.chalky.value = chalk; };
  return { mesh, wear, fit };
}
