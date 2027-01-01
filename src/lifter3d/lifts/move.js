/** Puts a lift's data on the rig: its pose at any moment, let down onto whatever holds him, with its clock. No page here. */
import { solve } from '../rig.js';
import { add, sub, mul, qmul, about, between, smooth, unit } from '../maths.js';
import { SIDES, sign } from '../rig.js';
import { liftClock, glow, spin, BEAT } from './kit.js';
import { bracing, braced, tension, middleOf, MOST } from './brace.js';
import { whereIs } from './where.js';
import { skinOf, gap } from './skin.js';
import { steady } from '../hinge.js';

/**
 * The shoulder muscle grows from the collarbone and the blade, so it can't roll with the arm: as the arm goes past level its cap stays
 * facing front instead of sliding into the armpit. Turns the top of the upper arm back round its own length, up to CAP degrees.
 */
const CAP = 45;
export function capped(rig, solved) {
  const trunk = sub(solved.joints.hips, solved.joints.neck), bones = solved.bones.slice();
  for (const s of SIDES) {
    const j = solved.joints[s], u = unit(sub(j.elbow, j.shoulder)), by = CAP * smooth(55, 140, between(u, trunk)); if (by < 0.5) continue;
    const i = rig.at[`upperarm01.${s}`]; bones[i] = { ...bones[i], q: qmul(about(u, sign(s) * by), bones[i].q) };
  }
  return { ...solved, bones };
}
/** Move a pose until his skin just touches a pad. Each rest slides the whole body along its own `slide` (default: the pad's up). */
export function settleOn(body, rests) {
  const parts = rests.map((r) => ({ ...r, skin: skinOf(body, r.bones, { keep: r.keep }) }));
  return (pose) => {
    let p = pose, s = solve(body.rig, p);
    for (let n = 0; n < 4; n++) {
      let most = 0;
      for (const r of parts) {
        const d = gap(r.skin.at(s), r.from, r.up, r.inside) + (r.sunk ?? 0.01); if (!Number.isFinite(d)) continue;
        const along = r.slide ?? r.up, run = along[0] * r.up[0] + along[1] * r.up[1] + along[2] * r.up[2];
        p = { ...p, hips: add(p.hips, mul(along, -d / run)) }; s = solve(body.rig, p); most = Math.max(most, Math.abs(d));
      }
      if (most < 0.0004) break;
    }
    return { pose: p, solved: s };
  };
}
/**
 * A lift ready to run on a body: at(sec) -> { k, push, solved, load, brace }, or by(k), the bare pose with no brace on it.
 * wrong: true plays the lift's one common mistake (lift.wrong says it in words); at() answers how far off he is, 0..1.
 * reps: how many in the set; the last is the slowest. brace: how tight the rest of him is held, 0..1 a muscle (brace.ts).
 * The rest is found once a moment and kept, so hips that must stay put do.
 * A lift done across the bench is written facing -x like any other and says `turned: { by, at }`: the whole of him is turned last.
 */
