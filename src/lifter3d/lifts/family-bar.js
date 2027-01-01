/** Lifts done hanging from a bar: two hands that never move, and a body that goes up to them. The pull-up and the chin-up share all but the way the palms face. */
import { solve, SIDES, sign, facing, planted } from '../rig.js';
import { way, hipsAt, BODY } from './kit.js';
import { mix, clamp, smooth, rad, add, sub, deg } from '../maths.js';
import { braced, early } from './family-pulls.js';

/** The middle of the bar, metres: high enough that his shoes stay clear of the floor with his knees bent. */
export const BAR = { y: 2.08, r: 0.0145 };

/** His hands round the bar: the wrists go wherever the fists are on it, found by solving him a few times. */
function holding(body, pose, half) {
  let p = pose;
  for (let n = 0; body && n < 4; n++) {
    const { grip } = solve(body.rig, p);
    p = { ...p, arms: Object.fromEntries(SIDES.map((s) => { const a = p.arms[s]; return [s, { ...a, wrist: add(a.wrist, sub([0, BAR.y, sign(s) * half], grip[s].at)) }]; })) };
  }
  return p;
}

/**
 * @param o
 *   half: each hand from the middle of the bar, metres; thumbs: 1 palms away, -1 palms toward him; elbows: how far the elbows point ahead of straight out to the side, low and high, degrees
 */
export const onBar = ({ id, half, thumbs, elbows, sourced, ours, back = 0.15, low = 1.139 }                                                                                                                                                             ) => ({
  id, starts: 'bottom', still: [],
  beat: { down: 2.2, turn: 0.3, up: 1.35, top: 0.4 },
  bench: null, kg: 0, gear: [{ kind: 'pullbar', y: BAR.y, at: () => ({ at: [0, BAR.y, 0] }) }, { kind: 'toes' }], muscles: ['back'],
  track: (s) => s.joints.neck,
  /** Hardest with the upper arms level, where his weight hangs furthest from the shoulder. */
  work: (s) => { const j = s.joints.L; return clamp(0.2 + 0.8 * Math.hypot(j.elbow[0] - j.shoulder[0], j.elbow[2] - j.shoulder[2]) / BODY.upper); },
  wrong: 'He swings his legs to get up.',
  pose(k, { push = 0, breath = 1, wrong = 0, body = null }                                                                 = {}) {
    // the shoulders come down before the elbows bend; the chest comes up to the bar, so he ends a little behind it and leaning back, and the bar passes in front of his face
    const u = mix(k, early(k), 0.12), lean = mix(1, 11, smooth(0.1, 1, u)) + braced(k, { push: -push, breath }, { give: 1.2 }) + 15 * wrong, kick = wrong;
    const pelvis = facing(lean - 5 + 10 * wrong), hip = [mix(0.035, back - 0.02, smooth(0, 1, u)) - 0.2 * kick, BAR.y - mix(low, 0.555, u) - 0.02 * kick];
    const hips = hipsAt(hip, pelvis), legs        = {}, arms        = {};
    for (const s of SIDES) {
      const thigh = rad(mix(-9, -5, k) + 62 * kick), shin = rad(mix(64, 68, k) - 46 * kick); // the thigh ahead of straight down, the shin behind it
      const knee = add([hip[0], hip[1], sign(s) * BODY.hipOut], [-Math.sin(thigh) * BODY.thigh, -Math.cos(thigh) * BODY.thigh, sign(s) * 0.015]);
      legs[s] = { ankle: add(knee, [Math.sin(shin) * BODY.shin, -Math.cos(shin) * BODY.shin, 0]), pole: [-1, 0.2, sign(s) * 0.06], foot: planted(s, 4, deg(shin) + 18) };
      const a = rad(mix(elbows[0], elbows[1], u));
      arms[s] = { wrist: [0, BAR.y - 0.085, sign(s) * half], pole: way(s, Math.sin(a), mix(-0.25, -0.9, u), Math.cos(a)), curl: 1, level: 1, cock: 0, handle: way(s, 0, 0, thumbs) };
    }
    const blades = { back: mix(-2, 14, early(k)), up: mix(24, -2, smooth(0, 0.9, u)) };
    return holding(body, { hips, pelvis, chest: facing(lean), head: facing(lean * 0.45 + mix(3, 8, k)), blades, legs, arms }, half);
  },
  camera: {},
  sourced: ['long arms at the bottom, chin level with the bar or over it at the top, no swing: ace-chin-ups (coaching)', 'shoulder blades drawn down before the pull: ace-pull-up (coaching)', ...sourced],
  ours: ['the hands stay put on the bar to the millimetre; everything else is worked out from them', 'he leans back up to 11 degrees at the top, so the bar passes in front of his face', 'knees bent about 70 degrees, shins behind him, as in a doorway', ...ours],
});
