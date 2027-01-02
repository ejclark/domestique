#!/usr/bin/env node
/**
 * Tries every lift on a few hundred slightly different people and reps and says which ones break. No AI: seeded, so a seed always repeats.
 *   node tools/lifter3d/lifts/chaos.mts [--seeds 200] [--lift curl] [--show 17] [--json]
 * A failure counts only when the lift as written passes that same check. Sizes of the changes: RANGES below, all our own judgment of
 * what differs between people and reps. A rep is never tried deeper than written, since its file says nothing about that;
 * one-knee-on-the-bench lifts are not tried on longer or shorter limbs, since there he would set the whole of himself anew.
 */
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import { add, sub, mul, dot, len, unit, turn, qmul, about, mix, clamp, between } from '../../../src/lifter3d/maths.ts';
import { SIDES, sign } from '../../../src/lifter3d/rig.ts';
import { BENCH, BACK_NOTCHES, pads } from '../../../src/lifter3d/bench.ts';
import { loadLifts, LIFTS, FILES } from '../../../src/lifter3d/lifts/index.ts';
import { perform, settleOn } from '../../../src/lifter3d/lifts/move.ts';
import { liftClock } from '../../../src/lifter3d/lifts/kit.ts';
import { whereIs } from '../../../src/lifter3d/lifts/where.ts';
import { skinOf } from '../../../src/lifter3d/lifts/skin.ts';
import { readJoints, overLimit, WRIST } from '../limits.ts';
import { body, solid, tipping, passing } from './measure.mts';

/** What is varied: how much either way, and in what. */
export const RANGES = {
  arms: [0.05, 'share longer arms'], legs: [0.05, 'share longer legs'],
  grip: [0.03, 'm wider, each hand'], stance: [0.04, 'm wider, each foot'], toes: [8, 'degrees toes further out'],
  depth: [0.15, 'share of the way left out (only minus counts)'], notch: [1, 'back pad notches steeper'],
  down: [0.3, 'share slower lowering'], up: [0.3, 'share slower lifting'],
  lean: [2, 'degrees trunk tipped back'], twist: [2, 'degrees trunk turned left'], sway: [1.5, 'degrees trunk sways midway'],
  blade: [3, 'degrees blades further back'], hips: [0.01, 'm hips further back'],
  ahead: [0.01, 'm hands further back'], high: [0.01, 'm hands higher'], elbow: [6, 'degrees elbows turned out'], cock: [5, 'degrees wrists further back'],
};
const NAMES = Object.keys(RANGES), KS = Array.from({ length: 17 }, (_, i) => i / 16), HOLDS = ['bell', 'bar', 'band', 'towel'];
/** Repeatable random numbers 0..1 from a seed. */
function dice(seed) { let a = (seed * 0x9e3779b1) >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
/** The changes of a seed, each -1..1 of its range; about two in five are left alone. */
export function draw(seed) { const r = dice(seed + 1), v: Loose = {}; for (let i = 0; i < 5; i++) r(); for (const n of NAMES) { const on = r() < 0.6, x = r() * 2 - 1; if (on) v[n] = n === 'depth' ? -Math.abs(x) : n === 'notch' ? Math.round(x) : x; } return v; }
const said = (v) => Object.entries<number>(v).filter(([, x]) => x).map(([n, x]) => `${n} ${x > 0 ? '+' : ''}${(x * RANGES[n][0]).toFixed(RANGES[n][0] < 1 ? 3 : 1)}`).join(', ');

/** Him with longer or shorter arms and legs: every bone and point of skin moves out along its limb, hands and feet keep their size. */
const people = new Map();
function person(arms, legs) {
  const [a, l] = [arms, legs].map((v) => Math.round(v * 100) / 100), key = `${a} ${l}`; if (people.has(key)) return people.get(key);
  if (a === 1 && l === 1) { people.set(key, body); return body; }
  const { rig, info } = body, seg = Object.fromEntries(SIDES.flatMap((s) => ([['arm', a, 'upperarm01', 'lowerarm01', 'wrist'], ['leg', l, 'upperleg01', 'lowerleg01', 'foot']] as const).map(([n, by, ...at]) => { const [p, q, r] = at.map((b) => rig.head(`${b}.${s}`)); return [n + s, [[p, q], [q, r]].map(([x, y]) => ({ from: x, way: unit(sub(y, x)), long: len(sub(y, x)), more: by - 1 }))]; })));
  const limbOf = (n) => (/^(upperarm|lowerarm|elbow|wrist|finger)/.test(n) ? `arm${n.at(-1)}` : /^(upperleg|lowerleg|knee|foot|toe)/.test(n) ? `leg${n.at(-1)}` : null);
  const out = (n, p) => { const g = seg[limbOf(n)]; return g ? g.reduce((q, { from, way, long, more }) => add(q, mul(way, more * clamp(dot(sub(p, from), way), 0, long))), p) : p; };
  const bones = info.bones.map((b) => ({ ...b, head: out(b.name, b.head), tail: b.tail && out(b.name, b.tail) })), pos = new Float32Array(body.pos);
  for (let i = 0; i < info.points; i++) { const n = info.bones[body.who[i * 4]].name; if (limbOf(n)) pos.set(out(n, [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]]), i * 3); }
  const own = (s) => ({ ...rig[s], arm: { ...rig[s].arm, l1: rig[s].arm.l1 * a, l2: rig[s].arm.l2 * a }, leg: { ...rig[s].leg, l1: rig[s].leg.l1 * l, l2: rig[s].leg.l2 * l } });
  const made = { ...body, info: { ...info, bones }, pos, rig: { ...rig, bones, head: (n) => bones[rig.at[n]].head, L: own('L'), R: own('R') } };
  people.set(key, made); return made;
}