export function perform(lift, body, { brace = true, reps = 1, wrong = false }                                                      = {}) {
  const rests = typeof lift.rest === 'function' ? lift.rest(body) : lift.rest, down = rests ? settleOn(body, rests) : (pose) => ({ pose, solved: solve(body.rig, pose) });
  const first = lift.once ? down(lift.pose(0, { push: 0, body })).pose.hips : null; // once: he settles before the rep and holds that place
  const kept = steady(body.rig, (k, off) => { const p = lift.pose(k, { push: 0, breath: 1, body, wrong: off }); return first ? solve(body.rig, { ...p, hips: first }) : down(p).solved; });
  const by = (k, push = 0, breath = 1, b = null, late = 0, off = 0) => {
    let pose = lift.pose(k, { push, breath, body, wrong: off }); if (late) pose = { ...pose, arms: { ...pose.arms, R: lift.pose(Math.max(k - late, 0), { push, breath, body, wrong: off }).arms.R } }; // one hand a hair behind the other
    pose = kept(pose, k, { off, late });
    const rested = first ? { ...pose, hips: first } : rests ? down(pose).pose : pose, held = b ? braced(rested, b, { stands: !!lift.stands, lies: !!rests, how: lift.brace }) : rested, p = lift.turned ? spin(held, lift.turned.by, lift.turned.at) : held;
    const solved = capped(body.rig, solve(body.rig, p)), done = lift.hands ? lift.hands(body.rig, solved, k) : solved; // hands: fingers round something that is no handle (hands.ts)
    return { ...done, feet: { L: p.legs.L.foot, R: p.legs.R.foot } }; // feet: how each is turned, for a shoe that bends
  };
  const bells = (lift.gear ?? []).filter((g) => g.kind === 'bell' || g.kind === 'bar');
  // what each place in the rep asks of him, read once off his own unbraced body: how hard it is, and where the middle of him and the weight goes
  const N = 24, places = Array.from({ length: N + 1 }, (_, i) => { const k = i / N, s = by(k); return { hard: lift.work ? lift.work(s, k) : k, x: middleOf(s, bells.map((g) => ({ at: whereIs(g, s, k).at, kg: g.kind === 'bell' ? (g.lb ?? 25) * 0.4536 : lift.kg ?? 0 })))[0] }; }), most = Math.max(...places.map((p) => p.hard), 1e-6);
  const read = (f) => (k) => { const x = Math.min(Math.max(k, 0), 1) * N, i = Math.min(Math.floor(x), N - 1); return f(places[i]) + (f(places[i + 1]) - f(places[i])) * (x - i); }, hard = read((p) => p.hard / most), face = lift.faces === 'head' ? 1 : -1;
  const drift = read((p) => (p.x - places[0].x) * face), up = (q) => hard(lift.starts === 'bottom' ? q : 1 - q);
  // a set: each rep a little its own, the last one slower
  const set = Array.from({ length: reps }, (_, i) => { const u = reps > 1 ? i / (reps - 1) : 0, b = { ...BEAT, ...lift.beat }; return { tired: 1 + 0.22 * u * u, off: reps > 1 ? [0, 0.006, -0.004, 0.005][i % 4] : 0, clock: liftClock({ ...b, up: b.up * (1 + 0.3 * u * u), down: b.down * (reps > 1 ? [1, 0.96, 1.05, 0.98][i % 4] : 1) }, lift.starts, brace ? up : null) }; });
  const total = set.reduce((a, r) => a + r.clock.total, 0), when = (sec) => { let t = ((sec % total) + total) % total, i = 0; while (i < set.length - 1 && t >= set[i].clock.total) t -= set[i++].clock.total; return { ...set[i], c: set[i].clock.at(t) }; };
  const answer = brace ? bracing({ total, drift: lift.stands ? drift : null, clock: (t) => { const { c, tired } = when(t); return { ...c, tired, hard: hard(c.k) }; } }) : null, two = bells.length === 2 && bells.every((g) => g.hand === 'L' || g.hand === 'R');
  // wrong: the lift's own common mistake grows over the first part of the rep and is gone by its end, in one smooth line
  const amiss = (sec) => { if (!wrong || !lift.wrong) return 0; const x = (((sec / total) % 1) + 1) % 1; return smooth(0.04, 0.38, x) * (1 - smooth(0.62, 0.96, x)); };
  // a muscle comes on with the weight and lets go a little later: what it did in the last moments fades out instead of stopping
  const did = read((p) => p.hard), fades = (sec) => Math.max(...[0.1, 0.2, 0.3, 0.4, 0.5].map((ago) => { const { c } = when(sec - ago); return glow(did(c.k), c.push) * (1 - ago / 0.9); }));
  /** amount: how far into the mistake, 0..1, when somebody else says so (the lesson, ../tour.ts). */
  const at = (sec, amount = amiss(sec)) => {
    const { c, off } = when(sec), b = answer?.(sec), k = c.k * (1 + off), solved = by(k, c.push, c.breath, b, b && two ? MOST.late * Math.min(b.effort, 1) * 4 * c.k * (1 - c.k) : 0, amount);
    return { ...c, k, solved, wrong: amount, load: Math.max(glow(lift.work ? lift.work(solved, k) : k, c.push), fades(sec)), brace: b && tension(b, { stands: !!lift.stands, grips: bells.length > 0 }) };
  };
  return { clock: set[0].clock, by, at, total };
}
