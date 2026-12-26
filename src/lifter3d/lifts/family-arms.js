/**
 * Words shared by the arm and shoulder lifts: a standing body that answers the weight, and an elbow that is a hinge.
 * An elbow only opens and shuts, so the forearm's way comes from the upper arm's: how far it hangs ahead and wide, and how it is
 * turned in its socket. The forearm's own turn (palm up, in, down) is a second, separate thing, as it is in a person.
 */
import { handle, meets } from './where.js';
import { add, sub, mul, dot, mix, rad, clamp, smooth, unit, SIDES, SOLE, BODY, facing, swung, way, limb, flat, legTo, hipsAt, hipOver, sign } from './kit.js';
import { pads, BENCH } from '../bench.js';
import { solve } from '../rig.js';

const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const square = (a, n) => sub(a, mul(n, dot(a, n)));
/** Palm turned: 0 palm up (toward the bend), 90 palms facing each other, 180 palm down. */
export const PALM = { up: 0, in: 90, down: 180 };

/**
 * An arm whose elbow is a hinge.
 * @param {string} s side
 * @param {{ ahead: number, wide: number, out?: number }} upper degrees the upper arm hangs forward of plumb and out to the side; out: turned in its socket so the forearm swings that much to the outside
 * @param {number} bend the elbow, degrees off straight
 * @param {number} palm see PALM @param {object} more passed to the rig (cock, level, curl, blade); even: 0..1 how far the wrist tips to keep the handle level
 */
export function hinged(s, { ahead = 0, wide = 0, out = 0 }, bend, palm = 0, { even = 0.6, ...more } = {}) {
  const u = unit(swung(s, ahead, wide)), a = rad(out), b = rad(bend), p = rad(palm);
  const toward = unit(square(way(s, Math.cos(a), Math.sin(rad(ahead)) * 0.5, Math.sin(a)), u)); // where the forearm goes as the elbow shuts
  const fore = add(mul(u, Math.cos(b)), mul(toward, Math.sin(b))), flex = add(mul(toward, Math.cos(b)), mul(u, -Math.sin(b)));
  let inner = cross(u, toward); if (dot(inner, way(s, 0, 0, -1)) < 0) inner = mul(inner, -1);
  const hold = add(mul(inner, Math.cos(p)), mul(flex, -Math.sin(p)));
  return limb(u, fore, { handle: [hold[0], hold[1] * (1 - even), hold[2]], ...more });
}

/**
 * Standing on both feet and answering a weight held `ahead` metres in front of the shoulders: the whole body tips back from the
 * ankles by a hair and the ribs a little more, so the middle of him and the weight stays over his feet. The eyes stay level.
 * @param {{ ahead?: number, push?: number, feet?: number, toes?: number, knee?: number, lean?: number }} o ahead: 0 none .. 1 a forearm held level
 */
export function standing({ ahead = 0, push = 0, feet = 0.115, toes = 11, knee = 13, lean = 1.2, pelvis = -2 } = {}) {
  const back = 0.55 * ahead, shin = knee * 0.42 - back, legs = {};
  for (const s of SIDES) legs[s] = legTo(s, flat(s, 0, feet, toes), { apart: 0.16 });
  const hip = hipOver([0, SOLE], shin, knee - shin, (BODY.hipOut - feet) / BODY.shin), pel = facing(pelvis + back);
  // the ribs lift a touch as he braces, and go back with the weight; the shoulders are set once and stay set, as the weight on them never changes
  return { hips: hipsAt(hip, pel), pelvis: pel, chest: facing(lean + 1.1 * ahead + 0.7 * push), head: facing(lean * 0.4 + 0.5 * ahead), blades: { back: 4, up: -6 }, legs };
}
/** How far ahead of the elbow the hand is, 0..1, for a forearm `bend` off a plumb upper arm. */
export const reachAhead = (bend) => Math.max(Math.sin(rad(bend)), 0);
/** The forearm's own weight arm on the solved body, 0..1. */
export const forearmOut = (s) => { const j = s.joints.L; return clamp(Math.hypot(j.wrist[0] - j.elbow[0], j.wrist[2] - j.elbow[2]) / 0.268); };
/**
 * How hard the biceps works in a curl, 0..1: the forearm's own weight arm on the solved body, and near the top, where that arm gets
 * short, no less than three quarters: a muscle bunched up all the way is at its weakest, so it stays hard at it (our judgment, no number for it).
 */
