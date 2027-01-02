/**
 * The lifter's skeleton: give it a pose in plain words (where the hips are, how
 * the trunk leans, where the hands and feet must be) and it answers where every
 * bone goes. Hands and feet are solved from their targets, so they cannot slide.
 *
 * Space is in metres, y up. The lifter's own axes at rest: +x their left, +y up,
 * +z out of the chest. Each bone's answer is { p: where its near end is, q: how it
 * is turned from rest }. No page and no three.js here: tests run it as it is.
 */
import { add, sub, mul, dot, cross, len, unit, square, mix, clamp, slerp, swing, align, qmul, qinv, turn, about, rad, between, deg, smooth, NONE } from './maths.ts';

export const SIDES = ['L', 'R'];
/** +1 for the lifter's left, -1 for their right (rest x). */
export const sign = (s) => (s === 'L' ? 1 : -1);
/** How far a joint may go, degrees: the elbow and knee off straight, the wrist and ankle off their middle. */
export const LIMITS = { elbow: [0, 150], knee: [0, 150], wrist: 40, ankle: [-35, 55] };

/** Facts about the body at rest, worked out once from body.json's bones. */
export function makeRig(bones) {
  const at = Object.fromEntries(bones.map((b, i) => [b.name, i]));
  const head = (n) => bones[at[n]].head;
  const limb = (s) => {
    const [S, E, W] = ['upperarm01', 'lowerarm01', 'wrist'].map((n) => head(`${n}.${s}`));
    const [H, K, A] = ['upperleg01', 'lowerleg01', 'foot'].map((n) => head(`${n}.${s}`));
    const mid = head(`finger3-1.${s}`), [i, p] = [head(`finger2-1.${s}`), head(`finger5-1.${s}`)];
    const u = unit(sub(E, S)), f = unit(sub(W, E)), point = unit(sub(mid, W)), row = unit(square(sub(p, i), point));
    const palm = mul(cross(point, row), -sign(s));
    const bar = unit(add(row, mul(point, dot(unit(sub(p, i)), point) * 1.2))); // a handle lies a little across the palm: high under the first finger, lower under the last
    return {
      arm: { u, f, n: unit(cross(u, f)), l1: len(sub(E, S)), l2: len(sub(W, E)) },
      hand: { point, row, palm, bar, hold: add(mul(point, len(sub(mid, W)) * 0.95), add(mul(palm, 0.037), mul(bar, s === 'L' ? 0.014 : 0.004))) },
      leg: { u: unit(sub(K, H)), f: unit(sub(A, K)), n: [1, 0, 0], l1: len(sub(K, H)), l2: len(sub(A, K)) },
    };
  };
  const rig = { bones, at, head, L: limb('L'), R: limb('R'), sole: head('foot.L')[1] };
  for (const s of SIDES) {
    rig[s].hand.wrap = [2, 3, 4, 5].map((n) => wrapFinger(rig, s, n)); rig[s].hand.close = [2, 3, 4, 5].map((n) => together(rig, s, n)); rig[s].hand.thumb = wrapThumb(rig, s);
  }
  return rig;
}

