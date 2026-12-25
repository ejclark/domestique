/**
 * The green on a working muscle, as numbers. The rule (the owner's): the place is clearly there from the first frame, the color gets
 * stronger with how hard the muscle works, up and down, and stronger means fuller and standing out more, never yellow, never toward black.
 * No page here, so a test can hold every lift to it (test/strength/lifter3d-lifts.test.js).
 */
import { mix, clamp } from '../maths.js';

/** At rest and at full work: the color itself, how much of the skin or cloth it covers, how much it glows by itself. */
export const GREEN = { rest: [0x45, 0x9c, 0x68], full: [0x14, 0xe0, 0x4c], cover: [0.9, 0.98], glow: [0.02, 0.4] };
/** What the rule comes to in numbers: chroma is how full a color is (Lab), stand is how far it is from what is round it (Lab distance), hue in degrees (yellow is about 100, green about 145); follows: how closely the color keeps to the work through the rep, not 1 because the same place in the rep lights up more while he lifts than while he lowers. */
export const RULE = { restStand: 25, twice: 2, hue: [135, 165], follows: 0.91 };

const lin = (v) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
/** The color for a load 0..1: { tone: linear r, g, b, cover, glow }. */
export function greenAt(load) { const u = clamp(load); return { tone: GREEN.rest.map((v, i) => mix(lin(v), lin(GREEN.full[i]), u)), cover: mix(...GREEN.cover, u), glow: mix(...GREEN.glow, u ** 1.4) }; }
/** Linear r, g, b to Lab, with its fullness and hue. */
export function lab([r, g, b]) {
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116), x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047), y = f(0.2126 * r + 0.7152 * g + 0.0722 * b), z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883);
  const A = 500 * (x - y), B = 200 * (y - z); return { L: 116 * y - 16, a: A, b: B, chroma: Math.hypot(A, B), hue: ((Math.atan2(B, A) * 180) / Math.PI + 360) % 360 };
}
export const linear = (hex) => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255].map(lin);
/** What a muscle on skin or cloth of this color comes out as at a load, under plain light. */
export function shown(load, under) { const g = greenAt(load); return under.map((v, i) => Math.min(mix(v, g.tone[i], g.cover) + g.tone[i] * g.glow, 1)); }
export const apart = (p, q) => { const [a, b] = [lab(p), lab(q)]; return Math.hypot(a.L - b.L, a.a - b.a, a.b - b.b); };
