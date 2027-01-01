/** Words the rows and pulls share: an arm that hangs like a rope from its elbow, a shoulder blade that glides, a tube with loose ends. */
import { handle, meets } from './where.ts';
import { limb, swung, way } from './kit.ts';
import { mix, rad, clamp, add, mul, unit } from '../maths.ts';
import { pads } from '../bench.ts';

/** Shares of the rep for parts that don't move as one: the blade starts first, the elbow follows, the last of the squeeze comes late. */
export const early = (k) => 1 - (1 - clamp(k)) ** 1.7;
export const late = (k) => clamp(k) ** 1.6;
/** A shoulder blade over a pull: slid round the ribs at the long end, back toward the spine at the short end. Degrees. */
export const glide = (k, { from = -13, to = 15, up = 0, down = -4 }: { from?: any; to?: number; up?: number; down?: any } = {}) => ({ back: mix(from, to, mix(early(k), k, 0.45)), up: mix(up, down, k) });
/**
 * One arm of a row. The elbow swings from under the shoulder to beside the ribs; the forearm hangs from it.
 *   back  degrees the upper arm has swung behind straight down at the end   out  how far it is from the ribs, degrees, long and short
 *   soft  the bend left in a long arm   tip  how far the forearm still leans ahead of straight down at the end
 *   along the way the handle points, 0 along the body, 90 across it
 */
export function rowArm(s, k, { back = 88, out = [3, 14], soft = 8, tip = 3, foreOut = [2, 0], along = 0, lead = 0 }: { back?: number; out?: any; soft?: number; tip?: number; foreOut?: any; along?: number; lead?: number } = {}) {
  const swing = -soft * 0.45 - (back - soft * 0.45) * mix(k, early(k), 0.35), fore = mix(soft * 0.55, tip, k) + lead * Math.sin(Math.PI * k);
  const a = rad(along);
  return limb(swung(s, swing, mix(out[0], out[1], k)), swung(s, fore, mix(foreOut[0], foreOut[1], k)), { handle: add(mul(way(s, -1, 0, 0), Math.cos(a)), mul(way(s, 0, 0, 1), Math.sin(a))) });
}

/** Lying chest down on the back pad at its notch: the front of his trunk touches it, wherever along it he lies. For a pose turned to face the head end. */
export const lieOn = (bench, sunk = 0.016) => { const pad = pads(bench).back; return [{ bones: /^(spine0[1-5]|root)$/, keep: (x, y, z) => z > 0.02 && Math.abs(x) < 0.12 && y > 1.0, from: pad.from, up: pad.up, sunk, inside: (p) => { const a = (p[0] - pad.from[0]) * pad.along[0] + (p[1] - pad.from[1]) * pad.along[1]; return a > 0 && a < pad.long && Math.abs(p[2]) < 0.14; } }]; };
/** The loose end of a tube held in the fist: it leaves by the little finger, bends over and hangs. As a band's `at`. */
export const tail = (s, long = 0.2) => (solved) => {
  const { at, axis } = solved.grip[s], out = unit([axis[0], Math.min(axis[1], 0), axis[2]]), points = [at, add(at, mul(out, 0.04))];
  // a quarter turn from the fist to straight down, then a short straight end
  let p = points[1]; for (const d of [12, 38, 62, 80, 88]) { p = add(p, add(mul(out, Math.cos(rad(d)) * 0.026), [0, -Math.sin(rad(d)) * 0.026, 0])); points.push(p); }
  return { points: [...points, add(p, add(mul(out, 0.003), [0, -long * 0.55, 0])), add(p, add(mul(out, -0.012), [0, -long, 0]))], slack: 0.16 };
};
/** A band's handle in the fist, and the band from it to a point (or a list of them). As two gear lines. */
export const handled = (s, to) => [...handle(s, to[0]), { kind: 'band', at: ({ grip }) => ({ points: [meets(grip[s], to[0]), ...to] }) }];
/** A direction that goes a, b (half way or at `mid`), c without a corner. */
export const through = (a, b, c, k, mid = 0.5) => unit(add(mul(a, ((k - mid) * (k - 1)) / mid), add(mul(b, (k * (k - 1)) / (mid * (mid - 1))), mul(c, (k * (k - mid)) / (1 - mid)))));
/** An empty hand lying on a pad or a floor: heel of the hand and fingertips down, the knuckles a little arched, the thumb along the pad. For a wrist 3.4 cm over it. */
export const FLAT = { bend: [[-8, 4, 3], [-7, 4, 3], [-7, 4, 3], [-17, 4, 3]], near: 0.85, thumb: 0.1, flat: -29 };
/**
 * What a braced trunk does while the arms pull: ribs fill before the hard part and empty through it, and it gives a hair against the weight.
 * Degrees to add to a chest's lean: `give` toward the weight at the long end, back past the middle at the short end; `fill` with the breath.
 */
export const braced = (k, { push = 0, breath = 1 }: { push?: number; breath?: number } = {}, { give = 1.4, fill = 0.7, pull = 0.5 }: { give?: number; fill?: number; pull?: number } = {}) => give * (early(k) - 0.5) + fill * (breath - 0.5) - pull * push;