/** The least an ankle stands off his middle when he sets his feet closer, metres. */
const FEET = 0.09;
const each = (o, f) => Object.fromEntries(SIDES.map((s) => [s, f(o[s], s)])), Y = [0, 1, 0], flatOn = (y) => y < 0.1;
/** Where a pad's own points are, for a rest moved to another pad. */
const over = (pad) => (p) => { const v = sub(p, pad.from), a = dot(v, pad.along); return a > -0.01 && a < pad.long && Math.abs(p[2]) < BENCH.wide / 2 - 0.01; };
const same = (a, b) => len(sub(a, b)) < 1e-6;
/** The lift as this person does it this time: { lift, body, deep }, ready for perform(). null when a change can't be made to this lift. */
export function varied(lift, v) {
  const written = lift.pose(0, { push: 0, breath: 1, body }), kneels = !!lift.bench && !lift.rest && !lift.stands && SIDES.some((s) => written.legs[s].ankle[1] > 0.4 && between(turn(written.legs[s].foot, [0, 1, 0]), [0, 1, 0]) > 90); // a knee and a hand on the bench
  const lowest = Math.min(...SIDES.map((s) => written.legs[s].ankle[1])), only = SIDES.filter((s) => lift.still?.includes(`${s} foot`)), stood = !lift.stands ? [] : only.length ? only : SIDES.filter((s) => written.legs[s].ankle[1] < lowest + 0.03);
  const left0 = turn(written.pelvis, [1, 0, 0]), apart0 = unit([left0[0], 0, left0[2]]); // his left along the floor as he starts, so feet are set once
  const by = (n) => (v[n] ?? 0) * RANGES[n][0], one = person(1 + (kneels ? 0 : by('arms')), 1 + (kneels ? 0 : by('legs'))), legs = one.rig.L.leg.l1 / body.rig.L.leg.l1, arms = one.rig.L.arm.l1 / body.rig.L.arm.l1;
  const rests = typeof lift.rest === 'function' ? lift.rest(body) : lift.rest, loose = lift.stands || rests, P = lift.bench && pads(lift.bench);
  // ---- the bench a notch steeper or flatter: his trunk goes with the pad, his feet with his hips
  const onBack = rests?.find((r) => P && same(r.up, P.back.up)), onSeat = rests?.find((r) => P && same(r.up, P.seat.up)), i = P ? BACK_NOTCHES.indexOf(P.back.deg) : 0;
  const notch = onBack && P.back.deg > 0 ? BACK_NOTCHES[clamp(i + by('notch'), 1, BACK_NOTCHES.length - 1)] : P?.back.deg, bench = lift.bench && { ...lift.bench, incline: notch }, N = bench && pads(bench), tilt = P ? notch - P.back.deg : 0;
  const rest = tilt ? rests.map((r) => ({ ...r, ...(r === onBack ? { from: N.back.from, up: N.back.up, inside: over(N.back) } : {}), ...(r.slide && same(r.slide, P.back.along) ? { slide: N.back.along } : {}) })) : rests;
  const tip = about([0, 0, 1], tilt), hinge = [0, BENCH.top, 0];
  const holds = (s) => lift.gear?.some((g) => HOLDS.includes(g.kind) && (g.hand ? g.hand === s || g.hand === 'both' : g.kind === 'band' || g.kind === 'towel')) && !lift.gear.some((g) => g.kind === 'bell' && !g.hand);
  const pose = (k, more) => {
    let p = lift.pose(k, { ...more, body }); const hump = Math.sin(Math.PI * k), left = turn(p.pelvis, [1, 0, 0]), side = unit([left[0], 0, left[2]]), front = unit([side[2], 0, -side[0]]).map((x) => x); // his left, and the way he faces along the floor
    if (tilt) {
      let hips = add(turn(tip, sub(p.hips, hinge)), hinge); if (!onSeat) hips = add(hips, mul(N.back.along, (p.hips[1] - hips[1]) / N.back.along[1]));
      const step = onSeat ? 0 : hips[0] - p.hips[0], R = (q) => qmul(tip, q);
      p = { ...p, hips, pelvis: R(p.pelvis), chest: R(p.chest), head: R(p.head ?? p.chest), legs: each(p.legs, (l) => ({ ...l, ankle: add(l.ankle, [step, 0, 0]) })) };
    }
    // ---- his trunk and blades: only where something settles him again, or he stands
    if (loose) {
      const lean = by('lean') + by('sway') * hump, q = qmul(about(Y, by('twist')), about(side, -lean));
      p = { ...p, chest: qmul(q, p.chest), head: qmul(about(side, -lean * 0.3), p.head ?? p.chest), hips: add(p.hips, mul(front, -by('hips'))) };
    }
    const blades = { back: 0, up: 0, ...p.blades }; p = { ...p, blades: { ...blades, back: blades.back + by('blade') } };
    // ---- feet: wider and turned out where they stand flat; legs of another length keep their bend
    const was = p, base = p.legs[stood[0] ?? 'L'].ankle;
    const hipOf = (hips, s) => add(hips, turn(p.pelvis, [sign(s) * 0.108, -0.0069, -0.0108]));
    p = { ...p, legs: each(p.legs, (l, s) => {
      let { ankle, foot, pole } = l; const planted = (flatOn(ankle[1]) && between(turn(foot, Y), Y) < 50) || (lift.ground && stood.includes(s)), turned = about(Y, sign(s) * by('toes'));
      if (lift.stands) ankle = [base[0] + (ankle[0] - base[0]) * legs, ankle[1], ankle[2]]; else if (!planted && !kneels) ankle = add(hipOf(was.hips, s), mul(sub(ankle, hipOf(was.hips, s)), legs));
      if (planted && !kneels) { const out = dot(sub(written.legs[s].ankle, written.hips), apart0) * sign(s), room = Math.max(by('stance'), Math.min(FEET - out, 0)); ankle = add(ankle, mul(apart0, sign(s) * room)); // never one foot in the other's place
        foot = qmul(turned, foot); pole = turn(about(sub(hipOf(was.hips, s), ankle), sign(s) * by('toes')), pole); }
      return { ...l, ankle, foot, pole };
    }) };
    if (lift.stands) { // his hips go as high as keeps those legs bent as they were
      let hips = [base[0] + (p.hips[0] - base[0]) * legs, p.hips[1], p.hips[2]]; const goal = stood.map((s) => len(sub(hipOf(was.hips, s), was.legs[s].ankle)) * legs);
      for (let n = 0; n < 6; n++) hips = add(hips, [0, stood.reduce((sum, s, i2) => { const d = sub(hipOf(hips, s), p.legs[s].ankle); return sum + (goal[i2] - len(d)) * (len(d) / Math.max(d[1], 0.1)); }, 0) / stood.length, 0]);
      p = { ...p, hips };
    }
    // ---- arms: a hand that holds a weight moves; one that leans on something stays where it leans
    const d = sub(p.hips, was.hips), shift = (s) => (holds(s) ? add(add(mul(side, sign(s) * by('grip')), mul(front, -by('ahead'))), [0, by('high'), 0]) : [0, 0, 0]);
    p = { ...p, arms: each(p.arms, (a, s) => {
      const fixed = typeof a.wrist !== 'function', S1 = (S) => sub(S, d), old = body.rig[s].arm, stands = lift.stands && !fixed;
      const wrist = fixed ? add(a.wrist, shift(s)) : (S, arm) => { const w = stands ? add(S, mul(sub(a.wrist(S1(S), old), S1(S)), arms)) : a.wrist(S, arm), to = sub(add(w, shift(s)), S), most = Math.max(len(sub(w, S)), (arm.l1 + arm.l2) * 0.985); return add(S, mul(to, Math.min(1, most / len(to)))); }; // a long arm swings to the new place, it does not grow
      const out = (w) => (by('elbow') && holds(s) ? (S, arm) => { const at = typeof wrist === 'function' ? wrist(S, arm) : wrist; return turn(about(sub(at, S), sign(s) * by('elbow')), typeof w === 'function' ? w(stands ? S1(S) : S, stands ? old : arm) : w); } : typeof w === 'function' && stands ? (S) => w(S1(S), old) : w);
      return { ...a, wrist, pole: out(a.pole), ...(a.handle ? { cock: (a.cock ?? 14) + by('cock') } : {}) };
    }) };
    return p;
  };
  const b = liftClock(lift.beat).beat, beat = { ...b, down: b.down * (1 + by('down')), up: b.up * (1 + by('up')) };
  // ---- let down onto what holds him: found at three moments and drawn through, which is much quicker than at every one
  let sits = pose;
  if (rest) {
    const down = settler(one, rest, tilt), at = (k) => { const p = pose(k, { push: 0.5, breath: 1 }); return sub(down(p).pose.hips, p.hips); }, [a, m, c] = lift.once ? [at(0), null, null] : [at(0), at(0.5), at(1)];
    sits = (k, more) => { const p = pose(k, more); return { ...p, hips: add(p.hips, lift.once ? a : a.map((_, x) => a[x] * (1 - k) * (1 - 2 * k) + 4 * m[x] * k * (1 - k) + c[x] * k * (2 * k - 1))) }; };
  }
  return { lift: { ...lift, beat, bench, rest: undefined, pose: sits }, body: one, deep: 1 + Math.min(by('depth'), 0) };
}
const settled = new WeakMap();
const settler = (one, rest, tilt) => { const m = settled.get(one) ?? settled.set(one, new Map()).get(one), key = `${rest.map((r) => [...r.from, ...r.up, r.bones, r.sunk]).join()} ${tilt}`; if (!m.has(key)) m.set(key, settleOn(one, rest)); return m.get(key); };

