/**
 * From one pose to another the way a body moves (the rep loop in card.ts,
 * the way-in loop in getin.ts). figure.ts blend() slides every part in a
 * straight line; a body doesn't move like that, so here:
 *
 * - a limb whose root stays put swings from its joints (a curl's elbow
 *   stays at the ribs, a press's forearm stays upright, a leg extension's
 *   thigh stays on the seat); on a moving body the hand or foot goes
 *   straight to its mark;
 * - a foot that changes place steps: it lifts, travels and lands, and
 *   when both change place they go one after the other;
 * - a foot that steps back to take a lunge lands before the body drops onto it,
 *   and until then the hips stay over the foot that is standing;
 * - a back that leans on a bench edge at both ends (pose.edge) turns on that
 *   edge, neither sliding along it nor sinking in (a hip thrust);
 * - a foot flat at both ends stays flat; a heel that rises turns on its
 *   toes, which stay put; any other foot turns at the ankle;
 * - an arm that hangs long at both ends stays long (a deadlift's elbows
 *   don't fold on the way down);
 * - a bar goes round the knees, not through them (pose.round, both ends);
 * - a weight pressed overhead goes up past the face, not out in front of it;
 * - a body that sits down or stands up tips forward over its feet on the way
 *   (pose.nod on the pose it arrives at: how many degrees at most), or it would
 *   fall back onto the bench.
 *
 * Both ends are exactly the two poses. tween() is for side views;
 * tweenFront() moves a front view, its arms on arcs about the shoulders.
 */
import { add, sub, len, lerp, lerp2, rad, blend, joints, legGap, footOff, FLOOR, SEG } from './figure.ts';
import { frontJoints } from './figure-views.ts';
import type { Pose } from './figure.ts';

const SIDES = ['near', 'far'];
/** How far a shoulder may travel and still count as staying put. */
const STILL = 6;
/** A foot moved less than this doesn't step. */
const STEP = 4;
/** How far an elbow may be bent (degrees) and still be a long, hanging arm. */
const LONG = 22;
/** A weight this close to the front of the legs at both ends slides along them (a Romanian deadlift). */
const REST = 5;
/** A drop of the hips this deep onto a foot that steps is a lunge: the foot lands at LAND of the way. */
const LUNGE = 15;
const LAND = 0.55;
/**
 * How the body follows that foot, as powers of the way down: the hips go back slowly until it lands (a third of the way),
 * sink about halfway while the leg reaches, and the chest leans first. Anyone whose hips went back evenly would sit down on air.
 */
const FOLLOW = { back: 1.8, down: 1.12, lean: 0.65 };
/** How straight up a press overhead goes (0: the arc about the shoulder, 1: a straight line). */
const UPRIGHT = 0.55;
/** How high a stepping foot lifts at most. */
const LIFT = 11;

const degOf = (d) => (Math.atan2(d[1], d[0]) * 180) / Math.PI;
const short = (d) => ((((d % 360) + 540) % 360) - 180);
const smooth = (x) => x * x * (3 - 2 * x);

/** A hanging hand kept against the legs when it is there at both ends (gaps): the long arm turns back until it is. */
function alongLegs(w, j, gaps: [number, number], u) {
  if (Math.min(...gaps) < 0 || Math.max(...gaps) > REST) return w;
  const [d, r, want] = [sub(w, j.shoulder), len(sub(w, j.shoulder)), lerp(...gaps, u)];
  const at = (deg) => { const t = degOf(d) + deg * j.face; return add(j.shoulder, [Math.cos(rad(t)) * r, Math.sin(rad(t)) * r]); };
  let k = 0;
  while (k < 20 && legGap(j, at(k + 0.25)) >= want) k += 0.25;
  return at(k);
}

/** A hand that holds a bar goes round the front of the knees (pose.round): the arm swings forward, as long as it was, until it is clear of them. */
function roundLegs(w, j, gap) {
  const [d, r] = [sub(w, j.shoulder), len(sub(w, j.shoulder))];
  const at = (deg) => { const t = degOf(d) - deg * j.face; return add(j.shoulder, [Math.cos(rad(t)) * r, Math.sin(rad(t)) * r]); };
  let k = 0;
  const clear = (p) => Math.min(legGap(j, p), legGap({ ...j, near: j.far }, p)); // the bar is wide: it has both legs to clear
  while (k < 45 && clear(at(k)) < gap) k += 0.25;
  return at(k);
}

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

/** How far an arm is bent off straight, in degrees. */
const bent = (j, s) => Math.abs(short(degOf(sub(j[s].wrist, j[s].elbow)) - degOf(sub(j[s].elbow, j.shoulder))));

