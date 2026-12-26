/**
 * A lying press while the camera swings round: from the side to the lifter's feet and back, in one move. The side hides how far
 * the elbows open, the first thing Eric saw (Dec 24), so the film (film.js) shows the way down from here. The same rep, drawn
 * by angled.js, laid over the side view where the two agree: seen square from the side the body is in the same place, so one
 * takes over from the other while the camera already moves.
 *
 *   turned(move) -> null | { over(at, u, opts) -> { inner, o, box(side) } }   u: 0 from the side .. 1 from the feet
 */
import { angledView, STAND } from './angled.js';
import { camera } from './solid.js';
import { jointsOf, toCard, toSvg, PIC } from './card.js';

/** Where the camera ends up: not quite at the feet, so the bench still shows which way he lies. Degrees. */
const FEET = { round: 14, lift: 30 };
const SIDE = { round: 90, lift: 2 };
/** The first part of the swing in which this view takes over from the flat one. */
const TAKES = 0.05;
/**
 * Is the swing on? Not yet: at the bottom only this view shows, and a fresh reader took it as elbows hanging far below the bench,
 * a risk to the shoulder. On again once a fresh reader sees the right depth in it, or once the side view stays beside it.
 */
export const SWINGS = false;
const lerp = (a, b, u) => a + (b - a) * u;

export function turned(move) {
  if (!move.angled) return null;
  const j = jointsOf(move, 'start');
  const told = { ...STAND, ...move.angled.stand };
  // from the side, shoulder and hip of the two drawings lie on each other
  const cam = camera({ ...told, ...SIDE });
  const [s0, h0] = [toCard(move, j.shoulder), toCard(move, j.hip)];
  const [s1, h1] = [cam.at([...j.shoulder, 20]), cam.at([...j.hip, 14])];
  const k = Math.hypot(s0[0] - h0[0], s0[1] - h0[1]) / Math.hypot(s1[0] - h1[0], s1[1] - h1[1]);
  const [dx, dy] = [s0[0] - s1[0] * k, s0[1] - s1[1] * k];
  /** The part of its own picture that is worth the room: the lifter, wide enough for both weights. */
  const OWN = { top: 34, bottom: 196 };
  return {
    /** @param {number} at the rep @param {number} u how far round @param {{sec: number, phase: Function}} when @returns {{o: number, inner: string, box: (side: number[]) => number[]}} */
    over(at, u, when) {
      const stand = { round: lerp(SIDE.round, FEET.round, u), lift: lerp(SIDE.lift, FEET.lift, u) };
      const prims = angledView(move, at, { ...when, stand, gate: false }).filter((p) => !(p.k === 'rect' && p.rx === 8 && p.w > PIC - 2));
      const o = Math.min(1, u / TAKES);
      return {
        o,
        inner: `<g opacity="${o.toFixed(2)}" transform="translate(${dx.toFixed(2)} ${dy.toFixed(2)}) scale(${k.toFixed(4)})">${prims.map(toSvg).join('')}</g>`,
        box(side) {
          const h = (OWN.bottom - OWN.top) * k;
          const w = (h * side[2]) / side[3];
          const own = [dx + (PIC / 2) * k - w / 2, dy + OWN.top * k, w, h];
          return side.map((v, i) => lerp(v, own[i], u));
        },
      };
    },
  };
}
