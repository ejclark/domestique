/**
 * The one thing in the ink look that shows movement, and only movement: the
 * headband's tails, read from where the head just was, so a lifter at rest is
 * still. (A stroke behind the weight was too much; what to hold is guides.js.)
 */
import { add, sub, mul, unit, len } from './figure.js';
import { smooth, headParts } from './anatomy.js';
import { path, brush } from './ink-brush.js';

/** Seconds a tail's tip runs behind the knot. */
export const TAIL_LAG = 0.26;
/**
 * The headband: a band round the skull, a knot behind, two tails. jointsAt(s)
 * gives the pose s seconds into the rep; each point of a tail is where the knot
 * was a moment ago, plus the way cloth hangs, so its length never changes and it
 * needs no memory between frames.
 */
export function headband(jointsAt, sec, { tuck = false, c = 'mood' } = {}) {
  const H = headParts(jointsAt(sec));
  // lying back, the knot is under the head: the ends are tucked in, not drawn through the pad
  const loose = tuck ? 0 : Math.min(Math.max(1 - (-H.n[1] - 0.12) / 0.3, 0), 1);
  const knotAt = (s) => headParts(jointsAt(s)).knot;
  const tail = (length, spread, lag) => {
    const N = 9;
    const out = [H.knot];
    const back = mul(H.n, -1);
    for (let i = 1; i <= N; i++) {
      const u = i / N;
      const then = knotAt(sec - lag * u);
      const before = knotAt(sec - lag * (u - 1 / N));
      const drag = mul(sub(then, before), 1.7); // where it was, behind where it is
      const hang = add(mul(back, 0.85 - 0.75 * u + spread * 0.3), [0, 0.5 + 0.8 * u]);
      const dir = unit(add(mul(unit(hang), length / N), drag));
      out.push(add(out[i - 1], mul(dir, length / N)));
    }
    return smooth(out, 3);
  };
  const cloth = (u) => 3.4 - 0.5 * Math.cos(u * 9) * u - 1.2 * Math.max(0, u - 0.8) * 5 * 0.4;
  const line = path(brush(smooth(H.band, 5), (u) => 3 - 0.3 * u), c);
  if (loose < 0.05) return { behind: [], over: [line] };
  // head down (a row, a push-up): the ends hang on the far side of the head, off the face
  const down = Math.min(Math.max((H.n[1] - 0.1) / 0.35, 0), 1);
  return {
    behind: [path(brush(tail((17 + 3 * down) * loose, 0.5 - 0.3 * down, TAIL_LAG * 0.85), cloth), c, { o: 0.72 })],
    over: [
      line,
      ...(down < 0.95 ? [path(brush(tail(23 * loose * (1 - down), -0.35, TAIL_LAG), cloth), c)] : []),
      { k: 'circle', at: H.knot, r: 2.3, c },
    ],
  };
}
