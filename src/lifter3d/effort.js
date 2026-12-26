/**
 * What each muscle part does to his skin at one moment: how much of the tint it gets, how hard it is tensed, how far its
 * belly stands out and how gathered it is. Numbers only, no three.js, so a test can read them.
 */
import { clamp, between, qinv, smooth, sub, turn, unit } from './maths.js';
import { NAMES } from './muscles.js';
import { SIDES, sign } from './rig.js';

/** How far a belly stands out at full effort and fully short, metres. */
const BELLY = { chest: 0.009, delt: 0.009, biceps: 0.015, brachialis: 0.004, triceps: 0.012, brachioradialis: 0.005, grip: 0.0035, lats: 0.009, cuff: 0.003, traps: 0.006, erectors: 0.005, abs: 0.0035, obliques: 0.002, glute: 0.009, quad: 0.011, adductors: 0.003, ham: 0.009, calf: 0.01 };
const kind = (name) => name.split('-')[0];
/** How far the flesh in the bend of the elbow presses out when the arm is fully bent, metres: at least what bending the skin takes away there (a test measures it). */
export const FOLD = 0.0175;
/**
 * Bending the hip bunches the skin of the thigh: a hump on top, a dent before the waist, a sag below. What evens the outline out again at
 * full bend: [front or back, how far down the thigh at rest (0 the hip, 1 the knee), reach, metres outward].
 */
export const THIGH = [['front', 0.52, 0.34, -0.02], ['front', 0.1, 0.24, 0.018], ['back', 0.3, 0.3, -0.008]];
const hill = (x, at, reach) => 1 - smooth(0, reach, Math.abs(x - at));
/** That, in metres, at a place t down the thigh, bent 0..1. */
export const evened = (t, front, bent) => bent * THIGH.reduce((sum, [f, at, reach, out]) => sum + ((f === 'front') === front ? out * hill(t, at, reach) : 0), 0);
/** How far each hip is bent, 0..1: none up to a half squat's start, all of it at a full one. */
export const seated = (solved, s) => { const J = solved.joints[s], pelvis = solved.bones[0].q, a = turn(pelvis, [0, -1, 0]), b = unit(sub(J.knee, J.hip)); return smooth(35, 100, (Math.acos(clamp(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], -1, 1)) * 180) / Math.PI); };
/** Parts that lie mostly under another: only their edge reaches the skin, so they take less color there. */
const BELOW = { brachialis: 0.6 };
/** How deep the color is at this much work: none while he only stands, a little as the fibres show, and most of it at the hard part. Never past half: what is left is his own skin. */
export const TONE = (work) => 0.2 * smooth(0.1, 0.45, work) + 0.3 * smooth(0.4, 1, work);
/** The most color that stays in a muscle after its sets are done: always well under what a hard rep shows. */
export const STAYS = 0.11;
/** A share under this only braces: it tightens and is never tinted. */
export const TINTED = 0.4;

/** How short each kind of muscle is in this pose, 0 stretched to 1 bunched up, on one side; a part named whole goes before its kind. */
export function shortness(rig, solved, s) {
  const J = solved.joints[s], o = sign(s), chest = qinv(solved.bones[rig.at.spine01].q), hips = qinv(solved.bones[rig.at.root].q);
  const [out, up, front] = turn(chest, unit(sub(J.elbow, J.shoulder))), arm = between([out, up, front], [0, -1, 0]), bend = between(sub(J.elbow, J.shoulder), sub(J.wrist, J.elbow));
  const thigh = turn(hips, unit(sub(J.knee, J.hip))), fold = between([0, thigh[1], thigh[2]], [0, -1, 0]) * (thigh[2] < 0 ? -1 : 1), knee = between(sub(J.knee, J.hip), sub(J.ankle, J.knee));
  const toesUp = 90 - between(turn(solved.bones[rig.at[`foot.${s}`]].q, [0, 0, 1]), sub(J.knee, J.ankle));
  const flexed = clamp(bend / 125), raised = clamp(arm / 120);
  return {
    biceps: flexed, brachialis: flexed, brachioradialis: flexed, triceps: 1 - flexed, grip: 0.6,
    chest: clamp((front * 0.8 - out * o * 0.55 + 0.55) / 1.3), delt: raised, lats: clamp(1.1 - arm / 140), traps: 0.4 + 0.4 * raised,
    // an arm in front and one behind are as far from hanging: only which way it points tells the back of the shoulder from the front. In a row these two are long with the arm down in front and full with the elbow back
    'delt-rear': 0.47 - 0.17 * front, 'traps-middle': 0.55 - 0.17 * front, cuff: 0.5, erectors: 0.5, abs: 0.5, obliques: 0.5,
    glute: clamp(1 - fold / 110), quad: clamp(1 - knee / 125), adductors: 0.5,
    // these three cross two joints, so both count: a hinge stretches the hamstrings though the knee stays still, and the ankle is what works the calf. The slopes follow a bone model's muscle lengths over five leg lifts (the legs study of Dec 26, `myo_sim`); where they start is ours
    ham: clamp(0.35 + knee / 150 - fold / 130), 'quad-front': clamp(0.55 + fold / 200 - knee / 150), calf: clamp(0.45 - toesUp / 50 + knee / 250),
  };
}
/**
 * Four numbers a part and side, left first then right, in the order of NAMES: tint 0..1, tension 0..1, how far the belly
 * stands out in metres, and how peaked it is (1 long and flat, 2 gathered in the middle).
 *   share   { part: 0..1 } how much of the work is its own (parts() in muscles.js); side 'L' or 'R' when only one side works
 *   load    0..1 how hard the lift is just now
 *   worked  { part: 0..1 } how much it has done this workout: a faint tint that stays between sets
 *   levels  optional, over that: { part: 0..1 or { L, R } }, how tense a part is now. A part with a level and no share braces.
 */
export function effort(rig, solved, { share = {}, side = null, load = 0, levels = {}, worked = {} }, out = new Float32Array(NAMES.length * 8)) {
  SIDES.forEach((s, k) => {
    const short = shortness(rig, solved, s), works = !side || side === s;
    NAMES.forEach((name, n) => {
      const own = works ? share[name] ?? 0 : 0, told = levels[name], given = told?.[s] ?? (typeof told === 'number' ? told : null), i = (k * NAMES.length + n) * 4;
      const tense = clamp(given ?? own * (own < TINTED ? 0.5 + 0.5 * load : load)), t = kind(name), g = short[name] ?? short[t] ?? 0.5;
      out[i] = own < TINTED ? 0 : (BELOW[name] ?? 1) * own ** 1.7 * TONE(clamp(given === null ? load : given / own));
      out[i] = Math.max(out[i], (BELOW[name] ?? 1) * STAYS * clamp(worked[name] ?? 0) ** 0.7);
      out[i + 1] = tense; out[i + 2] = (BELLY[t] ?? 0) * (0.45 * tense + 0.75 * g * Math.sqrt(tense)); out[i + 3] = 1 + 0.9 * g * tense;
    });
  });
  return out;
}