// ---- the checks -------------------------------------------------------------------------------------------------------------
const thin = new WeakMap();
/** A thin sample of his skin, thicker where a bar must be told from in front and behind him. */
const skins = (one, every) => { const m = thin.get(one) ?? thin.set(one, {}).get(one); if (!m[every]) { const s = skinOf(one, /./, { every }); m[every] = { s, bones: s.pick.map((_, n) => s.bone(n)) }; } return m[every]; };
/** The nearest two pieces of line come to each other. */
function near(a, b, c, d) {
  const u = sub(b, a), v = sub(d, c), w = sub(a, c), A = dot(u, u), B = dot(u, v), C = dot(v, v), D = dot(u, w), E = dot(v, w), G = A * C - B * B;
  let s = G > 1e-9 ? clamp((B * E - C * D) / G) : 0; const t = clamp((B * s + E) / C); s = clamp((B * t - D) / A);
  return len(sub(add(a, mul(u, s)), add(c, mul(v, t))));
}
/** How deep his forearms go in his legs and each other, and one leg in the other, metres: limbs as round rods, thickness by eye off the skin. */
const ROD = { forearm: 0.036, thigh: 0.066, shin: 0.045 };
function limbsIn(J) {
  const rods = SIDES.flatMap((s) => [['forearm', s, J[s].elbow, J[s].wrist], ['thigh', s, mix3(J[s].hip, J[s].knee, 0.25), J[s].knee], ['shin', s, J[s].knee, J[s].ankle]]), out: Loose = {};
  rods.forEach(([a, s, p, q], i) => rods.slice(i + 1).forEach(([b, z, r, t]) => { if (a !== 'forearm' && b !== 'forearm' && s === z) return; out[`${a} into ${s === z ? 'the' : 'the other'} ${b}`] = Math.max(ROD[a] + ROD[b] - near(p, q, r, t), out[`${a} into ${s === z ? 'the' : 'the other'} ${b}`] ?? -1); }));
  return out;
}
const mix3 = (a, b, u) => a.map((x, i) => mix(x, b[i], u));

