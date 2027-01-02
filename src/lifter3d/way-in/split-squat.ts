/**
 * Getting into the split squat from one knee, on its own, before any rep: he steps back, kneels between the dumbbells, takes both, and stands up on feet that are
 * already where the lift wants them. Then once down to the lift's own bottom, so it shows that they were.
 *
 * The lift (../lifts/split-squat.ts) owns the feet and both ends of the rep. The kneel is its bottom let straight down until the back knee is on the floor, so
 * whoever kneels like this and stands up is in the lift's own stance. Nothing here changes the lift. No page and no three.js: tests run it as it is.
 *
 *   const way = kneelIn(body, lift)
 *   way.at(sec) -> { solved, bells: { L, R }: { at, axis }, k: how far down the rep (null before it), step: the step he is in, u: 0..1 of it }
 *   way.moment(step, u, { empty, breath }) -> the same for one moment of one step, with empty hands too (lesson.ts)
 *   way.steps -> [{ id, from, to }], way.total, way.kneel: him solved on his knee, way.rest: where the dumbbells wait
 */
import { solve, sign, SIDES } from '../rig.ts';
import { lerp, slerp, len, add, sub, mul, unit, mix, clamp, smooth } from '../maths.ts';
import { capped } from '../lifts/move.ts';
import { skinOf } from '../lifts/skin.ts';
import { through, hump, glide, trunk, riding } from '../lifts/family-squats.ts';
import { hipsAt, flat, onBall, legTo, ramp } from '../lifts/kit.ts';
import { STANCE } from '../lifts/split-squat.ts';
import { SLOTS } from '../dial-stack.ts';

/** Degrees his back heel is up with the knee on the floor: a little more than at the bottom of the rep, or the shin on its way down folds the ankle too far. */
const HEEL = 62;
/** How far his knee's skin gives on the floor, metres. */
const GIVE = 0.004;
/** The dumbbells wait beside his back knee: the middle of each handle along the floor and out from the middle line, metres. Its height is the widest plate's. */
export const WAIT = { x: 0.36, out: 0.325, y: SLOTS[0].r };
/** Down to the handles: he sits back toward his back heel and leans, so the arms stay long and the back stays flat. */
const REACH = { x: 0.62, lean: 32.5, round: 7, heel: 68, blades: { back: -10, up: -8 } };
/** Seconds a step takes. */
export const TIMES: [string, number][] = [['stand', 0.6], ['kneel', 2.7], ['knelt', 1.5], ['reach', 1.2], ['take', 0.35], ['tall', 1.2], ['ready', 0.4], ['up', 1.8], ['top', 0.7], ['down', 2.1], ['low', 1.5]];

/** The middle of a hand on a handle sits this far from the handle's own middle (lifts/where.ts whereIs). */
const OFF = 0.011;
const FINGERS = /^finger/;
/** Hips on the way back and down: over the front foot, then between the feet. */
const BACKWARD = (y) => through([[0, [0.015, 0.931]], [0.3, [0.045, 0.915]], [0.6, [0.18, 0.745]], [1, [STANCE.low[0], y]]]);