/** Is this a press overhead: a hand by the shoulder at one end, well above the head at the other? */
function overhead(ja, jb, s) {
  const [lo, hi] = ja[s].wrist[1] > jb[s].wrist[1] ? [ja, jb] : [jb, ja];
  return hi[s].wrist[1] < hi.head[1] - 20 && len(sub(lo[s].wrist, lo.shoulder)) < 30 && Math.abs(hi[s].wrist[0] - hi.shoulder[0]) < 12;
}

/** Is a foot on (or near) the floor in a solved pose? */
const onFloor = (f) => Math.max(f.toe[1], f.heel[1]) > FLOOR - 9;

/** Does the body drop onto one foot that steps (a lunge)? */
function lunges(ja, jb) {
  if (jb.hip[1] < ja.hip[1] + LUNGE) return false;
  return SIDES.filter((s) => onFloor(ja[s]) && onFloor(jb[s]) && Math.abs(jb[s].ankle[0] - ja[s].ankle[0]) > STEP).length === 1;
}

/** The pose part way (u 0..1) from pose a to pose b. */
export function tween(a: Pose, b: Pose, u: number): Pose {
  if (u <= 0) return a;
  if (u >= 1) return b;
  const [ja, jb] = [joints(a), joints(b)];
  if (jb.hip[1] < ja.hip[1] - LUNGE && lunges(jb, ja)) return tween(b, a, 1 - u); // standing up out of a lunge: the way down, backwards
  const still = (part) => len(sub(jb[part], ja[part])) <= STILL;
  const p = blend(a, b, u);
  const nod = (b.nod ?? 0) * Math.sin(Math.PI * u) * ja.face;
  if (nod) { p.lean += nod; p.upper += nod; }
  const lunge = lunges(ja, jb);
  if (SIDES.every((s) => len(sub(ja[s].ankle, jb[s].ankle)) < 1 && len(sub(ja.hip, ja[s].ankle)) > 79 && len(sub(jb.hip, jb[s].ankle)) > 79) && !still('hip')) {
    // a stiff body tipping over its feet (a push-up): the hips go round the ankle, so the knees stay straight
    const [x, y] = [sub(ja.hip, ja.near.ankle), sub(jb.hip, jb.near.ankle)];
    const [at, r] = [degOf(x) + short(degOf(y) - degOf(x)) * u, lerp(len(x), len(y), u)];
    p.hip = add(ja.near.ankle, [Math.cos(rad(at)) * r, Math.sin(rad(at)) * r]);
  }
  if (a.edge && b.edge) { // where on the back the edge touches, read off each end: s up from the hips, o out behind
    const on = (q) => { const [x, y] = sub(q.edge, q.hip); const [s, c] = [Math.sin(rad(q.lean)), Math.cos(rad(q.lean))]; return [x * s - y * c, -x * c - y * s]; };
    const [along, out] = lerp2(on(a), on(b), u);
    const [s, c] = [Math.sin(rad(p.lean)), Math.cos(rad(p.lean))];
    p.hip = sub(lerp2(a.edge, b.edge, u), [along * s - out * c, -along * c - out * s]);
  }
  if (lunge) { // the step first, then the weight onto it
    p.hip = [lerp(ja.hip[0], jb.hip[0], u ** FOLLOW.back), lerp(ja.hip[1], jb.hip[1], u ** FOLLOW.down)];
    const lean = u ** FOLLOW.lean;
    Object.assign(p, { lean: lerp(a.lean, b.lean, lean), upper: lerp(a.upper ?? a.lean, b.upper ?? b.lean, lean) });
  }
  for (const s of SIDES) p.legs[s].foot = u < 0.5 ? ja[s].foot : jb[s].foot;
  const both = (s) => onFloor(ja[s]) && onFloor(jb[s]);
  // feet that change place step (from the floor, or up onto a bench), one after the other: the one ahead, the way they travel, goes first
  const steps = SIDES.filter((s) => (both(s) || (!still('hip') && (onFloor(ja[s]) || onFloor(jb[s])))) && Math.abs(jb[s].ankle[0] - ja[s].ankle[0]) > STEP);
  const right = steps.length === 2 && jb.near.ankle[0] > ja.near.ankle[0];
  const first = steps.length === 2 && (ja.far.ankle[0] > ja.near.ankle[0]) === right ? 'far' : 'near';
  const ways: Loose = {};
  for (const s of SIDES) {
    ways[s] = steps.includes(s) ? turnOf(lunge ? Math.min(u / LAND, 1) : u, steps.length === 2 ? (s === first ? 0 : 1) : null) : u;
    if (steps.includes(s)) p.legs[s].ankle = step(ja[s].ankle, jb[s].ankle, ways[s]);
    else if (still('hip') && !both(s) && !a.legs[s].free && !b.legs[s].free) {
      p.legs[s].ankle = swing([ja.hip, ja[s].knee, ja[s].ankle], [jb.hip, jb[s].knee, jb[s].ankle], p.hip, u);
    }
  }
  if (still('shoulder')) {
    const shoulder = joints(p).shoulder;
    for (const s of SIDES) {
      const [pa, pb] = [a.arms[s].press, b.arms[s].press];
      if (pa && pb) continue; // blend() solved it in depth
      // an arm raised out of the side view at one end (free, or a press's open elbow) swings toward you: seen from the side, straight across
      if (a.arms[s].free || b.arms[s].free || pa || pb) { Object.assign(p.arms[s], { free: true, elbow: lerp2(ja[s].elbow, jb[s].elbow, u), wrist: lerp2(ja[s].wrist, jb[s].wrist, u) }); continue; }
      const arc = swing([ja.shoulder, ja[s].elbow, ja[s].wrist], [jb.shoulder, jb[s].elbow, jb[s].wrist], shoulder, u);
      p.arms[s].wrist = overhead(ja, jb, s) ? lerp2(arc, p.arms[s].wrist, UPRIGHT) : arc;
    }
  } else {
    // the body moves and the arms only hang: they stay long
    const now = joints(p);
    for (const s of SIDES) if (!a.arms[s].free && !b.arms[s].free && Math.max(bent(ja, s), bent(jb, s)) < LONG) {
      const w = swing([ja.shoulder, ja[s].elbow, ja[s].wrist], [jb.shoulder, jb[s].elbow, jb[s].wrist], now.shoulder, u);
      p.arms[s].wrist = alongLegs(w, now, [legGap(ja, ja[s].wrist), legGap(jb, jb[s].wrist)], u);
    }
  }
  const together = (q) => len(sub(q.near.wrist, q.far.wrist)) < 12;
  if (a.round && b.round && together(ja) && together(jb)) {
    const gaps: [number, number] = [legGap(ja, ja.near.wrist), legGap(jb, jb.near.wrist)];
    if (Math.min(...gaps) >= 0) { // both hands are on the one bar: the far one goes along
      const w = roundLegs(p.arms.near.wrist, joints(p), Math.min(1, lerp(...gaps, u)));
      p.arms.far.wrist = add(p.arms.far.wrist, sub(w, p.arms.near.wrist));
      p.arms.near.wrist = w;
    }
  }
  // a foot flat at both ends stays flat; any other turns at the ankle as the shin swings
  const j = joints(p);
  for (const s of SIDES) {
    const [f, t] = [ja[s].foot, jb[s].foot];
    if (Math.abs(short(t - f)) < 1) { p.legs[s].foot = f; continue; }
    if (both(s) && len(sub(ja[s].toe, jb[s].toe)) < 1) { // the heel rises: the foot turns on its toes
      const foot = f + short(t - f) * u;
      p.legs[s] = { ...p.legs[s], foot, ankle: sub(lerp2(ja[s].toe, jb[s].toe, u), [Math.cos(rad(foot)) * SEG.foot, Math.sin(rad(foot)) * SEG.foot]) };
      continue;
    }
    if (lunge && steps.includes(s)) { p.legs[s].foot = f + short(t - f) * smooth(ways[s]); continue; } // it lands on its toes and stays so
    const off = lerp(footOff(f, ja[s].knee, ja[s].ankle, ja.face), footOff(t, jb[s].knee, jb[s].ankle, jb.face), steps.includes(s) ? smooth(ways[s]) : u);
    p.legs[s].foot = degOf(sub(j[s].ankle, j[s].knee)) - j.face * off;
  }
  return p;
}

/** A front view part way (u 0..1): as blend(), but each hand goes round its own shoulder, so an arm raised to the side keeps its length. */
export function tweenFront(a, b, u) {
  const p = blend(a, b, u);
  if (u <= 0 || u >= 1) return p;
  const [ja, jb, j] = [frontJoints(a), frontJoints(b), frontJoints(p)];
  for (const s of SIDES) {
    const [x, y] = [sub(ja[s].wrist, ja[s].shoulder), sub(jb[s].wrist, jb[s].shoulder)];
    if (Math.min(len(x), len(y)) < 45) continue; // an arm that points at you at one end opens straight across
    const [at, r] = [degOf(x) + short(degOf(y) - degOf(x)) * u, lerp(len(x), len(y), u)];
    p.arms[s].wrist = add(j[s].shoulder, [Math.cos(rad(at)) * r, Math.sin(rad(at)) * r]);
  }
  return p;
}
