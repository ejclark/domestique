/**
 * The clock of one rep, moving like someone holding a real weight: lowered slowly under control, turned
 * round without a stop, a slow hard start to the push, quicker once it is past the sticking point, a small
 * settle at the top. at(sec) answers how far down the rep is: 0 the top, 1 the bottom.
 */
import { clamp, smooth } from './maths.js';

/** Seconds: lower, turn round, push, settle. */
export const BEAT = { down: 2.1, turn: 0.1, up: 1.4, top: 0.7 };
/** Share of the way covered by u of a move whose speed is u^a (1-u)^b, scaled: a big = slow to start, b big = slow to finish. */
function ramp(a, b, n = 400) {
  const sum = [0]; for (let i = 0; i < n; i++) { const u = (i + 0.5) / n; sum.push(sum[i] + u ** a * (1 - u) ** b); }
  return (u) => { const x = clamp(u) * n, i = Math.min(Math.floor(x), n - 1); return (sum[i] + (sum[i + 1] - sum[i]) * (x - i)) / sum[n]; };
}
const LOWER = ramp(1.2, 1.05), PUSH = ramp(1.5, 1.35);
export function repClock(beat = BEAT) {
  const total = beat.down + beat.turn + beat.up + beat.top;
  const at = (sec) => {
    const s = ((sec % total) + total) % total;
    if (s < beat.down) return LOWER(s / beat.down);
    // the turn: it gives a hair more at the bottom, then comes back, never parked
    if (s < beat.down + beat.turn) return 1 + 0.002 * Math.sin((Math.PI * (s - beat.down)) / beat.turn) ** 2;
    const u = s - beat.down - beat.turn;
    if (u < beat.up) return 1 - PUSH(u / beat.up);
    const v = (u - beat.up) / beat.top; return 0.014 * Math.sin(Math.PI * v) ** 2 * (1 - v); // elbows ease off the lock and wait
  };
  /** 0..1: how much of it is a push, coming on over the turn and gone by the top, so nothing jumps. */
  const pushing = (sec) => { const s = ((sec % total) + total) % total - beat.down + 0.12; return smooth(0, 0.35, s) * (1 - smooth(0.12 + beat.turn + beat.up * 0.75, 0.12 + beat.turn + beat.up, s)); };
  return { total, beat, at, pushing };
}
/**
 * How hard the muscle works, 0..1: how far the weight hangs out sideways from the joint it turns about,
 * against the farthest it gets, with a little extra while pushing. So it builds on the way down, is highest
 * just off the bottom, and eases as the arms straighten.
 * @param {number} arm metres now @param {number} most metres at the bottom @param {number} push 0..1
 */
export const workAt = (arm, most, push = 0) => clamp(0.08 + (0.74 + 0.18 * push) * clamp(arm / most) ** 1.1);
