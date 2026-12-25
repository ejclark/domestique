/**
 * An adjustable bench: a back pad and a seat, each on its own notches. Sizes in metres. Our own plain shape, no maker's.
 * The hinge between seat and back is the origin along the bench (x 0); the head end is +x.
 */
import { rad } from './maths.js';

/** The same notches as strength/gear-draw.js, copied: importing them from there downloads 60 files (a test keeps the two alike). */
export const BACK_NOTCHES = [0, 15, 30, 45, 60, 75, 85];
export const SEAT_NOTCHES = [-15, 0, 10, 20];
export const BENCH = { top: 0.424, long: 1.295, wide: 0.299, foot: 0.658, back: 0.914, seat: 0.33, gap: 0.04, thick: 0.062 };
const nearest = (list, d) => list.reduce((a, b) => (Math.abs(b - d) < Math.abs(a - d) ? b : a));
/** The notch each part sits in for the angles a lift asks for. */
export const notched = ({ incline = 0, seat = 0 } = {}) => ({ back: nearest(BACK_NOTCHES, incline), seat: nearest(SEAT_NOTCHES, seat) });
/**
 * The top face of each pad as a line in the side view: from the hinge, along, and which way is up.
 * @returns {{ back: {from:number[], along:number[], up:number[], long:number}, seat: object }}
 */
export function pads(set = {}) {
  const { back, seat } = notched(set), g = BENCH.gap / 2;
  const line = (d, dir, long) => { const c = Math.cos(rad(d)), s = Math.sin(rad(d)), along = [dir * c, s, 0], up = [-dir * s, c, 0]; return { from: [along[0] * g, BENCH.top + along[1] * g, 0], along, up, long, deg: d }; };
  return { back: line(back, 1, BENCH.back), seat: line(seat, -1, BENCH.seat) };
}