/** The handle's radius, and how far skin gives where it is pressed on it, metres. */
export const HANDLE = 0.0145, GIVE = 0.0008;
/** The small sideways turn that lays a finger square across the handle beside the others; the first one stands a little off the middle, so a dark line shows between them. */
function together(rig, s, n) {
  const { point, palm, bar, row } = rig[s].hand, aim = unit(add(add(unit(square(point, bar)), mul(point, 0.6)), mul(row, n === 2 ? -0.15 : 0))), d = unit(square(sub(rig.head(`finger${n}-2.${s}`), rig.head(`finger${n}-1.${s}`)), palm));
  return slerp(NONE, swing(d, aim), 0.9);
}
/** How far each joint of a finger bends to lie on a handle, degrees: the three bends that leave its flesh nearest the handle all along, going in counted far worse than standing off. */
function wrapFinger(rig, s, n) {
  const { bar, hold } = rig[s].hand, o = sign(s), C = add(rig.head(`wrist.${s}`), hold), first = together(rig, s, n);
  const part = [1, 2, 3].map((k) => { const b = rig.bones[rig.at[`finger${n}-${k}.${s}`]]; return { bone: turn(first, sub(k < 3 ? rig.head(`finger${n}-${k + 1}.${s}`) : b.tail, b.head)), flesh: b.flesh }; }), start = square(sub(rig.head(`finger${n}-1.${s}`), C), bar);
  const cost = (bend) => {
    let p = start, all = 0, sum = 0;
    part.forEach(({ bone, flesh }, k) => { all += bend[k]; const v = square(turn(about(bar, o * all), bone), bar); flesh.forEach((f, i) => { if (!k && !i) return; const e = (len(add(p, mul(v, 0.2 + 0.3 * i))) - HANDLE - f + GIVE) * 1000; sum += e < 0 ? 12 * e * e : e * e; }); p = add(p, v); });
    return sum + 0.002 * ((bend[0] - 35) ** 2 + (bend[1] - 45) ** 2 + (bend[2] - 45) ** 2);
  };
  let best = [35, 45, 45], least = cost(best);
  for (const by of [12, 6, 3, 1]) for (let n2 = 0, went = true; went && n2 < 40; n2++) { went = false; for (let i = 0; i < 27; i++) { const next = best.map((v, k) => clamp(v + by * ((Math.floor(i / 3 ** k) % 3) - 1), 0, 100)), c = cost(next); if (c < least - 1e-9) { least = c; best = next; went = true; } } }
  return best;
}

/** The thumb's three turns when the hand is closed: across the palm, under the handle, its tip up against the first two fingers. */
function wrapThumb(rig, s) {
  const { row, palm, point, hold } = rig[s].hand, W = rig.head(`wrist.${s}`), C = add(W, hold);
  const goal = add(C, add(mul(palm, 0.024), add(mul(point, -0.0155), mul(row, -0.004)))), under = add(C, add(mul(palm, 0.008), add(mul(point, -0.034), mul(row, -0.034))));
  const names = [1, 2, 3].map((k) => `finger1-${k}.${s}`), q = [NONE, NONE, NONE], bone = names.map((n, k) => sub(k < 2 ? rig.head(names[k + 1]) : rig.bones[rig.at[n]].tail, rig.head(n)));
  const ends = () => { const p = [rig.head(names[0])]; q.forEach((r, k) => p.push(add(p[k], turn(r, bone[k])))); return p; };
  for (let i = 0; i < 40; i++) for (const k of [2, 1, 0]) {
    const p = ends(), aim = k === 0 && i < 6 ? [p[1], under] : [p[3], goal], r = slerp(NONE, swing(sub(aim[0], p[k]), sub(aim[1], p[k])), k === 0 ? 0.35 : 0.2);
    for (let n = k; n < 3; n++) q[n] = qmul(r, q[n]);
  }
  return q;
}

/** Two bones from a to a target, the middle joint toward `pole`. Answers the joints and the hinge's axis. */
export function reach(a, target, pole, l1, l2, maxBend = 150) {
  const v = sub(target, a), d = unit(v);
  const least = Math.sqrt(l1 * l1 + l2 * l2 + 2 * l1 * l2 * Math.cos(rad(maxBend)));
  const D = clamp(len(v), least, l1 + l2 - 1e-4);
  const p = unit(square(pole, d));
  const along = (D * D + l1 * l1 - l2 * l2) / (2 * D), out = Math.sqrt(Math.max(l1 * l1 - along * along, 0));
  const mid = add(a, add(mul(d, along), mul(p, out))), end = add(a, mul(d, D));
  return { mid, end, n: cross(p, d), miss: len(sub(end, target)), bend: between(sub(mid, a), sub(end, mid)) };
}

