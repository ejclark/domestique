/**
 * Getting onto the bench for a press, on its own, before any rep: the dumbbells lie on the floor beside his feet, he folds down to them with a flat back, takes both and
 * stands up, sits, stands them on his thighs, rolls back while one knee and then the other kicks its dumbbell to the shoulder, sets both feet down, and presses up. It is
 * how coaches teach it: pick both up from the floor, sit with their ends on your thighs, kick them to your shoulders, lie back (Muscle & Strength, dumbbell bench press;
 * University of Sussex Sport, dumbbell bench press sheet).
 *
 * The lift (../lifts/db-bench.ts) owns the feet, where his hips are and both ends of the rep; this ends in its first moment. No page and no three.js: tests run it.
 *
 *   const way = lieBack(body, lift)
 *   way.at(sec) / way.moment(step, u) -> { solved, bells: { L, R }: { at, axis }, k: how far down the rep (null before it), step, u }
 *   way.steps -> [{ id, from, to }], way.total
 */
import { steady } from '../hinge.ts';
import { solve, sign, SIDES, facing } from '../rig.ts';
import { lerp, slerp, turn, len, add, sub, mul, unit, mix, rad, clamp, smooth } from '../maths.ts';
import { capped } from '../lifts/move.ts';
import { skinOf, gap } from '../lifts/skin.ts';
import { through, glide, hangs } from '../lifts/family-squats.ts';
import { BODY, flat, legTo } from '../lifts/kit.ts';
import { BENCH } from '../bench.ts';
import { DIAL } from '../dial-stack.ts';

/** Seconds a step takes. */
export const TIMES: [string, number][] = [['empty', 0.5], ['reach', 1.7], ['take', 0.35], ['lift', 1.6], ['stand', 0.4], ['sit', 1.7], ['load', 1.5], ['set', 0.5], ['back', 3.2], ['feet', 1.3], ['ready', 0.4], ['press', 1.6], ['top', 0.6]];
/** Seconds of the way down, after the last rep: the weights to his chest, then the knees up under them and he sits up with them on his thighs. The first is as long as the coach's own first line. */
export const DOWN = [1.5, 3.6];
/** Where his ankles are while he sits at the end of the seat, along the bench and out from the middle; and his hips' middle there. */
const SIT = { x: -0.45, out: 0.17, hips: -0.05 };
/** A dumbbell stands on the thigh this far from hip to knee; over the bone by the thigh's own flesh. */
const ON = { u: 0.62, up: 0.092 + DIAL.half };
/** The middle of a hand on a handle sits this far from the handle's own middle (lifts/where.ts whereIs). */
const OFF = 0.011;
/** A dumbbell held at the shoulder, from the shoulder joint: out to the side, up the trunk, out of the chest, metres. */
const RACK = [0.115, -0.07, 0.2];
/** The dumbbells wait on the floor beside his shoes: ahead of his ankles and out from the middle, metres, as high as the widest plate. */
const WAIT = { ahead: 0.14, out: 0.345, y: DIAL.r + 0.0005 };
/** Down there: his hips behind his ankles and how high, how far the trunk leans, and how much of its curve he can't help. */
const FOLD = { behind: 0.185, high: 0.573, lean: 64.5, round: 12, blades: { back: -10, up: -8 } };
/** How far the pad gives. */
const SUNK = 0.012;

