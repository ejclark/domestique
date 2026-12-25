/**
 * Ways the lifter's body, kit and movement can be wrong, said as changes to the joints (draw.mjs) and to time. `still`: one
 * frame is enough to see it; the rest need the clip. A clip runs `sec` seconds; at(sec) says where in the rep it is.
 */
import { SEG } from './draw.mjs';

const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const mul = (a, k) => [a[0] * k, a[1] * k];
const mid = (a, b) => mul(add(a, b), 0.5);
const flip = (a, b, p) => { const d = sub(b, a), l = d[0] ** 2 + d[1] ** 2 || 1, k = ((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1]) / l; return sub(mul(add(a, mul(d, k)), 2), p); };
const all = (j, f) => { for (const k of ['hip', 'mid', 'shoulder', 'head']) if (j[k]) j[k] = f(j[k]); for (const s of ['near', 'far']) for (const k of ['knee', 'ankle', 'toe', 'heel', 'elbow', 'wrist']) if (j[s][k]) j[s][k] = f(j[s][k]); };
const FRONT = /lateral-raise$|pull-apart|rear-delt/;
const side = (id) => !FRONT.test(id) || id === 'lean-lateral-raise';
const standing = (id) => side(id) && /squat|^ohp|curl$|rdl|calf/.test(id) && !/incline|leg-curl|preacher/.test(id);
const held = (id) => side(id) && !/^(bodyweight-squat|push-up|glute-bridge|calf-raise-bw|dead-bug|reverse-crunch)$/.test(id);
const lying = (id) => /bench|floor-press|close-press|skull/.test(id);

const B = (id, kind, hurts, what, make, more = {}) => ({ id, kind, hurts, what, make, ...more });
/** Hold the weight's drawing apart from the hand. */
const drift = (dx, dy) => (h) => { const m = (p) => ({ ...p, ...(p.pts && { pts: p.pts.map((q) => add(q, [dx, dy])) }), ...(p.at && { at: add(p.at, [dx, dy]) }), ...(p.a && { a: add(p.a, [dx, dy]), b: add(p.b, [dx, dy]) }) }); return { ...h, near: h.near.map(m), far: h.far.map(m), ...(h.over && { over: h.over.map(m) }) }; };

