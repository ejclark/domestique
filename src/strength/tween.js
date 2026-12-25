/**
 * From one pose to another the way a body moves (the rep loop in card.js,
 * the way-in loop in getin.js). figure.js blend() slides every part in a
 * straight line; a body doesn't move like that, so here:
 *
 * - a limb whose root stays put swings from its joints (a curl's elbow
 *   stays at the ribs, a press's forearm stays upright, a leg extension's
 *   thigh stays on the seat); on a moving body the hand or foot goes
 *   straight to its mark;
 * - a foot that changes place steps: it lifts, travels and lands, and
 *   when both change place they go one after the other;
 * - a foot flat at both ends stays flat; any other turns at the ankle.
 *
 * Both ends are exactly the two poses. Side views only: a front view's
 * joints (figure-views.js) are drawn flat, so it keeps blend().
 */
import { add, sub, len, lerp, lerp2, rad, blend, joints, footOff, FLOOR } from './figure.js';

const SIDES = ['near', 'far'];
/** How far a shoulder may travel and still count as staying put. */
const STILL = 6;
/** A foot moved less than this doesn't step. */
const STEP = 4;
/** How high a stepping foot lifts at most. */
const LIFT = 11;

const degOf = (d) => (Math.atan2(d[1], d[0]) * 180) / Math.PI;
const short = (d) => ((((d % 360) + 540) % 360) - 180);
const smooth = (x) => x * x * (3 - 2 * x);

/** The end of a limb (from root through mid to end) swung part way (u) between its angles in two poses, from this root. */
function swing(A, B, root, u) {
  const read = ([o, m, e]) => { const top = degOf(sub(m, o)); return { top, bend: short(degOf(sub(e, m)) - top), l1: len(sub(m, o)), l2: len(sub(e, m)) }; };
  const [a, b] = [read(A), read(B)];
  const top = a.top + short(b.top - a.top) * u;
  const low = top + lerp(a.bend, b.bend, u);
  const at = (o, deg, l) => add(o, [Math.cos(rad(deg)) * l, Math.sin(rad(deg)) * l]);
  return at(at(root, top, a.l1), low, a.l2);
}

/** A stepping foot's share of the step: one foot goes in the whole of it, two go in turn (first, then second). */
const turnOf = (u, order) => Math.min(Math.max(order === null ? u : u * 2 - order, 0), 1);

/** Where a foot is on its step from a to b at x (0..1): it lifts first, then travels, then lands. */
function step(a, b, x) {
  const high = Math.min(LIFT, 5 + 0.15 * len(sub(b, a)));
  const p = lerp2(a, b, smooth(x));
  return [p[0], p[1] - high * Math.max(Math.sin(Math.PI * x), 0) ** 0.7];
}

/** Is a foot on (or near) the floor in a solved pose? */
const onFloor = (f) => Math.max(f.toe[1], f.heel[1]) > FLOOR - 9;

/** The pose part way (u 0..1) from pose a to pose b. */
export function tween(a, b, u) {
  if (u <= 0) return a;
  if (u >= 1) return b;
  const p = blend(a, b, u);
  const [ja, jb] = [joints(a), joints(b)];
  for (const s of SIDES) p.legs[s].foot = u < 0.5 ? ja[s].foot : jb[s].foot;
  const still = (part) => len(sub(jb[part], ja[part])) <= STILL;
  const both = (s) => onFloor(ja[s]) && onFloor(jb[s]);
  // feet that change place step (from the floor, or up onto a bench), one after the other: the one ahead, the way they travel, goes first
  const steps = SIDES.filter((s) => (both(s) || (!still('hip') && (onFloor(ja[s]) || onFloor(jb[s])))) && Math.abs(jb[s].ankle[0] - ja[s].ankle[0]) > STEP);
  const right = steps.length === 2 && jb.near.ankle[0] > ja.near.ankle[0];
  const first = steps.length === 2 && (ja.far.ankle[0] > ja.near.ankle[0]) === right ? 'far' : 'near';
  const ways = {};
  for (const s of SIDES) {
    ways[s] = steps.includes(s) ? turnOf(u, steps.length === 2 ? (s === first ? 0 : 1) : null) : u;
    if (steps.includes(s)) p.legs[s].ankle = step(ja[s].ankle, jb[s].ankle, ways[s]);
    else if (still('hip') && !both(s) && !a.legs[s].free && !b.legs[s].free) {
      p.legs[s].ankle = swing([ja.hip, ja[s].knee, ja[s].ankle], [jb.hip, jb[s].knee, jb[s].ankle], p.hip, u);
    }
  }
  if (still('shoulder')) {
    const shoulder = joints(p).shoulder;
    for (const s of SIDES) {
      // an arm raised out of the side view at one end (free) swings toward you: seen from the side, straight across
      if (a.arms[s].free || b.arms[s].free) { Object.assign(p.arms[s], { free: true, elbow: lerp2(ja[s].elbow, jb[s].elbow, u), wrist: lerp2(ja[s].wrist, jb[s].wrist, u) }); continue; }
      p.arms[s].wrist = swing([ja.shoulder, ja[s].elbow, ja[s].wrist], [jb.shoulder, jb[s].elbow, jb[s].wrist], shoulder, u);
    }
  }
  // a foot flat at both ends stays flat; any other turns at the ankle as the shin swings
  const j = joints(p);
  for (const s of SIDES) {
    const [f, t] = [ja[s].foot, jb[s].foot];
    if (Math.abs(short(t - f)) < 1) { p.legs[s].foot = f; continue; }
    const off = lerp(footOff(f, ja[s].knee, ja[s].ankle, ja.face), footOff(t, jb[s].knee, jb[s].ankle, jb.face), steps.includes(s) ? smooth(ways[s]) : u);
    p.legs[s].foot = degOf(sub(j[s].ankle, j[s].knee)) - j.face * off;
  }
  return p;
}