export function lieBack(body, lift) {
  const { rig } = body, seat = skinOf(body, /root|pelvis|spine|shoulder|clavicle|upperleg01/, { every: 5, keep: (x, y, z) => z < 0.03 }), over = (p) => Math.abs(p[2]) < BENCH.wide / 2 - 0.01 && p[0] > -0.35 && p[0] < 0.94;
  const low = lift.pose(1, { push: 0, breath: 1 }), top = lift.pose(0, { push: 0, breath: 1 });
  /** Let down until he touches the pad. */
  const landed = (p) => { let q = p; for (let i = 0; i < 2; i++) { const d = gap(seat.at(solve(rig, q)), [0, BENCH.top, 0], [0, 1, 0], over) + SUNK; if (Math.abs(d) < 0.0004) break; q = { ...q, hips: add(q.hips, [0, -d, 0]) }; } return q; };
  // the lift settles before its rep and holds that place (move.ts once): the same here
  const LYING = landed(top).hips, kept = steady(rig, (k) => solve(rig, lift.pose(k, { push: 0, breath: 1 })));
  const arm0 = Object.fromEntries(SIDES.map((s) => [s, { ...hangs(s, { wide: 13 }) }]));
  const trunkOf = ({ pelvis, chest, head }) => ({ pelvis: facing(pelvis), chest: facing(chest), head: facing(head) });
  const stood = flat('L', SIT.x, SIT.out, 8).ankle[0];
  const legs = (o: {L?: {k?: number, land?: number}, R?: {k?: number, land?: number}, v?: number, hip?: number} = {}) => Object.fromEntries(SIDES.map((s) => {
    const { k = 0, land = 0 } = o[s] ?? {}, a = legTo(s, flat(s, SIT.x, SIT.out, 8), { up: 0.5, apart: 0.14 }), b = low.legs[s], base = { ankle: lerp(a.ankle, b.ankle, land), foot: slerp(a.foot, b.foot, land), pole: lerp(a.pole, b.pole, land) };
    if (!k) return [s, base];
    // the thigh swings up toward the chest, further the further he is back, and the shin hangs from it, out over the end of the bench at last: a foot over the seat would look as if he stood on it
    const high = rad(mix(36, 82, o.v)), knee = [o.hip - BODY.thigh * Math.cos(high), 0.5 + BODY.thigh * Math.sin(high)], shin = rad(mix(28, 52, o.v)), up = { ankle: [knee[0] - BODY.shin * Math.sin(shin), knee[1] - BODY.shin * Math.cos(shin), sign(s) * 0.18], foot: flat(s, 0, 0, 6).foot, pole: [-0.6, 1, sign(s) * 0.16] };
    return [s, { ankle: add(lerp(base.ankle, up.ankle, k), [-0.09 * Math.sin(Math.PI * k), 0, sign(s) * 0.05 * Math.sin(Math.PI * k)]), foot: slerp(base.foot, up.foot, k), pole: lerp(base.pole, up.pole, k) }];
  }));

  /** Standing (0) to both hands at the floor (1): hips back and down, the back long, the eyes on the floor ahead. */
  const folding = (v) => {
    const at = through([[0, [stood + 0.055, 0.945]], [0.5, [stood + 0.055 + FOLD.behind * 0.62, mix(0.945, FOLD.high, 0.42)]], [1, [stood + FOLD.behind, FOLD.high]]])(v), lean = through([[0, 2], [0.5, FOLD.lean * 0.62], [1, FOLD.lean]])(v), r = FOLD.round * smooth(0.3, 1, v);
    return { hips: [...at, 0], ...trunkOf({ pelvis: -(lean - r), chest: -(lean + r), head: -(lean * 0.55) }), legs: legs(), blades: { back: mix(3, FOLD.blades.back, v), up: mix(-3, FOLD.blades.up, v) }, rest: false };
  };
  /** One moment without the hands. */
  const bodyAt = {
    empty: () => folding(0), reach: (u) => folding(glide(u)), take: () => folding(1), lift: (u) => folding(1 - glide(u)),
    stand: () => ({ hips: [stood + 0.055, 0.945, 0], ...trunkOf({ pelvis: -2, chest: -2, head: -2 }), legs: legs(), rest: false }),
    sit: (u) => {
      const v = glide(u), a = [stood + 0.055, 0.945], path = through([[0, a], [0.35, [-0.25, 0.84]], [0.7, [-0.1, 0.66]], [1, [SAT.hips[0], SAT.hips[1]]]])(v), lean = through([[0, -2], [0.45, -36], [0.8, -24], [1, -3]])(v);
      return { hips: [...path, 0], ...trunkOf({ pelvis: lean * 0.85, chest: lean, head: lean * 0.5 - 1 }), legs: legs(), rest: false };
    },
    load: () => SAT, set: () => SAT,
    back: (u) => {
      const v = roll(u), kick = (from, to) => glide((u - from) / (to - from)), hip = mix(SIT.hips, LYING[0], v);
      return { hips: [hip, 0.56, 0], ...rolled(v), legs: legs({ hip, v, R: { k: kick(0.1, 0.5) }, L: { k: kick(0.42, 0.86) } }), rest: true };
    },
    feet: (u) => { const down = (from, to) => { const w = glide((u - from) / (to - from)); return { k: 1 - w, land: 1 }; }; return { hips: [LYING[0], 0.56, 0], ...rolled(1), legs: legs({ hip: LYING[0], v: 1, R: down(0, 0.72), L: down(0.28, 1) }), rest: true }; },
  };
  /** The trunk going back: it waits for the first knee, goes with it, and slows before the pad takes the head. */
  const roll = (u) => through([[0, 0], [0.12, 0.05], [0.35, 0.3], [0.55, 0.55], [0.86, 0.94], [1, 1]])(clamp(u));
  function rolled(v) {
    const p = through([[0, -3], [0.45, 38], [0.8, 74], [1, 82]])(v), c = through([[0, -3], [0.45, 34], [0.8, 76], [1, 91]])(v), h = through([[0, -4], [0.45, 20], [0.8, 66], [1, 99]])(v);
    // the last of it is the press's own way of lying, so nothing jumps when the rep takes over
    const own = smooth(0.7, 1, v), made = trunkOf({ pelvis: p, chest: c, head: h });
    return { ...Object.fromEntries(Object.entries(made).map(([k, q]) => [k, slerp(q, low[k], own)])), curve: lerp([0.08, 0.3, 0.55, 0.8, 1], low.curve ?? [0.06, 0.34, 0.62, 0.86, 1], v) };
  }
  const blades = (v) => ({ back: mix(3, low.blades.back, v), up: mix(-3, low.blades.up, v) });
  const arms = (f) => Object.fromEntries(SIDES.map((s) => [s, f(s)]));
  const SAT = landed({ hips: [SIT.hips, 0.56, 0], ...trunkOf({ pelvis: -3, chest: -3, head: -4 }), curve: [0.08, 0.3, 0.55, 0.8, 1], blades: blades(0), legs: legs(), arms: arm0 });

  const bellOf = (solved, s) => { const g = solved.grip[s], axis = unit(g.axis); return { at: add(g.at, mul(axis, OFF)), axis }; };
  /** On end on the thigh, square to it, seen from the side. */
  const onThigh = (solved, s, ends = 0) => { const j = solved.joints[s], d = sub(j.knee, j.hip), on = add(j.hip, mul(d, ON.u)), n = unit([d[1], -d[0], 0]), up = n[1] < 0 ? mul(n, -1) : n; return { at: add(on, mul(up, ON.up + ends)), axis: mul(up, -1) }; };
  /** Which way his elbows go. */
  const POLE = { hang: (s) => [0.9, -0.2, sign(s) * 0.4], thigh: (s) => [0.6, -0.8, sign(s) * 0.4] };

  /** The hands: where each dumbbell has to be, found by trying, as a hand's own hold decides where the wrist goes. */
  const held = (p, want) => {
    const wrist: Loose = {}, made = () => ({ ...p, arms: arms((s) => (want[s].own ?? { wrist: wrist[s], pole: want[s].pole, handle: want[s].axis, curl: 1, level: want[s].level ?? 1 })) });
    for (const s of SIDES) if (!want[s].own) wrist[s] = add(want[s].at, [0, 0.1, 0]);
    for (let i = 0; i < 12; i++) { const { grip } = solve(rig, made()); let far = 0; for (const s of SIDES) if (!want[s].own) { const d = sub(sub(want[s].at, mul(unit(want[s].axis), OFF)), grip[s].at); far = Math.max(far, len(d)); wrist[s] = add(wrist[s], d); } if (far < 0.0002) break; }
    return made();
  };
  const between = (a, b, u, bow = [0, 0, 0]) => ({ at: add(lerp(a.at, b.at, u), mul(bow, Math.sin(Math.PI * u))), axis: unit(lerp(a.axis, b.axis, u)), pole: lerp(a.pole, b.pole, u), level: mix(a.level ?? 1, b.level ?? 1, u) });

  /** Held at the shoulder, palm in, the dumbbell along his ribs: where the knee kicks it to. It rides on the chest, so it goes down with him. */
  const racked = (p, solved, s) => { const q = p.chest, S = solved.joints[s].shoulder, o = sign(s); return { at: add(S, turn(q, [o * RACK[0], RACK[1], RACK[2]])), axis: unit(turn(q, [0, -1, -0.12])), pole: turn(q, [o * 0.45, -0.75, -0.55]), level: 0.93 }; };
  const inHand = (p, own) => { const solved = solve(rig, { ...p, arms: own }); return Object.fromEntries(SIDES.map((s) => { const j = solved.joints[s]; return [s, { ...bellOf(solved, s), pole: sub(j.elbow, mul(add(j.shoulder, j.wrist), 0.5)), level: 0.93 }]; })); };

  const rest = Object.fromEntries(SIDES.map((s) => [s, { at: [stood - WAIT.ahead, WAIT.y, sign(s) * WAIT.out], axis: [1, 0, 0] }]));
  /** A hand on its way between hanging and its handle on the floor. */
  const toFloor = (p, u) => { const from = inHand(p, arm0), { joints } = solve(rig, { ...p, arms: arm0 });
    return Object.fromEntries(SIDES.map((s) => {
      if (u <= 0) return [s, { own: arm0[s] }]; const S = joints[s].shoulder, long = len(sub(from[s].at, S)), to = between(from[s], { ...rest[s], at: add(rest[s].at, [0, 0.003, 0]), pole: [0.3, 0.2, sign(s) * 0.4] }, u, [0, 0, sign(s) * 0.05]), v = sub(to.at, S); // a long arm all the way, and never a longer one
      return [s, { ...to, at: add(S, mul(unit(v), Math.min(len(v), long - 0.024 * smooth(0, 0.5, u)))) }];
    }));
  };
  const off: Loose = {}; // where each left its thigh: it slows down with it and stays there, so the hand's own way begins without a jerk
  const armsAt = {
    empty: (p) => toFloor(p, 0), reach: (p, u) => toFloor(p, glide(u)), take: (p) => toFloor(p, 1), lift: (p, u) => toFloor(p, 1 - glide(u)),
    stand: (p) => Object.fromEntries(SIDES.map((s) => [s, { own: arm0[s] }])),
    sit: () => Object.fromEntries(SIDES.map((s) => [s, { own: arm0[s] }])),
    load: (p, u) => { const from = inHand(p, arm0), bare = solve(rig, { ...p, arms: arm0 }); return Object.fromEntries(SIDES.map((s) => { const w = glide(clamp((u - (s === 'L' ? 0.08 : 0)) / 0.92)); return [s, between(from[s], { ...onThigh(bare, s), pole: POLE.thigh(s) }, w, [-0.05, 0.13, sign(s) * 0.1])]; })); },
    set: (p) => { const bare = solve(rig, { ...p, arms: arm0 }); return Object.fromEntries(SIDES.map((s) => [s, { ...onThigh(bare, s), pole: POLE.thigh(s) }])); },
    back: (p, u) => {
      const bare = solve(rig, { ...p, arms: arm0 });
      // each rides up on its thigh, leaves it when the knee has it moving, and is at the shoulder as the knee gets there
      return Object.fromEntries(SIDES.map((s) => { const [a, b] = s === 'R' ? [0.17, 0.56] : [0.5, 0.9], w = glide((u - a) / (b - a)), gone = (u - a) / 0.2, by = (x) => onThigh(solve(rig, landed({ ...bodyAt.back(x), blades: blades(roll(x)), arms: arm0 })), s), thrown = gone <= 0 ? onThigh(bare, s) : gone >= 1 ? (off[s] ??= by(a + 0.1)) : by(a + 0.1 * (1 - (1 - gone) ** 2)); return [s, between({ ...thrown, pole: POLE.thigh(s) }, racked(p, bare, s), w, [0, 0.03, sign(s) * 0.05])]; }));
    },
    feet: (p, u) => { const bare = solve(rig, { ...p, arms: arm0 }), end = inHand(p, low.arms); return Object.fromEntries(SIDES.map((s) => [s, between(racked(p, bare, s), end[s], glide((u - 0.1) / 0.9))])); },
  };

  /** Him with his fingers anywhere between open and closed. */
  const opened = (p, shut) => { const made = (curl) => solve(rig, { ...p, arms: Object.fromEntries(SIDES.map((s) => [s, { ...p.arms[s], curl }])) }), closed = made(1), open = made(0.3); return { ...closed, bones: closed.bones.map((b, i) => (/^finger/.test(rig.bones[i].name) ? { p: lerp(open.bones[i].p, b.p, shut), q: slerp(open.bones[i].q, b.q, shut) } : b)) }; };
  const steps = []; let t0 = 0; for (const [id, sec] of TIMES) { steps.push({ id, from: t0, to: t0 + sec }); t0 += sec; }
  const K = { ready: () => 1, press: (u) => 1 - glide(u), top: () => 0 };
  const moment = (id, u, { breath = 1 }: { breath?: number } = {}) => {
    let p, k = null;
    if (K[id]) { k = K[id](u); p = { ...kept(lift.pose(k, { push: 0, breath }), k), hips: LYING }; } else {
      const b = bodyAt[id](u), v = id === 'back' ? roll(u) : id === 'feet' ? 1 : 0; p = { blades: blades(v), ...b, arms: arm0 }; if (b.rest) p = landed(p);
      p = held(p, armsAt[id](p, u));
    }
    const shut = id === 'empty' || id === 'reach' ? 0 : id === 'take' ? smooth(0, 0.85, u) : 1, solved = capped(rig, shut < 1 ? opened(p, shut) : solve(rig, p));
    // on the floor until his fingers are round them: the handle turns the last few degrees into his palm as it closes
    const bells = Object.fromEntries(SIDES.map((s) => { const b = bellOf(solved, s); if (shut === 1) return [s, b]; const at = lerp(rest[s].at, b.at, shut), axis = unit(lerp(rest[s].axis, b.axis, shut)), { q } = solved.grip[s]; return [s, { at, axis, palm: unit(lerp([0, 0, -sign(s)], turn(q, rig[s].hand.palm), shut)) }]; }));
    return { solved: { ...solved, feet: { L: p.legs.L.foot, R: p.legs.R.foot } }, bells, k, step: id, u };
  };
  const at = (sec) => { const t = clamp(sec, 0, t0 - 1e-6), { id, from, to } = steps.find((s) => t < s.to); return moment(id, (t - from) / (to - from)); };
  /** The way back, so many seconds after the last rep: the same way the other end first (Muscle & Strength's bench press: the knees come up to the weights, and he rocks up with them). It stays sitting. */
  const from = (id) => steps.find((s) => s.id === id), down = (sec) => {
    const [chest, up] = DOWN, a = clamp(sec / chest), b = clamp((sec - chest) / up); if (b <= 0) return moment('press', 1 - a);
    return at(mix(from('feet').to - 1e-6, from('set').to - 0.01, b));
  };
  return { lift: lift.id, at, moment, steps, total: t0, rest, down };
}