export const BENDS = [
  // ---- body ----
  B('knee-back', 'body', 2, 'the knee bends the wrong way', () => ({ bend: (j) => { for (const s of ['near', 'far']) j[s].knee = flip(j.hip, j[s].ankle, j[s].knee); } }), { still: true, lifts: (id) => side(id) && /squat|lunge|bench|curl|row|press/.test(id) }),
  B('elbow-back', 'body', 2, 'the elbow bends the wrong way', () => ({ bend: (j) => { for (const s of ['near', 'far']) j[s].elbow = flip(j.shoulder, j[s].wrist, j[s].elbow); } }), { still: true, lifts: (id) => side(id) && /curl|bench|press|row/.test(id) }),
  B('through-floor', 'body', 2, 'the feet go through the floor', (id, r) => { const d = 9 + r() * 6; return { bend: (j) => { for (const s of ['near', 'far']) { for (const k of ['ankle', 'toe', 'heel']) j[s][k] = add(j[s][k], [0, d]); j[s].knee = add(j[s].knee, [0, d / 2]); } } }; }, { still: true, lifts: side }),
  B('floating', 'body', 1, 'the lifter floats above the floor', (id, r) => { const d = 9 + r() * 6; return { bend: (j) => all(j, (p) => add(p, [0, -d])) }; }, { still: true, lifts: standing }),
  B('long-arm', 'body', 1, 'one forearm is much too long', () => ({ bend: (j) => { const d = sub(j.near.wrist, j.near.elbow); j.near.wrist = add(j.near.elbow, mul(d, 1.6)); } }), { still: true, lifts: side }),
  B('off-hand', 'body', 2, 'the weight hangs in the air beside the hand', (id, r) => ({ hold: drift(14 + r() * 6, -8) }), { still: true, lifts: held }),
  B('head-off', 'body', 2, 'the head does not sit on the neck', () => ({ bend: (j) => { const d = sub(j.head, j.shoulder); j.head = add(j.head, [d[1] * 0.9, -d[0] * 0.9]); } }), { still: true, lifts: side }),
  B('round-back', 'body', 2, 'the back is round where it has to stay flat: copied, that hurts', () => ({ bend: (j) => { const d = sub(j.shoulder, j.hip); const n = [d[1], -d[0]]; const s = n[1] > 0 ? -1 : 1; j.mid = add(j.mid, mul(n, 0.24 * s)); } }), { still: true, subtle: true, lifts: (id) => /^(row|rdl|ez-rdl|goblet-squat|bodyweight-squat|ez-row)$/.test(id) }),
  B('heels-up', 'body', 1, 'the heels come off the floor', () => ({ bend: (j) => { for (const s of ['near', 'far']) { j[s].ankle = add(j[s].ankle, [0, -8]); j[s].heel = add(j[s].heel, [0, -10]); j[s].foot = (j[s].foot ?? 0) + (j.face > 0 ? 32 : -32); } } }), { still: true, subtle: true, lifts: (id) => /squat|rdl/.test(id) && !/split/.test(id) }),
  B('wrong-muscle', 'body', 2, 'the muscle that lights up is not the one this lift works', (id) => ({ muscles: [/squat|rdl|lunge/.test(id) ? 'delts' : 'quads'] }), { still: true, lifts: side }),
  B('through-body', 'body', 1, 'the weight passes through the body', () => ({ bend: (j) => { for (const s of ['near', 'far']) { j[s].wrist = mid(j.mid, j.hip); j[s].elbow = add(mid(j.shoulder, j.mid), [6 * j.face * -1, 4]); } } }), { still: true, lifts: (id) => /curl$|^ohp/.test(id) && !/leg/.test(id) }),

  // ---- movement: only the clip shows it ----
  B('backwards', 'motion', 2, 'the lowering is fast and the lifting is slow: the tempo is the wrong way round', () => ({ at: (sec, m) => m.repAt(-sec) }), { subtle: true }),
  B('jump', 'motion', 1, 'the figure jumps to another place in the middle of the rep', () => ({ bend: (j, { sec }) => { if (sec % 4 > 1.6 && sec % 4 < 2.7) all(j, (p) => add(p, [16, 0])); } })),
  B('slide', 'motion', 1, 'the lifter slides along the floor while lifting', () => ({ bend: (j, { sec }) => all(j, (p) => add(p, [-14 + 28 * ((sec % 8) / 8), 0])) }), { subtle: true }),
  B('half', 'motion', 2, 'the rep goes only half way', () => ({ at: (sec, m) => 0.42 * m.repAt(sec) }), { subtle: true }),
  B('fast', 'motion', 2, 'the reps go three times as fast as they should', () => ({ at: (sec, m) => m.repAt(sec * 3) })),
  B('no-weight-feel', 'motion', 1, 'the movement bounces like rubber, as if the weight weighed nothing', () => ({ at: (sec, m) => { const t = m.repAt(sec * 1.6); return Math.max(0, Math.min(1, t + 0.18 * Math.sin(sec * 9))); } })),
  B('head-drift', 'motion', 2, 'the weight drifts toward the head on the way up instead of going straight', () => ({ bend: (j, { t }) => { const k = 1 - (t ?? 0); const u = sub(j.head, j.hip); const s = Math.sign(u[0]) || 1; for (const q of ['near', 'far']) { j[q].wrist = add(j[q].wrist, [s * 20 * k, 3 * k]); j[q].elbow = add(j[q].elbow, [s * 10 * k, 0]); } } }), { subtle: true, lifts: lying }),
  B('one-side', 'motion', 1, 'one arm moves and the other stands still', (id) => ({ freezeFar: true }), { subtle: true, lifts: (id) => /bench|^curl|^ohp|hammer-curl|incline/.test(id) }),
  B('muscle-late', 'motion', 1, 'the muscle lights up while resting at the start and goes dark under load', () => ({ prims: (list, j, t) => (t > 0.35 ? list.filter((p) => !['lime', 'work'].includes(p.c)) : list) }), { subtle: true }),
  B('stretch', 'motion', 1, 'the arms grow longer and shorter during the rep', () => ({ bend: (j, { t }) => { const k = 1 + 0.45 * Math.sin((t ?? 0) * Math.PI); for (const s of ['near', 'far']) { const d = sub(j[s].wrist, j[s].elbow); j[s].wrist = add(j[s].elbow, mul(d, k)); } } }), { subtle: true, lifts: held }),
  B('stuck', 'motion', 2, 'the figure freezes part way and stays there', () => ({ at: (sec, m) => m.repAt(Math.min(sec, 1.1)) })),
  B('sink', 'motion', 1, 'the feet slip and lift during the rep', () => ({ bend: (j, { t }) => { const k = t ?? 0; for (const s of ['near', 'far']) for (const q of ['ankle', 'toe', 'heel']) j[s][q] = add(j[s][q], [10 * k, -7 * k]); } }), { subtle: true, lifts: side }),
];
export const limbs = SEG;