export const curlWork = (s) => Math.max(forearmOut(s), 0.78 * smooth(70, 120, s.off.L.elbowBend));
export { mix, clamp, smooth, rad, SIDES, sign, facing, way, swung, legTo, flat };
/**
 * An arm raised out to the side on nearly one line, the way every lateral raise goes.
 * @param {string} s side
 * @param {{ up: number, ahead?: number, bend?: number, droop?: number, thumb?: number }} o up: degrees off hanging, ahead: how far in front of
 *   straight sideways its plane is, bend: the soft elbow, droop: how far the socket turns the forearm below the elbow, thumb: degrees the thumb side is up
 * @param {object} more passed to the rig (cock, curl, blade); even: as in hinged()
 */
export function raised(s, { up, ahead = 20, bend = 14, droop = 20, thumb = 6 }, { even = 0, ...more } = {}) {
  const e = rad(up), a = rad(ahead), b = rad(bend), d = rad(droop), t = rad(thumb);
  const line = way(s, Math.sin(a), 0, Math.cos(a)), front = way(s, Math.cos(a), 0, -Math.sin(a)); // the plane's own outward and forward
  const u = add(mul(line, Math.sin(e)), [0, -Math.cos(e), 0]), low = add(mul(line, -Math.cos(e)), [0, -Math.sin(e), 0]);
  const toward = add(mul(front, Math.cos(d)), mul(low, Math.sin(d))), fore = add(mul(u, Math.cos(b)), mul(toward, Math.sin(b)));
  // the thumb leads to the front, a little up; the little finger is the other end of the handle
  const hold = square(add(mul(front, -Math.cos(t)), mul(low, Math.sin(t))), unit(fore));
  return limb(u, fore, { handle: [hold[0], hold[1] * (1 - even), hold[2]], cock: 6, ...more });
}
/**
 * What holds up a body leaning back on a set bench: his seat on the seat pad, his back on the back pad. Each contact slides him
 * along the other pad, so finding one never loses the other. sunk: how far a pad gives, metres.
 */
export function reclined(set, sunk = 0.012) {
  const P = pads(set), on = (pad) => (p) => { const a = (p[0] - pad.from[0]) * pad.along[0] + (p[1] - pad.from[1]) * pad.along[1]; return a > -0.01 && a < pad.long && Math.abs(p[2]) < BENCH.wide / 2 - 0.01; };
  return [
    { bones: /root|pelvis|spine05|upperleg01/, from: P.seat.from, up: P.seat.up, slide: P.back.along, inside: on(P.seat), sunk },
    { bones: /root|pelvis|spine|shoulder|clavicle/, from: P.back.from, up: P.back.up, slide: P.seat.along, inside: on(P.back), sunk },
  ];
}
/** Both feet flat in front of a sitter, knees over the toes. */
export const seated = (x, out = 0.2, toes = 14, apart = 0.25) => Object.fromEntries(SIDES.map((s) => [s, legTo(s, flat(s, x, out, toes), { up: 0.5, apart })]));