/** Everything wrong with one variation: Map of name -> { kind, by: how many times over its allowance, reads }. base: the same for the lift as written, so only what is new counts. */
export function trouble(lift, v, base?) {
  const out = new Map(), hit = (kind, name, by, reads) => { if (!(out.get(name)?.by >= by)) out.set(name, { kind, by, reads }); };
  const { lift: now, body: one, deep } = varied(lift, v), show = perform(now, one), S = KS.map((k) => solid(show.by(k * deep, 0.5), now)), J = S.map((x) => x.s.joints);
  if (S.some((x) => x.s.bones.some((b) => !Number.isFinite(b.p[0] + b.q[0])))) { hit('path', 'the pose falls apart', 99, 'no number'); return { out }; }
  const facts: { limbs: Record<string, number>, back: number, stepMost: number, way: number[], top: number, path: number } = { limbs: {}, back: 0, stepMost: 0, way: null, top: 0, path: 0 };
  S.forEach((s, i) => {
    for (const o of overLimit(readJoints(one.rig, s.world))) hit('joint', `${o.joint} ${o.way}`, o.by / 10, `${o.reads.toFixed(1)} of ${o.most}`);
    for (const d of SIDES) {
      const off = s.s.off[d], most = lift.wristMost ?? WRIST.holding; if (lift.gear?.some((g) => g.hand === d || g.hand === 'both') && off.wristBend > most) hit('joint', 'wrist bends under the weight', (off.wristBend - most) / 10, `${off.wristBend.toFixed(0)} of ${most}`);
      const miss = Math.max(off.wrist, off.ankle); if (miss > 0.01) hit('contact', `a ${off.wrist > off.ankle ? 'hand' : 'foot'} misses its mark`, miss / 0.01, `${(miss * 100).toFixed(1)} cm`);
    }
    if (lift.stands) for (const t of tipping(s, now, KS[i] * deep)) hit('balance', `tips ${t.n}`, t.by / 0.02, `${(t.by * 100).toFixed(1)} cm outside his feet`);
    for (const [n, d] of Object.entries(limbsIn(J[i]))) facts.limbs[n] = Math.max(facts.limbs[n] ?? -1, d);
  });
  for (const d of SIDES) if ((lift.still ?? ['feet']).some((w) => w === 'feet' || w === `${d} foot`)) { const slip = (f) => Math.max(...S.map((s) => len(sub(f(s), f(S[0]))))), m = Math.min(slip((s) => s.s.joints[d].ankle), slip((s) => s.limbs[d].ball)); if (m > 0.004) hit('contact', 'a foot slides', m / 0.01, `${(m * 100).toFixed(1)} cm`); }
  if (!base) for (const k of [0, 0.2, 0.4, 0.6, 0.8, 1]) passing(solid(show.by(k), now), now, k, (what, d) => { if (d > 0.012) hit('contact', what, d / 0.02, `${(d * 100).toFixed(1)} cm`); }); // the lift as written is held to the ruler's own finer look
  const { s: skin, bones } = skins(one, lift.gear?.some((g) => g.kind === 'bar') ? 6 : 17); for (const i of [0, 5, 11, 16]) passing(S[i], now, KS[i] * deep, (what, d) => { if (d > 0.016) hit('contact', what, d / 0.02, `${(d * 100).toFixed(1)} cm`); }, skin, bones);
  for (const [n, d] of Object.entries(facts.limbs)) { const more = d - Math.max(base?.facts?.limbs[n] ?? 0, 0); if (more > 0.015) hit('contact', n, more / 0.015, `${(more * 100).toFixed(1)} cm deeper`); }
  // ---- the way of the weight
  const g = (lift.gear ?? []).find((x) => ['bell', 'bar'].includes(x.kind)), hand = lift.near ?? S[0].names.near, P = S.map((s, i) => (g ? whereIs(g, s.s, KS[i] * deep).at : lift.track ? lift.track(s.s) : s.s.grip[hand].at));
  const way = sub(P[16], P[0]), dir = unit(way), steps = P.slice(1).map((p, i) => len(sub(p, P[i]))); facts.way = mul(way, 1 / deep); facts.path = steps.reduce((a, b) => a + b, 0) / deep; facts.stepMost = Math.max(...steps) / facts.path;
  let far = -Infinity; for (const p of P) { const a = dot(p, dir); far = Math.max(far, a); facts.back = Math.max(facts.back, far - a); }
  if (base?.facts) { // the lift as written fell apart: nothing to hold this one against
    const b = base.facts; if (facts.stepMost > b.stepMost * 1.8) hit('path', 'the weight jumps', facts.stepMost / b.stepMost, `${(facts.stepMost / b.stepMost).toFixed(1)} times the usual step`);
    if (facts.back > b.back + 0.015) hit('path', 'the weight goes back on itself', (facts.back - b.back) / 0.015, `${((facts.back - b.back) * 100).toFixed(1)} cm more`);
    const end = len(sub(facts.way, b.way)); if (end > 0.06 + 0.12 * b.path) hit('path', 'the weight ends somewhere else', end / 0.06, `${(end * 100).toFixed(0)} cm off`);
  }
  // no weight in a hand can be let down or turned round quicker than it falls
  const clock = liftClock(now.beat, lift.starts), n = 120, dt = clock.total / n, along = [0]; steps.forEach((d) => along.push(along.at(-1) + d));
  const at = (k) => { const x = clamp(k) * 16, i = Math.min(Math.floor(x), 15), t = x - i, [a, b, c, d] = [along[i - 1] ?? 2 * along[i] - along[i + 1], along[i], along[i + 1], along[i + 2] ?? 2 * along[i + 1] - along[i]]; return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))); };
  const w = Array.from({ length: n }, (_, i) => at(clock.at(i * dt).k)); for (let i = 0; i < n; i++) facts.top = Math.max(facts.top, Math.abs(w[(i + 1) % n] - 2 * w[i] + w[(i + n - 1) % n]) / dt ** 2);
  if (facts.top > 9.8) hit('path', 'the weight moves quicker than it falls', facts.top / 9.8, `${facts.top.toFixed(1)} m/s²`);
  if (base) for (const name of base.out.keys()) out.delete(name);
  return { out, facts };
}
/** The fewest and smallest changes of a seed that still bring this trouble. */
function shrink(lift, v, name, base) {
  const still = (x) => trouble(lift, x, base).out.has(name); let now = { ...v };
  for (const n of Object.keys(v)) { const { [n]: gone, ...less } = now; void gone; if (Object.keys(less).length && still(less)) now = less; }
  let lo = 0, hi = 1; const at = (u) => Object.fromEntries(Object.entries<number>(now).map(([n, x]) => [n, n === 'notch' ? x : x * u]));
  for (let i = 0; i < 4; i++) { const u = (lo + hi) / 2; if (still(at(u))) hi = u; else lo = u; }
  const least = at(hi); return { v: least, size: Math.hypot(...Object.values<number>(least)) };
}
/** One lift over all its seeds. */
export function tryLift(id, seeds) {
  const lift = LIFTS[id], base = trouble(lift, {}), kinds: Loose = {}, names: Loose = {}, bad = [], t0 = performance.now();
  for (let seed = 1; seed <= seeds; seed++) {
    const v = draw(seed), { out } = trouble(lift, v, base); if (!out.size) continue;
    const all = [...out].map(([name, x]) => ({ name, ...x })).sort((a, b) => b.by - a.by); for (const k of new Set(all.map((x) => x.kind))) kinds[k] = (kinds[k] ?? 0) + 1;
    for (const x of all) { const n = (names[x.name] ??= { kind: x.kind, count: 0, by: 0 }); n.count++; if (x.by > n.by) Object.assign(n, { by: x.by, reads: x.reads, seed }); }
    bad.push({ seed, by: all.reduce((s, x) => s + x.by, 0), what: all.slice(0, 3).map((x) => `${x.name} ${x.reads}`), v });
  }
  const often = Object.entries(names).sort((a, b) => b[1].count - a[1].count), least = often.slice(0, 3).map(([name, n]) => { const from = bad.filter((b) => trouble(lift, b.v, base).out.has(name)).sort((a, b) => Object.keys(a.v).length - Object.keys(b.v).length)[0]; void n; return from && { name, seed: from.seed, ...shrink(lift, from.v, name, base) }; }).filter(Boolean).sort((a, b) => a.size - b.size)[0];
  return { id, seeds, failed: bad.length, kinds, names, already: [...base.out.keys()], least: least && { name: least.name, change: said(least.v), size: Math.round(least.size * 100) / 100 }, strangest: bad.sort((a, b) => b.by - a.by).slice(0, 3).map(({ seed, what, v }) => ({ seed, what, change: said(v) })), ms: Math.round(performance.now() - t0) };
}
/** Load what loads; the rest is told, not hidden. */
async function load(ids) { const cant: Loose = {}; for (const id of ids) { try { await loadLifts([id]); } catch (e) { cant[id] = e.message; } } return cant; }