export function kneelIn(body, lift) {
  const { rig } = body, knee = skinOf(body, /^(lowerleg0|upperleg02|knee)\S*R$/, { every: 1 });
  const nearHand = (s, k) => { const p = lift.pose(k, { push: 0, breath: 1 }).arms[s]; return p; };
  /** One moment as targets. hip: the hip joint; back: his back foot { x, heel, up }; reach 0..1 each hand on its handle on the floor. */
  const pose = ({ hip, lean, low = 1, high = -1, look = 0.4, turned = -4, back, bend = 1, reach = 0, sit = 0, wrists = null, breath = 1 }) => {
    const t = trunk(lean, { low, high, look, turn: turned, breath }), arms: Loose = {};
    for (const s of SIDES) {
      const h = nearHand(s, 0), w = wrists?.[s];
      arms[s] = !reach || !w ? h : { ...h, wrist: (S, a) => { const hang = h.wrist(S, a), to = sub(lerp(hang, w, reach), S), far = Math.max(len(sub(hang, S)), len(sub(w, S)) * Number(reach === 1)); return add(S, mul(unit(to), Math.min(len(to), far))); }, pole: (S, a) => lerp(h.pole(S, a), [0.02, 0, sign(s) * 0.05], reach), handle: unit(lerp(unit(h.handle), [1, 0, 0], reach)) };
    }
    const foot = onBall('R', back.x, STANCE.wide, back.heel, { toes: 3, height: back.up ?? 0 });
    return { hips: hipsAt(hip, t.pelvis), ...t, blades: { back: mix(riding(breath).back, REACH.blades.back, sit), up: mix(riding(breath).up, REACH.blades.up, sit) }, arms, legs: { L: legTo('L', flat('L', 0, STANCE.front, 6), { apart: 0.02 }), R: { ...foot, pole: lerp([-1, 0.35, -0.02], [-1, -0.6, -0.06], bend) } } };
  };
  /** Solved, with the hand anywhere between open and closed on a handle. */
  const him = (p, shut = 1) => {
    const make = (curl) => { const arms = Object.fromEntries(SIDES.map((s) => [s, { ...p.arms[s], curl }])), s = solve(rig, { ...p, arms }); return s; };
    const closed = make(1); let s = closed;
    if (shut < 1) { const open = make(0.3); s = { ...closed, bones: closed.bones.map((b, i) => (FINGERS.test(rig.bones[i].name) ? { p: lerp(open.bones[i].p, b.p, shut), q: slerp(open.bones[i].q, b.q, shut) } : b)) }; }
    return { ...capped(rig, s), feet: { L: p.legs.L.foot, R: p.legs.R.foot } };
  };
  const onFloor = { x: STANCE.back, heel: HEEL };
  /** On his knee, sat back v of the way to reach the handles; y: how high the hip joint is. */
  const sitting = (v, y) => ({ hip: [mix(STANCE.low[0], REACH.x, v), y], sit: v, lean: mix(14, REACH.lean, v), low: mix(1, 1 - REACH.round, v), high: mix(-1, -1 + REACH.round, v), look: mix(0.4, 0.75, v), turned: mix(-4, 0, v), back: { ...onFloor, heel: mix(onFloor.heel, REACH.heel, v) } });
  /** How high that is when the knee's skin is on the floor. */
  const kneeling = (v) => {
    let [a, b] = [0.2, 0.54]; const lowest = (y) => Math.min(...knee.at(solve(rig, pose(sitting(v, y)))).map((p) => p[1]));
    for (let i = 0; i < 16; i++) { const m = (a + b) / 2; if (lowest(m) < -GIVE) a = m; else b = m; } return b;
  };
  const down = through(Array.from({ length: 9 }, (_, i) => [i / 8, kneeling(i / 8)])), low = down(0), sat = (v) => sitting(v, down(v)), knelt = sat(0);
  const drop = STANCE.low[1] - low, back = BACKWARD(low);
  const rest = Object.fromEntries(SIDES.map((s) => [s, { at: [WAIT.x, WAIT.y, sign(s) * WAIT.out], axis: [1, 0, 0] }]));
  // where the wrists go for the hands to be round the handles: found by trying, as a hand's own hold decides it
  const wrists = Object.fromEntries(SIDES.map((s) => [s, add(rest[s].at, [0, 0.1, 0])]));
  for (let i = 0; i < 12; i++) { const s = him(pose({ ...sat(1), reach: 1, wrists })); for (const d of SIDES) wrists[d] = add(wrists[d], sub(sub(rest[d].at, mul(rest[d].axis, OFF)), s.grip[d].at)); }

  const LOWER = ramp(1.2, 1.05), RISE = ramp(1.6, 1.4), steps = []; let t0 = 0; for (const [id, sec] of TIMES) { steps.push({ id, from: t0, to: t0 + sec }); t0 += sec; }
  const STEPS = {
    stand: () => ({ ...going(0), shut: 0 }),
    kneel: (u) => ({ ...going(glide(u) * 0.35 + 0.65 * smooth(0, 1, u)), shut: 0 }),
    knelt: () => ({ ...knelt, shut: 0 }),
    reach: (u) => ({ ...sat(glide(u)), reach: glide(clamp(u * 1.02)), wrists, shut: 0 }),
    take: (u) => ({ ...sat(1), reach: 1, wrists, shut: smooth(0, 0.85, u), held: smooth(0, 0.85, u) }), // the handle turns the last few degrees into his palm as it closes
    tall: (u) => ({ ...sat(1 - glide(u)), reach: 1 - glide(u), wrists, shut: 1, held: true }),
    ready: () => ({ ...knelt, shut: 1, held: true }),
    up: (u) => ({ k: 1 - RISE(clamp((u - 0.06) / 0.94)), drop: 1 - glide(clamp(u / 0.55)), push: hump(u) * 0.7, shut: 1, held: true }),
    top: () => ({ k: 0, shut: 1, held: true }),
    down: (u) => ({ k: LOWER(u), shut: 1, held: true }),
    low: () => ({ k: 1, shut: 1, held: true }),
    settle: (u) => ({ k: 1, drop: glide(u), shut: 1, held: true }), // not in the film: out of the bottom the way he came in, the back knee let down to the floor
  };
  /** Standing (0) to kneeling (1): the front foot never moves, the back one goes to its place on its ball, and only then does the knee come down. */
  function going(v) {
    const air = clamp((v - 0.1) / 0.66), go = glide(air), heel = v < 0.1 ? mix(0, 26, smooth(0, 0.1, v)) : mix(26, onFloor.heel, smooth(0, 0.9, air));
    return { hip: back(v), lean: through([[0, 2], [0.5, 15], [1, 14]])(v), turned: -4 * smooth(0.1, 0.8, v), low: 1, high: -1, look: 0.4, bend: smooth(0.15, 0.7, v), back: { x: mix(-0.1343, STANCE.back, go), heel, up: 0.055 * Math.sin(Math.PI * air) ** 2 } };
  }
  /**
   * One moment of one step. empty: the same move with nothing in his hands and nothing taken. breath: 1 a full chest, 0 let go, for whoever holds him still.
   * @param id a step, by its name in TIMES, or 'settle' @param u 0..1 of it
   */
  const moment = (id: string, u: number, { empty = false, breath = 1 }: { empty?: boolean; breath?: number } = {}) => {
    const m = STEPS[id](u), shut = empty ? 0 : m.shut, held = empty ? 0 : +(m.held ?? 0);
    let p; if (m.k === undefined) p = pose({ ...m, breath }); else { p = lift.pose(m.k, { push: m.push ?? 0, breath }); if (m.drop) { const R = pose(knelt).legs.R, r = p.legs.R; p = { ...p, hips: add(p.hips, [0, -drop * m.drop, 0]), legs: { ...p.legs, R: { ...r, ankle: lerp(r.ankle, R.ankle, m.drop), foot: slerp(r.foot, R.foot, m.drop) } } }; } }
    const solved = him(p, shut), bells = Object.fromEntries(SIDES.map((s) => { const g = solved.grip[s], axis = unit(g.axis), hand = { at: add(g.at, mul(axis, OFF)), axis }; return [s, held === 1 ? hand : held ? { at: lerp(rest[s].at, hand.at, held), axis: unit(lerp(rest[s].axis, axis, held)) } : rest[s]]; }));
    return { solved, bells, k: m.k ?? null, step: id, u };
  };
  const at = (sec) => { const t = clamp(sec, 0, t0 - 1e-6), { id, from, to } = steps.find((s) => t < s.to); return moment(id, (t - from) / (to - from)); };
  return { lift: lift.id, at, moment, steps, total: t0, rest, drop, kneel: moment('knelt', 0).solved };
}
