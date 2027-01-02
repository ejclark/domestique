/**
 * The back of a bent knee. Bending pulls the skin there in: at both sides, where the hamstrings' two tendons cross to the shin, it sank to half
 * its depth, a hooked notch (Eric, Dec 27: "the shape under the knee is a non normal shape"). On real legs those tendons stand out as he bends
 * and the skin between them stays a soft hollow. So the skin keeps a depth behind the joint, along the line that halves the bend.
 * Measured on seated men: 11.5 cm from the front of the knee to its back (24.29 less 19.76 in, buttock-knee less buttock-popliteal, NC State
 * Ergonomics Center's table), and at both sides the tendons of semitendinosus and biceps femoris border the hollow (StatPearls NBK532891).
 */
import { add, sub, unit, dot, smooth } from './maths.ts';

/** Metres. deep: how far behind the joint the crease lies; soft: how gently it closes; from, full: over what depth at rest that starts to hold (the sides of the knee stay as they are; side: and its front, wholly); near, far: how far up and down the leg. */
export const CREASE = { deep: 0.066, soft: 0.02, from: -0.01, full: 0.055, side: 0.012, near: 0.12, far: 0.2, bend: [25, 95] as [number, number] };

/** Where the knee is, which way its back points, and how much of the crease to hold, 0..1, for a solved pose. */
export function creaseOf(solved, side) {
  const { hip, knee, ankle } = solved.joints[side], way = add(unit(sub(hip, knee)), unit(sub(ankle, knee)));
  return { at: knee, back: Math.hypot(...way) > 1e-3 ? unit(way) : [0, 0, -1], on: smooth(...CREASE.bend, solved.off?.[side]?.kneeBend ?? 0) };
}
/** The skin's shader does this on the card; the same sum here, for the tests. rest: the point at rest, joint: the knee at rest, p: the point as bent. */
export function crease(rest, joint, p, { at, back, on }) {
  const { deep, soft, from, full, side, near, far } = CREASE, r = joint[2] - rest[2], gap = deep * smooth(from, full, r) - dot(sub(p, at), back), g = Math.min(Math.max((gap + soft) / (2 * soft), 0), 1);
  const push = (gap > soft ? gap : soft * g * g) * on * smooth(0, side, r) * smooth(far, near, Math.abs(rest[1] - joint[1]));
  return p.map((v, i) => v + back[i] * push);
}
const f = (v) => v.toFixed(4);
/** The shader's part. declare goes on top, and bent goes after the skin has followed the bones; joint: the left knee at rest. */
export const creaseCode = (joint) => ({
  declare: 'uniform vec3 creaseAt[2]; uniform vec3 creaseBack[2]; uniform vec2 creaseOn;',
  bent: `
{ int k = vRest.x > 0.0 ? 0 : 1; float r = ${f(joint[2])} - vRest.z, t = clamp((r - ${f(CREASE.from)}) / ${f(CREASE.full - CREASE.from)}, 0.0, 1.0), much = (k == 0 ? creaseOn.x : creaseOn.y) * smoothstep(0.0, ${f(CREASE.side)}, r) * (1.0 - smoothstep(${f(CREASE.near)}, ${f(CREASE.far)}, abs(vRest.y - ${f(joint[1])})));
if (much > 0.0) { vec3 back = creaseBack[k]; float gap = ${f(CREASE.deep)} * t * t * (3.0 - 2.0 * t) - dot(transformed - creaseAt[k], back), g = clamp((gap + ${f(CREASE.soft)}) / ${f(2 * CREASE.soft)}, 0.0, 1.0);
transformed += back * much * (gap > ${f(CREASE.soft)} ? gap : ${f(CREASE.soft)} * g * g);
// the skin turns with it: pressed flat against the crease, it faces the way the crease does
float squeezed = 1.0 + g * much * (${f(CREASE.deep / (CREASE.full - CREASE.from))} * 6.0 * t * (1.0 - t) - 1.0), faces = dot(objectNormal, back); vec3 turned = objectNormal + back * faces * (1.0 / max(squeezed, 0.12) - 1.0); vNormal = normalize(normalMatrix * turned); } }`,
});
