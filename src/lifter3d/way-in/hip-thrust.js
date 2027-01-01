/**
 * Getting into the hip thrust with empty hands, on its own, before any rep: he sits on the bench's long edge, walks his feet out and slides down until that edge
 * is under his shoulder blades. From there it is the lift's own: hips up, and down. The way out is the same slide back up onto the bench.
 *
 * The lift (../lifts/db-hip-thrust.ts) owns the feet, the place of his back on the edge and both ends of the rep; the slide ends in its own first moment. All of it
 * is written facing -x with the bench behind him, as the lift is, and turned across the bench last. No page and no three.js: tests run it as it is.
 *
 *   const way = slideIn(body, lift); way.moment(step, u, { breath }) -> { solved, bells: null, k, step, u }; way.names: the steps
 */
import { solve, reach, SIDES, sign, facing } from '../rig.js';
import { lerp, slerp, turn, mix, clamp, smooth, add, sub, unit } from '../maths.js';
import { capped } from '../lifts/move.js';
import { skinOf } from '../lifts/skin.js';
import { layHand, EDGE } from '../lifts/family-hinges.js';
import { legTo, flat, spin } from '../lifts/kit.js';
import { through, glide } from '../lifts/family-squats.js';

/** His ankles while he sits: near enough to the bench to sit back onto it, far enough for bent knees. And how wide, the lift's own. */
const NEAR = EDGE[0] - 0.3, WIDE = 0.14;
/** Where he sits: the middle of the hips behind the edge, and how far they stand over the pad (his own flesh, pressed). */
const SEAT = { x: 0.0, lean: -6 };
/** The heels of his hands on the pad beside him, from the edge back and from the middle out. */
const HANDS = { x: 0.06, out: 0.33 };

