/**
 * The two things in the ink look that show movement, and only movement: the
 * headband's tails (the head) and the stroke behind a weight (the hand). Both
 * are read from where the joints just were, so a lifter at rest is still.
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
export function headband(jointsAt, sec, { tuck = false, c = 'mood' }                                 = {}) {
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

/** How long the weight's stroke lasts, in seconds. */
export const STROKE = 0.5;
/** About how far a weight reaches from the hand, so the stroke can start where it ends. */
const WEIGHT = 8;
/**
 * The one brushstroke: where the weight has just been. Thick and wet at the
 * weight, splitting into dry bristles behind. wristAt(s): the weight s seconds in.
 * Empty when it hasn't moved (a hold). span: seconds it lasts; reach: weight's edge from its middle; wide: at the weight.
 */
export function wake(wristAt, sec, c = 'body', { span = STROKE, reach = WEIGHT, wide = 15 }                                             = {}) {
  const N = 14;
  const pts = Array.from({ length: N + 1 }, (_, i) => wristAt(sec - (span * i) / N));
  const run = pts.slice(1).reduce((s, p, i) => s + len(sub(p, pts[i])), 0);
  if (run < 2.5) return [];
  const live = pts.filter((p, i) => i === 0 || len(sub(p, pts[i - 1])) > 0.12);
  if (live.length < 4) return [];
  // it starts at the weight's trailing edge, so a short, slow path still shows past it
  const past = mul(unit(sub(live[Math.min(3, live.length - 1)], live[0])), reach * Math.min(run / 8, 1));
  const line = smooth(live, 2).map((p) => add(p, past));
  const wet = Math.min(run / 26, 1);
  // one stroke, wide and wet at the weight, drawn out thin; two dry slits open in it as it ends
  const across = (o) => line.map((p, k) => { const d = unit(sub(line[Math.min(k + 1, line.length - 1)], line[Math.max(k - 1, 0)])); return add(p, [-d[1] * o * (1 - k / line.length), d[0] * o * (1 - k / line.length)]); });
  const slit = (o, from) => path(brush(across(o).slice(Math.floor(line.length * from)), (u) => 0.5 + 1.1 * u), 'bg');
  return [path(brush(line, (u) => wide * (1 - u) ** 0.75 + 0.2), c, { o: 0.34 + 0.2 * wet }), slit(-2.6, 0.3), slit(2.4, 0.45)];
}
