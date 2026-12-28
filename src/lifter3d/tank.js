/**
 * The tank: a layer of cloth that shares the skin's own points and bones, so the two can't cross when he moves. For every point of the
 * trunk the baked file says how far the settled cloth stands off the skin at rest and how far inside the sewn edge it is
 * (tools/lifter3d/tank/README.md: how it was cut and dropped, and how to do it again for another body).
 * Its color, knit, mark and wear are drawn in the shader from the place on the body; the room's light is never baked in.
 */
import * as T from './vendor/three.js';

export { layers } from './tank-file.js';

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
  const material = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, metalness: 0, alphaToCoverage: true });
  material.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms, cloth);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nattribute vec3 atRest; attribute vec3 skinN; attribute float inside; varying float vInside; varying vec3 vRest; varying vec3 vRestN; ${vertex.declare}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvRest = atRest; vRestN = skinN; vInside = inside; ${vertex.moved}`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vRest; varying vec3 vRestN; uniform vec3 sore; uniform float hurt; uniform vec3 red; ${KNIT}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
float cut = clamp(vInside / max(fwidth(vInside), 0.0001) + 0.5, 0.0, 1.0); if (cut < 0.02) discard; diffuseColor.a = cut;
vec3 tn = normalize(vRestN); float ax = abs(vRest.x), dotM = length(fwidth(vRest)), low = smoothstep(0.985, 0.96, vRest.y), front = step(0.0, tn.z);
// ribs run up and down: round the trunk they are counted by the way round, over the shoulders straight across
float round_ = atan(vRest.x, vRest.z - 0.005) * 0.165, wales = mix(round_, vRest.x * 1.1, smoothstep(1.32, 1.42, vRest.y)), see = 1.0 - smoothstep(0.0007, 0.0016, dotM), rib = (0.5 + 0.5 * sin(wales * 1963.0)) * see + 0.5 * (1.0 - see);
float band = (1.0 - smoothstep(0.0098, 0.0104, vInside)) * (1.0 - low), line = exp(-pow((vInside - 0.0106) / 0.0009, 2.0)) * (1.0 - low) + low * (exp(-pow((vInside - 0.0185) / 0.0008, 2.0)) + exp(-pow((vInside - 0.0225) / 0.0008, 2.0))); line *= 1.0 - smoothstep(0.0012, 0.0045, dotM);
rib = mix(rib, 0.62, band); tRise = 0.00045 * rib + 0.0006 * band - 0.0006 * line;
float cloudy = tNoise(vec2(round_ * 9.0, vRest.y * 7.0)) * 0.6 + tNoise(vec2(round_ * 31.0, vRest.y * 23.0) + 5.0) * 0.4, thread = tNoise(vec2(wales * 900.0, vRest.y * 170.0)) * see;
diffuseColor.rgb = yarn * (0.90 + 0.16 * rib) * (1.0 - 0.28 * line) * (0.95 + 0.12 * thread);
// washed many times: paler where cloth is rubbed, on the shoulders, the chest and the sewn edges, and never evenly
float rubbed = wears.x * clamp(0.55 * (cloudy - 0.35) + 0.30 * smoothstep(1.30, 1.44, vRest.y) + 0.35 * band * tNoise(vec2(vRest.x * 160.0, vRest.y * 160.0)) + 0.18 * smoothstep(0.012, 0.0, vInside) , 0.0, 0.55); diffuseColor.rgb = mix(diffuseColor.rgb, yarn * 1.9 + 0.035, rubbed);
// the bars: small over his heart, large and nearly the cloth's own tone across the shoulder blades
float heart = front * step(0.0, vRest.x) * bars(vec2((vRest.x - 0.058) / 0.052 * 86.0, (1.338 - vRest.y) / 0.0423 * 70.0)), back = (1.0 - front) * bars(vec2((0.118 - vRest.x) / 0.236 * 86.0, (1.352 - vRest.y) / 0.192 * 70.0)), worn1 = 1.0 - 0.45 * wears.x * smoothstep(0.45, 0.75, cloudy);
diffuseColor.rgb = mix(diffuseColor.rgb, mark * (0.85 + 0.2 * rib), heart * wears.y * worn1); diffuseColor.rgb = mix(diffuseColor.rgb, mix(yarn * 2.1 + 0.012, mark, max(wears.z - 1.0, 0.0)) * (0.86 + 0.2 * rib), back * min(wears.z, 1.0) * worn1);
// chalk from a hand wiped low on his right side: four fingers, slanting down and back, already half gone
vec2 wipe = vec2((vRest.z + 0.012) + 0.45 * (vRest.y - 1.035), vRest.y - 1.035); float fingers = smoothstep(0.25, 0.8, 0.5 + 0.5 * cos(wipe.x * 300.0 + 1.4 * tNoise(vRest.yz * 40.0))) * smoothstep(0.044, 0.028, abs(wipe.x)) * smoothstep(0.055, 0.02, abs(wipe.y + 0.006 * sin(wipe.x * 90.0))), dust = tNoise(vRest.yz * vec2(330.0, 210.0)) * 0.6 + tNoise(vRest.yz * 90.0) * 0.4;
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.61, 0.57), chalky * step(vRest.x, -0.06) * smoothstep(0.35, 0.7, -tn.x) * fingers * smoothstep(0.30, 0.62, dust) * 0.62);
float ts = hurt * (1.0 - smoothstep(0.028, 0.06, distance(vec3(ax, vRest.yz), sore))); diffuseColor.rgb = mix(diffuseColor.rgb, red, ts);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition), a = cross(py, normal), b = cross(normal, px); float det = dot(px, a) * faceDirection; vec3 g = sign(det) * (dFdx(tRise) * a + dFdy(tRise) * b) * smoothstep(0.15, 0.5, abs(dot(normal, normalize(vViewPosition)))); normal = normalize(abs(det) * normal - g); }`)
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor *= 0.35; material.specularF90 *= 0.35;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * 0.05 + red * ts * 0.9;');
  };
  const mesh = skinned(g, material); mesh.name = 'tank';
  /** He has grown (growth.js): the cloth lies on the new shape. */
  const fit = () => { lay(); const p = own ? g.attributes.rest : g.attributes.position; if (own) p.array.set(at); p.needsUpdate = true; const f = new T.BufferGeometry(); f.setAttribute('position', new T.BufferAttribute(at, 3)); f.setIndex(new T.BufferAttribute(index, 1)); f.computeVertexNormals(); const to = own ? g.attributes.restN : g.attributes.normal; to.array.set(f.attributes.normal.array); to.needsUpdate = true; f.dispose(); g.attributes.atRest.needsUpdate = true; };
  /** Its colors and how it is worn: { cloth, mark, worn 0..1, heart 0..1, back 0..2 (over 1 it takes the mark's own color), chalk 0..1 }. */
  const wear = ({ cloth: c, mark, worn = 0, heart = 0, back = 0, chalk = 0 }) => { cloth.yarn.value.set(c); cloth.mark.value.set(mark); cloth.wears.value.set(worn, heart, back); cloth.chalky.value = chalk; };
  return { mesh, wear, fit };
}