if (!isMainThread && workerData?.chaos) {
  await load(workerData.ids); parentPort.on('message', (id) => { if (!id) return process.exit(0); let r; try { r = tryLift(id, workerData.seeds); } catch (e) { r = { id, broke: e.stack.split('\n').slice(0, 3).join(' ') }; } parentPort.postMessage(r); });
  parentPort.postMessage(null);
} else if (process.argv[1]?.endsWith('lifts/chaos.mts')) {
  const args = process.argv.slice(2), val = (n, d?) => (args.includes(n) ? args[args.indexOf(n) + 1] : d), json = args.includes('--json'), seeds = +val('--seeds', 200), want = val('--lift') ? val('--lift').split(',') : FILES, cant = await load(want), ids = want.filter((id) => LIFTS[id]), t0 = performance.now();
  if (args.includes('--show')) {
    const seed = +val('--show'), v = draw(seed), rows = ids.map((id) => { const lift = LIFTS[id], base = trouble(lift, {}); return { id, seed, change: said(v), wrong: [...trouble(lift, v, base).out].map(([name, x]) => ({ name, kind: x.kind, reads: x.reads })), already: [...base.out.keys()] }; });
    if (json) console.log(JSON.stringify(rows)); else for (const r of rows) console.log(`${r.id} seed ${seed}: ${r.change}\n  ${r.wrong.map((w) => `${w.kind}: ${w.name} ${w.reads}`).join('\n  ') || 'holds'}`);
  } else {
    const queue = ids.slice().sort((a, b) => Number(!!LIFTS[b].rest) - Number(!!LIFTS[a].rest)), done = [];
    await Promise.all(Array.from({ length: Math.min(availableParallelism(), ids.length) }, () => new Promise((ok, no) => { const w = new Worker(new URL(import.meta.url), { workerData: { chaos: true, ids, seeds } }); w.on('message', (r) => { if (r) done.push(r); w.postMessage(queue.shift() ?? null); }); w.on('error', no); w.on('exit', ok); })));
    done.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id)); const secs = Math.round((performance.now() - t0) / 100) / 10;
    if (json) console.log(JSON.stringify({ seeds, secs, cant, ranges: RANGES, lifts: done })); else {
      for (const [id, why] of Object.entries(cant)) console.log(`${id}: does not load (${why})\n`);
      for (const r of done) {
        if (r.broke) { console.log(`${r.id}: stopped, ${r.broke}\n`); continue; }
        console.log(`${r.id}: ${r.failed} of ${r.seeds} seeds fail ${Object.entries(r.kinds).map(([k, n]) => `${k} ${n}`).join(', ')}${r.already.length ? `   (as written, not counted: ${r.already.join(', ')})` : ''}`);
        for (const [n, x] of Object.entries<{ kind: string, count: number, reads: string, seed: number }>(r.names).sort((a, b) => b[1].count - a[1].count).slice(0, 5)) console.log(`  ${String(x.count).padStart(4)}  ${x.kind}: ${n}, worst ${x.reads} (seed ${x.seed})`);
        if (r.least) console.log(`  least that breaks it: ${r.least.change} -> ${r.least.name}`);
        for (const s of r.strangest) console.log(`  strange: seed ${s.seed}, ${s.what.join('; ')}`);
      }
      console.log(`\n${done.length} lifts, ${seeds} seeds each, ${secs} s`);
    }
  }
}
