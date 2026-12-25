/** Faults put into a lift on purpose, to see whether a judge of motion finds them. Each is one a person really pointed at on an earlier picture. */
import { add, sub, mul, qmul, about, turn } from '../../../src/lifter3d/maths.js';
const both = (o, f) => ({ L: f(o.L, 'L'), R: f(o.R, 'R') }), late = (w, f) => (typeof w === 'function' ? (S, a) => f(w(S, a)) : f(w));
export const PLANTS = {
  drift: { says: 'the weights slide a hand and a half forward on the way', pose: (p, k) => ({ ...p, arms: both(p.arms, (a) => ({ ...a, wrist: late(a.wrist, (w) => add(w, [-0.16 * k, 0, 0])) })) }) },
  wrists: { says: 'the wrists hang bent down', pose: (p) => ({ ...p, arms: both(p.arms, (a) => ({ ...a, cock: -55 })) }) },
  ankles: { says: 'the feet roll onto their edges', pose: (p) => ({ ...p, legs: both(p.legs, (l, s) => ({ ...l, foot: qmul(l.foot, about([0, 0, 1], s === 'L' ? 32 : -32)) })) }) },
  knees: { says: 'the knees cave in as he goes down', pose: (p, k) => ({ ...p, legs: both(p.legs, (l, s) => ({ ...l, pole: add(l.pole, [0, 0, (s === 'L' ? -1 : 1) * 0.9 * k]) })) }) },
  slide: { says: 'the feet slide on the floor', pose: (p, k) => ({ ...p, legs: both(p.legs, (l) => ({ ...l, ankle: add(l.ankle, [0.12 * k, 0, 0]) })) }) },
  sink: { says: 'he sinks into what he rests on', hips: [0, -0.07, 0] },
};
/** A lift with one fault in it. */
export function plant(lift, name) { const f = PLANTS[name]; if (!f) return lift; return { ...lift, ...(f.hips ? { rest: (Array.isArray(lift.rest) ? lift.rest : []).map((r) => ({ ...r, sunk: (r.sunk ?? 0.01) + 0.06 })) } : {}), pose: (k, more) => (f.pose ? f.pose(lift.pose(k, more), k) : lift.pose(k, more)) }; }
void sub; void mul; void turn;