/**
 * Solve a pose.
 * pose: {
 *   hips: [x, y, z], pelvis, chest, head: turns (see facing()),
 *   blades: { back, up } degrees the shoulder blades are drawn back and lifted (both sides),
 *   arms: { L, R: { wrist: [x,y,z] | fn(shoulder), pole: direction, handle: direction | null, level: 0..1, curl: 0..1, hand: turn? } },
 *   legs: { L, R: { ankle: [x,y,z], pole: direction, foot: turn } },
 * } An arm or a leg may bring its own `hinge(told, bend, along, on)`: which way the joint's axis lies (lifts/hinge.js); left out, it is the plane of its three joints.
 * */
export function solve(rig, pose): { bones: {p: number[], q: number[]}[], joints: Loose, grip: Loose, off: Loose, hinge: Loose } {
  const out = rig.bones.map(() => null), J: Loose = {}, off: Loose = {}, grip: Loose = {}, hinge: Loose = {};
  const put = (name, p, q) => { out[rig.at[name]] = { p, q }; return out[rig.at[name]]; };
  /** Hang a bone off the one above it, turned by q. */
  const hang = (name, q) => { const b = rig.bones[rig.at[name]], up = out[rig.at[b.parent]]; return put(name, add(up.p, turn(up.q, sub(b.head, rig.head(b.parent)))), q); };

  // the trunk: the hips' middle is the lowest spine joint; the bend is shared out up the back
  const { pelvis, chest } = pose, headQ = pose.head ?? chest;
  put('root', add(pose.hips, turn(pelvis, sub(rig.head('root'), rig.head('spine05')))), pelvis);
  const curve = pose.curve ?? [0.06, 0.34, 0.62, 0.86, 1];
  ['spine05', 'spine04', 'spine03', 'spine02', 'spine01'].forEach((n, i) => hang(n, slerp(pelvis, chest, curve[i])));
  ['neck01', 'neck02', 'neck03', 'head'].forEach((n, i) => hang(n, slerp(chest, headQ, [0.3, 0.6, 0.85, 1][i])));

  for (const s of SIDES) {
    const o = sign(s), { arm, hand, leg } = rig[s];
    // ---- the leg
    const want = pose.legs[s];
    hang(`pelvis.${s}`, pelvis);
    const hip = add(out[rig.at[`pelvis.${s}`]].p, turn(pelvis, sub(rig.head(`upperleg01.${s}`), rig.head(`pelvis.${s}`))));
    const Kn = reach(hip, want.ankle, want.pole, leg.l1, leg.l2);
    const kneeN = want.hinge?.(Kn.n, Kn.bend, sub(Kn.mid, hip), pelvis) ?? Kn.n, thigh = align(leg.u, leg.n, sub(Kn.mid, hip), kneeN), shin = align(leg.f, leg.n, sub(Kn.end, Kn.mid), kneeN);
    const loose = qmul(swing(turn(pelvis, leg.u), sub(Kn.mid, hip)), pelvis);
    put(`upperleg01.${s}`, hip, slerp(loose, thigh, 0.5)); hang(`upperleg02.${s}`, thigh);
    put(`lowerleg01.${s}`, Kn.mid, shin); hang(`lowerleg02.${s}`, slerp(shin, want.foot, 0.12));
    put(`foot.${s}`, Kn.end, want.foot);
    if (rig.at[`knee.${s}`]) put(`knee.${s}`, Kn.mid, slerp(thigh, shin, 0.5));
    if (rig.at[`fold.${s}`]) { // the skin round the hip: a crease in front and the seat behind turn half as far; bending draws the seat in and pushes the low belly up
      const half = slerp(pelvis, slerp(loose, thigh, 0.3), 0.5), d = turn(qinv(pelvis), sub(Kn.mid, hip)), bent = deg(Math.atan2(d[2], -d[1])), deep = smooth(...HIP.seat, bent), push = smooth(...HIP.push, bent);
      put(`fold.${s}`, add(hip, turn(half, mul([o * HIP.fold[0], HIP.fold[1], HIP.fold[2]], deep))), half); put(`pelvis-side.${s}`, add(hip, turn(half, mul([o * HIP.side[0], HIP.side[1], HIP.side[2]], deep))), half); put(`pelvis-glute.${s}`, add(hip, turn(half, mul([o * HIP.glute[0], HIP.glute[1], HIP.glute[2]], deep))), half);
      put(`pelvis-belly.${s}`, add(hip, turn(pelvis, mul(HIP.belly, push))), qmul(pelvis, about([1, 0, 0], -HIP.tip * push)));
    }
    // ---- the arm
    const a = pose.arms[s], b = { back: 0, up: 0, ...pose.blades, ...a.blade };
    const blade = qmul(chest, qmul(about([0, 1, 0], o * b.back), about([0, 0, 1], o * b.up)));
    hang(`clavicle.${s}`, slerp(chest, blade, 0.6)); hang(`shoulder01.${s}`, blade);
    const S = add(out[rig.at[`shoulder01.${s}`]].p, turn(blade, sub(rig.head(`upperarm01.${s}`), rig.head(`shoulder01.${s}`))));
    const wrist = typeof a.wrist === 'function' ? a.wrist(S, arm) : a.wrist;
    const E = reach(S, wrist, typeof a.pole === 'function' ? a.pole(S, arm) : a.pole, arm.l1, arm.l2);
    const u = sub(E.mid, S), f = unit(sub(E.end, E.mid));
    const elbowN = a.hinge?.(E.n, E.bend, u, chest) ?? E.n, upper = align(arm.u, arm.n, u, elbowN), fore = align(arm.f, arm.n, f, elbowN);
    // the hand: straight on from the forearm, its row of knuckles along the handle
    let H = a.hand?.point ? align(hand.point, hand.palm, a.hand.point, a.hand.palm) : a.hand ?? fore;
    if (a.handle) { const h = unit(a.handle), point = unit(square(f, mul(h, a.level ?? 1))); H = align(hand.bar, hand.point, h, point); if ((a.level ?? 1) < 1) H = slerp(align(hand.point, hand.bar, f, h), H, a.level); H = qmul(H, about(hand.row, -o * (a.cock ?? COCK))); }
    const arm0 = qmul(swing(turn(blade, arm.u), u), blade);
    put(`upperarm01.${s}`, S, slerp(arm0, upper, 0.45)); hang(`upperarm02.${s}`, slerp(arm0, upper, 0.9));
    if (rig.at[`cap.${s}`]) { // and so does the shoulder's cap; past level it is drawn in, as the armpit is when the arm goes up
      const high = clamp((between(turn(blade, [0, -1, 0]), u) - 85) / 85), half = slerp(blade, slerp(arm0, upper, 0.25), 0.5);
      const c = put(`cap.${s}`, add(S, turn(blade, [-o * IN[0] * high, IN[1] * high, 0])), half), swell = clamp((between(turn(blade, [0, -1, 0]), u) - 50) / 110);
      if (rig.at[`delt.${s}`]) { put(`delt.${s}`, add(c.p, turn(half, [o * SWELL[0] * swell, SWELL[1] * swell, SWELL[2] * swell])), half); const n = out[rig.at[`clavicle.${s}`]]; put(`trap.${s}`, add(n.p, turn(chest, [o * SWELL[4] * swell, SWELL[3] * swell, 0])), n.q); }
    }
    // the forearm's own turn (palm up or down) is shared between its two halves
    const roll = align(hand.point, hand.row, f, turn(H, hand.row));
    put(`lowerarm01.${s}`, E.mid, slerp(fore, twistOf(fore, roll, arm.f), 0.18)); hang(`lowerarm02.${s}`, slerp(fore, twistOf(fore, roll, arm.f), 0.62));
    if (rig.at[`elbow.${s}`]) put(`elbow.${s}`, E.mid, slerp(out[rig.at[`upperarm02.${s}`]].q, out[rig.at[`lowerarm01.${s}`]].q, 0.5));
    put(`wrist.${s}`, E.end, H);
    // ---- the fingers close round the handle
    const curl = a.curl ?? 0.25, axis = hand.row;
    for (let n = 1; n <= 5; n++) {
      let spun; let q = n > 1 && curl > 0.9 ? qmul(H, hand.close[n - 2]) : H;
      for (let k = 1; k <= 3; k++) {
        const name = `finger${n}-${k}.${s}`;
        if (n === 1) q = qmul(H, slerp(NONE, hand.thumb[k - 1], curl > 0.9 ? 1 : curl * 0.5));
        else if (curl > 0.9) { spun = (spun ?? 0) + hand.wrap[n - 2][k - 1]; q = qmul(H, qmul(about(hand.bar, o * spun), hand.close[n - 2])); }
        else q = qmul(q, about(axis, o * FINGER[k - 1] * curl));
        const b2 = rig.bones[rig.at[name]], up = k === 1 ? out[rig.at[`wrist.${s}`]] : out[rig.at[b2.parent]], from = k === 1 ? rig.head(`wrist.${s}`) : rig.head(b2.parent);
        put(name, add(up.p, turn(up.q, sub(b2.head, from))), q);
      }
    }
    hinge[s] = { knee: kneeN, elbow: elbowN };
    J[s] = { shoulder: S, elbow: E.mid, wrist: E.end, hip, knee: Kn.mid, ankle: Kn.end };
    grip[s] = { at: add(E.end, turn(H, hand.hold)), axis: turn(H, hand.bar), q: H };
    off[s] = { wrist: E.miss, ankle: Kn.miss, elbowBend: E.bend, kneeBend: Kn.bend, wristBend: between(turn(H, hand.point), f) };
  }
  J.hips = pose.hips; J.neck = out[rig.at.neck01].p; J.head = out[rig.at.head].p;
  J.crown = add(J.head, turn(headQ, [0, CROWN, 0]));
  return { bones: out, joints: J, grip, off, hinge };
}
/** Head joint to the top of the head, metres. */
export const CROWN = 0.165;
/** A gripping wrist tips back a little, degrees, so the handle sits over the forearm. */
const COCK = 14;
const FINGER = [72, 92, 48];
/** Bending the hip: between which angles of thigh and pelvis (degrees) the seat is drawn in, the outer hip is filled out and the low belly is pushed up, how far each then goes (out, up, forward), metres, and how far the belly tips back, degrees. */
export const HIP = { seat: [15, 110] as [number, number], push: [60, 122] as [number, number], glute: [0.012, 0.018, 0.016], fold: [0, 0.018, -0.003], side: [0.024, 0.028, 0.022], belly: [0, 0.04, 0.012], tip: 15 };
/** How far the shoulder's cap is drawn in and up with the arm overhead, metres. */
export const IN = [0.075, 0];
/** How far the round of the shoulder swells (out, up, forward) and the neck's muscle rises (up, out) with the arm overhead, metres. */
export const SWELL = [0.008, 0.014, 0.008, 0.016, 0.008];

/** q with only as much of `to` as is a turn about the limb's own length (rest direction d). */
function twistOf(q, to, d) {
  const r = qmul(qinv(q), to), k = dot(r, d), l = Math.hypot(k, r[3]);
  return l < 1e-6 ? q : qmul(q, [d[0] * k / l, d[1] * k / l, d[2] * k / l, r[3] / l]);
}

/**
 * The way a trunk part is turned: lean 0 upright, 90 on the back; the belly faces the foot end
 * of the bench (-x) when upright, the ceiling when lying. roll: tipped to the lifter's left, twist: turned to it.
 */
export function facing(lean, { roll = 0, twist = 0 }: { roll?: number; twist?: number } = {}) {
  const base = align([0, 1, 0], [1, 0, 0], [Math.sin(rad(lean)), Math.cos(rad(lean)), 0], [0, 0, 1]);
  return qmul(base, qmul(about([0, 1, 0], twist), about([0, 0, 1], -roll)));
}
/** A foot flat on the floor, toes `out` degrees off the bench's line, heel up by `lift` degrees. */
export function planted(s, out = 12, lift = 0) { return qmul(about([0, 1, 0], -90 + sign(s) * out), about([1, 0, 0], lift)); }
void NONE; void mix;
