/**
 * The muscle a gentle move pulls, lit on him: one soft area along the muscle's own line, on skin, shorts and tank alike, for as long as the camera is close
 * (../strength/between.js; Eric, Dec 31: "the camera pushes in and that muscle lights up"). His own shading stays under it. Only these moves use it: on a lift he keeps
 * one skin (ADR 0096), and red and green still mean form, so this is the violet the day's muscles already have (tools/lifter3d/day-body.js).
 *
 * A place is where the muscle lies on him at rest (muscles.js has the same metres): `path` four points from one end to the other, on his left, `wide` its half width.
 */
import * as T from './vendor/three.js';

export const HUE = 0x9b6cff;
/** One set of numbers for every material on him. */
export function makeGlow() {
  const uniforms = { litPath: { value: [0, 1, 2, 3].map(() => new T.Vector3()) }, litWide: { value: 0.05 }, lit: { value: 0 }, litHue: { value: new T.Color(HUE) } };
  /** @param {{path: number[][], wide: number}|null} place @param {number} much 0..1 @param {'L'|'R'} side */
  const set = (place, much = 0, side = 'L') => { uniforms.lit.value = place ? much : 0; if (!place) return; place.path.forEach(([x, y, z], i) => uniforms.litPath.value[i].set(side === 'L' ? x : -x, y, z)); uniforms.litWide.value = place.wide; };
  return { uniforms, set };
}
/** For a fragment shader that has vRest: how lit this place is, 0..1. Thinner and paler toward both ends, fine threads along it, no hard edge anywhere. */
export const GLOW = `
uniform vec3 litPath[4]; uniform float litWide; uniform float lit; uniform vec3 litHue;
float litHere() {
  if (lit < 0.004) return 0.0; float best = 9.0, along = 0.0, over = 0.0;
  for (int i = 0; i < 3; i++) { vec3 a = litPath[i], b = litPath[i + 1] - a, p = vRest - a; float h = clamp(dot(p, b) / dot(b, b), 0.0, 1.0), d = length(p - b * h); if (d < best) { best = d; along = (float(i) + h) / 3.0; over = dot(p - b * h, normalize(cross(b, vRestN))); } }
  float belly = 0.28 + 0.72 * sin(3.1416 * clamp(along, 0.0, 1.0)), at = best / (litWide * belly), fine = 1.0 - smoothstep(0.0006, 0.0025, fwidth(over));
  float threads = 1.0 - 0.22 * fine * (0.5 + 0.5 * sin(over * 760.0 / belly + 2.0 * sin(along * 9.0))) - 0.12 * fine * (0.5 + 0.5 * sin(over * 1730.0 / belly));
  return lit * smoothstep(1.0, 0.25, at) * smoothstep(0.0, 0.16, along) * smoothstep(1.0, 0.84, along) * threads;
}`;
/** What it does to the color there, and the little light it gives of its own. */
export const GLOWS = 'float litNow = litHere(); diffuseColor.rgb = mix(diffuseColor.rgb, litHue * (0.35 + 0.9 * dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11))), 0.72 * litNow);', SHINES = 'totalEmissiveRadiance += litHue * 0.3 * litHere();';
