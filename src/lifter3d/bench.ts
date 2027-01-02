/**
 * An adjustable bench: a back pad and a seat, each on its own notches. Sizes in metres. Our own plain shape, no maker's.
 * The hinge between seat and back is the origin along the bench (x 0); the head end is +x.
 */
import { rad } from './maths.ts';

/** The same notches as strength/gear-draw.ts, copied: importing them from there downloads 60 files (a test keeps the two alike). */
export const BACK_NOTCHES = [0, 15, 30, 45, 60, 75, 85];
export const SEAT_NOTCHES = [-15, 0, 10, 20];
/** All sizes of the bench, so that another bench is another set of these. feet: where its two feet stand, along it and high, the head end's first: read off photographs. */
export const BENCH = { top: 0.424, long: 1.295, wide: 0.299, foot: 0.658, back: 0.914, seat: 0.33, gap: 0.04, thick: 0.062, feet: { back: [0.8, 0.052], seat: [-0.222, 0.05] } };
const nearest = (list, d) => list.reduce((a, b) => (Math.abs(b - d) < Math.abs(a - d) ? b : a));
/** The notch each part sits in for the angles a lift asks for. */
export const notched = ({ incline = 0, seat = 0 }: { incline?: number; seat?: number } = {}) => ({ back: nearest(BACK_NOTCHES, incline), seat: nearest(SEAT_NOTCHES, seat) });
/** The top face of a pad tipped up d degrees, as a line in the side view: from the hinge, along, and which way is up. */
export function lineAt(name, d) {
  const g = BENCH.gap / 2, dir = name === 'back' ? 1 : -1, c = Math.cos(rad(d)), s = Math.sin(rad(d)), along = [dir * c, s, 0];
  return { from: [along[0] * g, BENCH.top + along[1] * g, 0], along, up: [-dir * s, c, 0], long: BENCH[name], deg: d };
}
/** Both pads, each in the notch nearest to what a lift asks for: { back, seat }, lines as above. */
export function pads(set = {}) { const { back, seat } = notched(set); return { back: lineAt('back', back), seat: lineAt('seat', seat) }; }
