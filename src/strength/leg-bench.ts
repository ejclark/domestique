/**
 * The bench with the leg attachment on: back pad and seat make one straight
 * slope, high end at the lever, no backrest. The leg extension sits on the high
 * end; the leg curl lies face down with the head at the low end. The lever has
 * two rollers that move together, both always on: the lower one goes in front
 * of the shins (extension), the upper one behind the ankles (curl). Sizes are
 * the real ones (1 unit = 1.1 cm); how the bench is set: technique-sheets/benches.ts.
 */
import { FLOOR, add, sub, unit, mul, rad } from './figure.ts';
import type { Mark } from './figure.ts';

export const SLOPE = 15; // degrees, back pad up and seat down by the same
const [PAD, GAP, SEAT, THICK] = [83, 3.5, 30, 8];
const HIGH = FLOOR - 60; // the high end's top edge
const [C, S] = [Math.cos(rad(SLOPE)), Math.sin(rad(SLOPE))];
const KIT_W = 2.6;

/** A point on the slope: s along it from the high end (minus is toward the low end), h out from the pad. x: where the high end is. */
export const onSlope = (x, s, h = 0) => [x + s * C - h * S, HIGH - s * S - h * C];

/** The two pads and the frame under them, the high end's top edge at x. */
export function legBench(x) {
  const board = (a, b) => ({ k: 'poly', pts: [onSlope(x, a), onSlope(x, b), onSlope(x, b, -THICK), onSlope(x, a, -THICK)], c: 'panel', stroke: 'kit', sw: KIT_W });
  const floor = FLOOR - 3;
  const under = (s) => onSlope(x, s, -THICK - 1);
  const post = (s) => [{ k: 'line', pts: [under(s), [under(s)[0], floor]], w: 5, c: 'kit' }, { k: 'line', pts: [[under(s)[0] - 11, floor], [under(s)[0] + 11, floor]], w: 5, c: 'kit' }];
  return [
    ...post(-14), ...post(-104),
    { k: 'line', pts: [[under(-14)[0], floor - 12], [under(-104)[0], floor - 12]], w: 4, c: 'kit' },
    board(-PAD, 0), board(-PAD - GAP - SEAT, -PAD - GAP),
  ];
}

/** The slope as short level steps, high end first: what the knees and feet that rest on it are checked against (move files' supports). */
export const slopeSteps = (x) => Array.from({ length: 14 }, (_, i) => { const [a, b] = [onSlope(x, -8.4 * i), onSlope(x, -8.4 * (i + 1))]; return { x0: b[0], x1: a[0], y: (a[1] + b[1]) / 2 }; });

/** The angle between the lever's two arms, and how long they are to the middle of each roller. */
const BETWEEN = 97;
const REACH = { low: 30.9, up: 31.7 };
/** The lower arm's angle with nobody on it, the plates resting (screen degrees: 90 is straight down). */
const RESTING = 76;
const out = (p, deg, r) => add(p, [Math.cos(rad(deg)) * r, Math.sin(rad(deg)) * r]);

/** Both rollers' middles and the near weight peg, for a lever whose lower arm points at deg. */
export function leverAt(pivot, deg = RESTING) {
  const low = out(pivot, deg, REACH.low);
  return { pivot, low, up: out(pivot, deg - BETWEEN, REACH.up), peg: add(out(pivot, deg, 17), mul([Math.sin(rad(deg)), -Math.cos(rad(deg))], 12)), mid: out(pivot, deg, 17) };
}
/** The lower arm's angle when one roller ('low' or 'up') is at a point. */
export const leverTo = (pivot, at, use) => { const d = sub(at, pivot); return (Math.atan2(d[1], d[0]) * 180) / Math.PI + (use === 'up' ? BETWEEN : 0); };

/**
 * The lever: its bracket on the bench's high end (x), two arms, two rollers, and a plate on the peg each side.
 * use: the roller that works, drawn first. plates: 'both', 'far' (the near one is going on) or 'none'.
 */
export function legLever(x, { pivot, low, up, peg, mid }, { use = 'low', plates = 'both' }: { use?: string; plates?: string } = {}) {
  const arm = (to) => [{ k: 'line', pts: [pivot, to], w: 8, c: 'panel' }, { k: 'line', pts: [pivot, to], w: 4, c: 'kit' }]; // a dark edge: the arm runs along a leg of the same light color
  const roller = (at) => ({ k: 'circle', at, r: 6, c: 'panel', stroke: 'kit', sw: KIT_W });
  const far = plates === 'none' ? [] : [{ k: 'circle', at: add(peg, [-4, -4]), r: 9, c: 'panel', stroke: 'far', sw: KIT_W + 0.6 }];
  const near = plates === 'both' ? [{ k: 'circle', at: peg, r: 9, c: 'panel', stroke: 'kit', sw: KIT_W + 0.6 }, { k: 'circle', at: peg, r: 2.6, c: 'kit' }] : [];
  const [first, second] = use === 'low' ? [low, up] : [up, low];
  const P: Mark[] = [
    { k: 'line', pts: [onSlope(x, -14, -THICK - 2), onSlope(x, 3, -THICK - 2), pivot], w: 5, c: 'kit' }, ...far,
    ...arm(first), ...arm(second), { k: 'line', pts: [mid, peg], w: 6, c: 'panel' }, { k: 'line', pts: [mid, peg], w: 3, c: 'kit' }, ...near,
    roller(first), roller(second), { k: 'circle', at: pivot, r: 3.5, c: 'kit' },
  ];
  return P.map((q) => ({ ...q, lever: true })); // hinged to the bench, moved by the leg, not a hand (realism.ts)
}

/** Where a roller presses on a shin: u of the way down it, in front of it (front 1) or behind (-1). */
export function rollerOn({ knee, ankle }, u, front, face) {
  const d = unit(sub(ankle, knee));
  return add(add(knee, mul(d, 40 * u)), mul([d[1], -d[0]], 9 * front * face));
}