/** The two pairs of bends on the EZ bar (gear.js `bar`): z how far each is from its middle, tilt its slope in degrees, rise how far it stands off the bar's own line, metres. */
export const GRIPS = { outer: { z: 0.205, tilt: -21.8, rise: 0.014 }, inner: { z: 0.1275, tilt: 19.4, rise: 0.013 } };
/**
 * Both hands on one EZ bar. The upper arms go where they are told; each forearm bends in its own upright plane and leans across just
 * enough that the fist sits on its bend of the bar, so the bar stays one straight line and no hand ever slides along it.
 * @param {object} rig @param {object} pose the rest of him, without arms
 * @param {{ upper: (s: string) => number[], fore: number[], flex: number[], over?: boolean, grip?: object }} o upper: the way each upper arm
 *   points; fore: the way both forearms point seen from the side; flex: the way the fists go as the elbows shut; over: palms down (thumbs in)
 */
export function onBar(rig, pose, { upper, fore, flex, over = false, grip = GRIPS.outer, ...more }) {
  const [f, x] = [unit([fore[0], fore[1], 0]), unit([flex[0], flex[1], 0])], tip = rad(Math.abs(grip.tilt)), off = { L: 0, R: 0 }; let all;
  const arm = (s) => {
    const o = sign(s), u = unit(upper(s)), aim = o * grip.z + off[s];
    const at = (S, a) => { const elbow = add(S, mul(u, a.l1)), c = clamp((aim - elbow[2]) / a.l2, -0.6, 0.6), r = Math.sqrt(1 - c * c); return { elbow, wrist: add(elbow, [f[0] * r * a.l2, f[1] * r * a.l2, c * a.l2]) }; };
    // the thumb's end of the grip is the higher one, palms up or down: that is what the bends are for
    const handle = add([0, 0, (over ? 1 : -1) * o * Math.cos(tip)], mul(x, -Math.sin(tip)));
    return { wrist: (S, a) => at(S, a).wrist, pole: (S, a) => { const m = at(S, a), v = sub(m.elbow, mul(add(S, m.wrist), 0.5)); return Math.hypot(...v) > 1e-5 ? v : [1, 0, 0]; }, handle, curl: 1, level: 1, cock: 8, ...more };
  };
  for (let n = 0; n < 3; n++) { // the fist is a hand's length past the wrist: put it on the bar, not the wrist
    all = { ...pose, arms: { L: arm('L'), R: arm('R') } };
    const { grip: g } = solve(rig, all); for (const s of SIDES) off[s] += sign(s) * grip.z - g[s].at[2];
  }
  return { ...pose, arms: { L: arm('L'), R: arm('R') } };
}
/** That bar as a gear line: it rolls with the fists, its bends lying along the palms. */
export const ezBar = (grip = GRIPS.outer) => ({ kind: 'bar', hand: 'both', at: ({ grip: { L, R } }) => {
  const axis = unit(sub(L.at, R.at)), out = dot(L.axis, axis) < 0 ? -1 : 1, up = mul(unit(square(L.axis, axis)), out * Math.sign(grip.tilt));
  return { at: sub(mul(add(L.at, R.at), 0.5), mul(up, grip.rise)), axis, side: cross(up, axis) };
} });
/** The arms of a standing bar curl: the upper arms hang `ahead` of plumb, elbows by the ribs, forearms `bend` off straight. */
export function barCurl(rig, pose, { ahead, bend, wide = 5, over = false, ...more }) {
  const a = ahead + bend; // seen from the side
  return onBar(rig, pose, { upper: (s) => swung(s, ahead, wide), fore: swung('L', a, 0), flex: swung('L', a + 90, 0), over, ...more });
}
/** A band stood on with both feet: from each handle to the outside of its shoe, under both soles. As gear lines. x: where it crosses under the feet, out: how far apart the ankles are from the middle. */
export function underfoot({ x = -0.075, out = 0.115 } = {}) {
  const shoe = (s) => [out + 0.062, out - 0.045].map((z) => [x, 0.007, sign(s) * z]);
  return [
    ...SIDES.flatMap((s) => handle(s, shoe(s)[0])),
    { kind: 'band', at: ({ grip: { L, R } }) => ({ points: [meets(L, shoe('L')[0]), ...shoe('L'), ...shoe('R').reverse(), meets(R, shoe('R')[0])], slack: 1.6 }) },
  ];
}