export function slideIn(body, lift) {
  const { rig } = body, start = lift.pose(0, { push: 0, breath: 1, body }), feetAt = start.legs.L.ankle[0], seatSkin = skinOf(body, /root|upperleg01|spine05|pelvis/, { every: 2 }), backSkin = skinOf(body, /spine|root|shoulder01|clavicle|upperleg01/, { every: 2, keep: (x, y, z) => z < 0.02 });
  const facings = ({ lean, bow = 0, look = 0 }) => ({ pelvis: facing(lean - bow / 2), chest: facing(lean + bow / 2), head: facing(lean - look) });
  const legs = (xL, xR, upL = 0, upR = 0, knees = 0) => ({ L: legTo('L', lifted(flat('L', xL, WIDE, 10), upL), { ahead: 0.6, up: 1, apart: mix(0.05, 0.14, knees) }), R: legTo('R', lifted(flat('R', xR, WIDE, 12), upR), { ahead: 0.6, up: 1, apart: mix(0.05, 0.14, knees) }) });
  const lifted = (f, up) => ({ ...f, ankle: add(f.ankle, [0, up, 0]) });
  /** An arm hanging at his side, a hand on the pad beside him, a hand on the front of his hip bone: each an open hand, so one goes over into another. */
  const hang = (s, S) => { const o = sign(s); return { wrist: add(S, [-0.02, -0.5, o * 0.05]), pole: [1, 0, o * 0.3], hand: { point: [0, -1, 0], palm: [0, 0, -o] } }; };
  const onPad = (s, S) => { const o = sign(s); return layHand(rig, s, S, [EDGE[0] + HANDS.x - 0.06, EDGE[1], o * HANDS.out], [-0.8, 0, o * 0.6], [0, -1, 0], [1, 0.2, o * 0.5], { most: 80 }); };
  const onHip = (s, S, hips, q) => { const o = sign(s), W = (v) => turn(q, v); return layHand(rig, s, S, add(hips, W([o * 0.115, 0.03, 0.118])), W([-o * 0.1, -1, 0.05]), W([0, 0, -1]), W([o * 1, -0.1, -0.6]), { most: 40 }); };
  /** From one into another: on its way the hand hangs straight on from the forearm, as a hand does that holds on to nothing. */
  const joined = (s, S, a, b, u) => {
    if (u <= 0) return a; if (u >= 1) return b;
    const wrist = lerp(a.wrist, b.wrist, u), pole = lerp(a.pole, b.pole, u), { arm } = rig[s], E = reach(S, wrist, pole, arm.l1, arm.l2), free = 4 * u * (1 - u) * 0.6;
    return { wrist, pole, hand: { point: unit(lerp(unit(lerp(unit(a.hand.point), unit(b.hand.point), u)), unit(sub(E.end, E.mid)), free)), palm: unit(lerp(unit(a.hand.palm), unit(b.hand.palm), u)) } };
  };
  const made = (p, arm) => {
    const bare = solve(rig, { ...p, arms: Object.fromEntries(SIDES.map((s) => [s, { wrist: (S) => add(S, [0, -0.5, 0]), pole: [1, 0, 0], curl: 0.2 }])) });
    return { ...p, arms: Object.fromEntries(SIDES.map((s) => [s, { ...arm(s, bare.joints[s].shoulder, p.hips, p.pelvis), curl: 0.22, handle: null }])) };
  };
  const stands = () => ({ hips: [NEAR + 0.055, 0.945, 0], ...facings({ lean: -2 }), blades: { back: 2, up: -1 }, legs: legs(NEAR, NEAR) });
  /** How high his hips are, sat on the pad at x, leaning so. */
  const seatY = (x, lean) => { const p = { hips: [x, 1, 0], ...facings({ lean }), blades: { back: 0, up: 0 }, legs: legs(NEAR, NEAR), arms: hanging }; return 1 + EDGE[1] - lowOver(solve(rig, p)) - 0.03; };
  const hanging = Object.fromEntries(SIDES.map((s) => [s, { wrist: (S) => add(S, [0, -0.5, sign(s) * 0.05]), pole: [1, 0, 0], curl: 0.2 }]));
  const lowOver = (s) => Math.min(...seatSkin.at(s).filter((q) => q[0] > EDGE[0]).map((q) => q[1]));
  const sat = [SEAT.x, seatY(SEAT.x, SEAT.lean)];
  // down the edge: how far forward his hips have to be, at a height and a lean, for his back to just touch the pad's front edge
  const off = (y, lean, bow) => {
    let [a, b] = [-0.75, 0.05]; // clear, through it
    for (let i = 0; i < 14; i++) { const x = (a + b) / 2, s = solve(rig, { hips: [x, y, 0], ...facings({ lean, bow }), blades: { back: 2, up: 0 }, legs: legs(feetAt, feetAt), arms: hanging }); if (backSkin.at(s).some((q) => q[1] < EDGE[1] - 0.012 && q[1] > EDGE[1] - 0.06 && q[0] > EDGE[0] + 0.006)) b = x; else a = x; }
    return a;
  };
  const end = start.hips, endLean = 47, DOWN = through(Array.from({ length: 7 }, (_, i) => { const v = i / 6, y = mix(sat[1] - 0.09, end[1], v), lean = mix(12, endLean, v); return [v, i === 6 ? [end[0], y] : [Math.min(off(y, lean, 0), -0.2), y]]; }));
  const trunkOf = (v) => ({ lean: mix(SEAT.lean, endLean, v), look: mix(0, 27, v) });
  const STEPS = {
    stand: () => made(stands(), hang),
    // back and down onto the edge, hands reaching for the pad
    sit: (u) => { const v = glide(u), a = stands(), path = through([[0, [a.hips[0], a.hips[1]]], [0.35, [-0.22, 0.83]], [0.7, [-0.05, 0.64]], [1, sat]])(v), lean = through([[0, -2], [0.45, -38], [0.8, -26], [1, SEAT.lean]])(v), p = { hips: [path[0], path[1], 0], ...facings({ lean, look: lean * 0.45 }), blades: { back: 2, up: 0 }, legs: legs(NEAR, NEAR) }; return made(p, (s, S) => joined(s, S, hang(s, S), onPad(s, S), smooth(0.35, 0.95, u))); },
    // to the edge and off it, one foot out after the other, the arms letting him down
    slide: (u) => {
      const go = glide(u), scoot = smooth(0, 0.32, go), v = clamp((go - 0.32) / 0.68), [x, y] = go < 0.32 ? lerp([...sat, 0], [...DOWN(0), 0], scoot) : DOWN(v), t = trunkOf(go < 0.32 ? mix(0, (12 - SEAT.lean) / (endLean - SEAT.lean), scoot) : mix((12 - SEAT.lean) / (endLean - SEAT.lean), 1, v));
      const step = (from, to) => { const w = clamp((u - from) / (to - from)); return [mix(NEAR, feetAt, glide(w)), 0.05 * Math.sin(Math.PI * w) ** 2]; }, [xL, uL] = step(0.02, 0.3), [xR, uR] = step(0.24, 0.5);
      const p = { hips: [x, y, 0], ...facings({ lean: t.lean, look: t.look }), blades: { back: mix(2, 6, v), up: mix(0, -3, v) }, legs: legs(xL, xR, uL, uR, smooth(0.3, 0.9, u)) };
      return made(blended(p, smooth(0.8, 1, go)), (s, S, hips, q) => joined(s, S, onPad(s, S), onHip(s, S, hips, q), smooth(0.345, 0.76, u)));
    },
    low: () => inLift(0),
    up: (u) => inLift(glide(u), Math.sin(Math.PI * u) * 0.7),
    top: () => inLift(1),
    down: (u) => inLift(1 - glide(u)),
  };
  /** The last of the slide goes over into the lift's own first moment. */
  function blended(p, w) { if (w <= 0) return p; const b = start; return { ...p, hips: lerp(p.hips, b.hips, w), pelvis: slerp(p.pelvis, b.pelvis, w), chest: slerp(p.chest, b.chest, w), head: slerp(p.head, b.head, w), blades: { back: mix(p.blades.back, b.blades.back, w), up: mix(p.blades.up, b.blades.up, w) }, legs: Object.fromEntries(SIDES.map((s) => [s, { ...b.legs[s], ankle: lerp(p.legs[s].ankle, b.legs[s].ankle, w) }])) }; }
  let air = 1;
  function inLift(k, push = 0) { const p = lift.pose(k, { push, breath: air, body }); return made({ ...p, arms: undefined }, (s, S, hips, q) => onHip(s, S, hips, q)); }
  const K = { low: () => 0, up: glide, top: () => 1, down: (u) => 1 - glide(u) };
  const moment = (id, u, { breath = 1, local = false }                                       = {}) => {
    air = breath; const p = STEPS[id](u), q = local || !lift.turned ? p : spin(p, lift.turned.by, lift.turned.at), solved = capped(rig, solve(rig, q));
    return { solved: { ...solved, feet: { L: q.legs.L.foot, R: q.legs.R.foot } }, bells: null, k: K[id]?.(u) ?? null, step: id, u };
  };
  return { lift: lift.id, moment, names: Object.keys(STEPS) };
}
