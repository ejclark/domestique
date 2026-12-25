/**
 * A ruler for the lift drawings: what angle a joint is really at, where the weight really is, which way a handle
 * points, read off the picture the page draws. technique-truth.test.js holds the readings against each lift's
 * technique sheet (src/strength/technique-sheets/).
 *
 * A picture is flat, a body isn't. A limb has one length, so a limb drawn shorter than it is points partly at you or
 * away: out = sqrt(length² - drawn²). An arm drawn at full length from the side therefore lies flat in the picture,
 * tucked against the ribs, whatever the words beside it say. That is how the bench press of Dec 24 passed every
 * test with "elbows 45°" written over elbows at 19°.
 *
 * Directions, seen from the lifter's place: f = the way the picture runs (screen right, or the body's own front from
 * the front view), u = up, o = out to that arm's own side. Angles in degrees; distances in figure.js units (about 1.1 cm).
 */
import { SEG, worn } from '../../src/strength/figure.js';
import { FRONT } from '../../src/strength/figure-views.js';
import { STANCES, stanceJoints } from '../../src/strength/ink-stance.js';
import { gripOf } from '../../src/strength/grips.js';
import { cardOf, farCard, jointsOf, isSetup } from '../../src/strength/card.js';
import { GEAR } from '../../src/strength/rig.js';

const D = 180 / Math.PI;
const dot = (a, b) => a.reduce((t, x, i) => t + x * b[i], 0);
const size = (a) => Math.hypot(...a);
const minus = (a, b) => a.map((x, i) => x - b[i]);
/** Angle between two directions, 0..180. */
export const between = (a, b) => Math.acos(Math.min(Math.max(dot(a, b) / (size(a) * size(b) || 1), -1), 1)) * D;
const DOWN = [0, -1, 0];
const UP = [0, 1, 0];

/** The part of a limb the picture can't show: how far it points at you or away. Under half a unit is rounding. */
const hidden = (drawn, length) => { const o2 = length ** 2 - drawn ** 2; return o2 > 0.25 ? Math.sqrt(o2) : 0; };

/**
 * The body in three directions, from solved joints (figure.js joints() or figure-views.js frontJoints()).
 * An upper arm is taken to point out from the body and a forearm back in, unless the pose was solved in depth and says so
 * (side.z: { elbow, wrist }, figure.js openArm).
 */
export function solid(j) {
  const front = j.view === 'front';
  const limb = (side) => {
    const s = j[side];
    const sign = side === 'near' ? 1 : -1; // from the front, near is the picture's right
    const seg = (a, b, length, toward) => {
      const [x, y] = minus(b, a);
      const lost = hidden(Math.hypot(x, y), length);
      return front ? [lost * toward.f, -y, x * sign] : [x, -y, lost * toward.o];
    };
    // an arm solved in depth: the far one is drawn a step over so it shows, its own shoulder with it
    const step = s.z && j.near.z && !front ? minus(s.wrist, j.near.wrist) : [0, 0];
    const upper = seg(front ? s.shoulder : [j.shoulder[0] + step[0], j.shoulder[1] + step[1]], s.elbow, SEG.upper, { f: 1, o: 1 });
    const fore = seg(s.elbow, s.wrist, SEG.fore, { f: 1, o: -1 });
    if (s.z && !front) { upper[2] = s.z.elbow; fore[2] = s.z.wrist - s.z.elbow; }
    const thigh = seg(front ? s.hip : j.hip, s.knee, SEG.thigh, { f: 1, o: 1 });
    const shin = seg(s.knee, s.ankle, SEG.shin, { f: -1, o: 0 });
    return { upper, fore, hand: upper.map((x, i) => x + fore[i]), thigh, shin };
  };
  const spine = (a, b, length) => { const [x, y] = minus(b, a); return front ? [hidden(Math.abs(y), length), -y, 0] : [x, -y, 0]; };
  return {
    front, j, face: front ? 1 : j.face,
    low: spine(j.hip, j.mid, SEG.torso), high: spine(j.mid, j.shoulder, SEG.torso), torso: spine(j.hip, j.shoulder, 2 * SEG.torso),
    neck: spine(j.shoulder, j.head, SEG.neck),
    near: limb('near'), far: limb('far'),
  };
}

/**
 * How a dumbbell is drawn: turn = how far its handle points at you (0: its whole length shows, 90: one end), tilt =
 * the handle's angle on the page. Read from the shapes, not from the numbers that made them: a real one is 36 long and
 * 17 high, its two heads 28 apart, so how far apart they are drawn gives the turn.
 */
export function handleOf(load) {
  const heads = load.filter((p) => p[GEAR]?.kind === 'db' && p.k === 'poly' && p.pts.length === 4);
  if (heads.length < 2) return null;
  const [a, b, , d] = heads[0].pts;
  const along = minus(b, a).map((x) => x / (Math.hypot(...minus(b, a)) || 1));
  const mid = (h) => [0, 1].map((k) => h.pts.reduce((t, p) => t + p[k], 0) / 4);
  const high = Math.hypot(...minus(d, a)) || 1;
  const apart = Math.hypot(...minus(mid(heads[1]), mid(heads[0]))) * (17 / high);
  const turn = Math.acos(Math.min(apart / 28, 1)) * D;
  return { turn, tilt: Math.atan2(along[1], along[0]) * D, dir: along };
}

/** The handle as a direction in the body's three directions. */
function handleDir(S, h, side) {
  const flat = Math.cos(h.turn / D);
  const at = Math.sin(h.turn / D);
  const x = h.dir[0] * flat;
  const y = -h.dir[1] * flat;
  return S.front ? [at, y, x * (side === 'near' ? 1 : -1)] : [x, y, at];
}

// Shares of body weight and where each part's middle is (Winter's table, as used in gait labs): enough to say what a stance balances over.
const MASS = { trunk: 0.497, head: 0.081, upper: 0.028, fore: 0.022, thigh: 0.1, shank: 0.0465, foot: 0.0145 };
/** Where the lifter's and the weights' common middle falls along the foot: 0 at the heel, 1 at the toe. Side view only. */
export function balance(j, loads = 0) {
  const mix = (a, b, t) => a[0] + (b[0] - a[0]) * t;
  let sum = MASS.trunk * mix(j.hip, j.shoulder, 0.5) + MASS.head * j.head[0];
  let all = MASS.trunk + MASS.head;
  const feet = [];
  const ground = Math.max(...['near', 'far'].flatMap((side) => [j[side].toe[1], j[side].heel[1]])); // the floor, or the step he stands on
  for (const side of ['near', 'far']) {
    const s = j[side];
    const parts = [[MASS.upper, mix(j.shoulder, s.elbow, 0.44)], [MASS.fore, mix(s.elbow, s.wrist, 0.68)], [MASS.thigh, mix(j.hip, s.knee, 0.43)], [MASS.shank, mix(s.knee, s.ankle, 0.43)], [MASS.foot, mix(s.heel, s.toe, 0.5)], [loads / 2, s.wrist[0]]];
    for (const [m, x] of parts) { sum += m * x; all += m; }
    if (Math.max(s.toe[1], s.heel[1]) > ground - 9) feet.push(s.heel[0], s.toe[0]);
  }
  if (!feet.length) return NaN;
  const [lo, hi] = [Math.min(...feet), Math.max(...feet)];
  const at = (sum / all - lo) / (hi - lo);
  return j.face === 1 ? at : 1 - at;
}

/** Everything the ruler can read. Each: (picture, side) -> number, NaN when this picture can't say. */
export const MEASURES = {
  /** Upper arm to the torso, in space: 0 tucked along the ribs, 90 straight out (or straight up, lying down). */
  armToTorso: ({ S }, s) => between(S[s].upper, S.torso.map((x) => -x)),
  /** Elbow bend: 0 a straight arm. */
  elbowBend: ({ S }, s) => between(S[s].upper, S[s].fore),
  /** Upper arm off hanging straight down. */
  armOffHang: ({ S }, s) => between(S[s].upper, DOWN),
  /** Forearm off upright, seen from the side: the wrist isn't over (or under) the elbow. */
  foreOffUpright: ({ S }, s) => { const v = [S[s].fore[0], S[s].fore[1], 0]; return Math.min(between(v, UP), between(v, DOWN)); },
  /** Where the hand is along the torso: 0 level with the shoulder joint, 1 with the hip joint, under 0 toward the head. */
  handDownTorso: ({ S }, s) => -dot(S[s].hand, S.torso) / size(S.torso) ** 2,
  /** The hand in front of (over, for someone lying down) the shoulder joint, in arm lengths. */
  handFromChest: ({ S }, s) => { const t = S.torso; const n = [t[1] * S.face, -t[0] * S.face, 0].map((x) => x / size(t)); return dot(S[s].hand, n) / (SEG.upper + SEG.fore); },
  /** The hand ahead of the shoulder joint, level with the floor, in units (+ = the way the lifter faces; lying down: toward the feet). */
  handAhead: ({ S }, s) => S[s].hand[0] * S.face,
  /** How far the hand has gone from where the rep began, level with the floor, in units of about 1.1 cm (+ = the way the lifter faces; lying down: toward the feet). */
  travel: ({ S, first }, s) => (S.front ? NaN : (S.j[s].wrist[0] - first.j[s].wrist[0]) * S.face),
  /** Elbow behind the line of the back: + units past the torso's middle line. */
  elbowBehind: ({ S }, s) => { const t = S.torso; const n = [t[1] * S.face, -t[0] * S.face, 0].map((x) => x / size(t)); return -dot(S[s].upper, n); },
  /** Torso off upright: 0 standing tall, 90 level. */
  torsoLean: ({ S }) => between(S.torso, UP) * (S.torso[0] * S.face < 0 ? -1 : 1),
  /** Bend between the lower and the upper back: 0 a flat back. */
  backBend: ({ S }) => between(S.low, S.high),
  /** Head off the line of the back. */
  headOff: ({ S }) => between(S.high, S.neck),
  /** Change since the rep began, for what must stay still. */
  torsoSway: ({ S, first }) => between(S.torso, first.torso),
  armSway: ({ S, first }, s) => between(S[s].upper, first[s].upper),
  kneeBend: ({ S }, s) => between(S[s].thigh, S[s].shin),
  hipBend: ({ S }, s) => 180 - between(S.torso, S[s].thigh),
  /** Thigh off level: + the hip is still higher than the knee, under 0 it has gone below. */
  thighOverLevel: ({ S }, s) => -Math.asin(S[s].thigh[1] / size(S[s].thigh)) * D,
  /** Shin tipped forward over the foot. */
  shinLean: ({ S }, s) => Math.atan2(-S[s].shin[0] * S.face, -S[s].shin[1]) * D,
  /** Heel off what the toes stand on. */
  heelUp: ({ S }, s) => S.j[s].toe[1] - S.j[s].heel[1],
  /** Common middle of the lifter and the weight along the foot: 0 heel, 1 toe. */
  balance: ({ S, loads }) => (S.front ? NaN : balance(S.j, loads)),
  /** The handle off running straight across the lifter, left to right. */
  handleOffAcross: ({ S, load }, s) => { const h = handleOf(load[s]); return h ? Math.min(between(handleDir(S, h, s), [0, 0, 1]), between(handleDir(S, h, s), [0, 0, -1])) : NaN; },
  /** The handle off running front to back (palms in): it has no sideways part. */
  handleSideways: ({ S, load }, s) => { const h = handleOf(load[s]); return h ? 90 - Math.min(between(handleDir(S, h, s), [0, 0, 1]), between(handleDir(S, h, s), [0, 0, -1])) : NaN; },
  /** Hands from each other across the body, in shoulder widths (front view). */
  handsApart: ({ S }) => (S.front ? Math.abs(S.j.near.wrist[0] - S.j.far.wrist[0]) / (2 * FRONT.shoulder) : NaN),
};

/** Readings of the front panel (ink-stance.js), for what a side view hides. NaN for a lift with no panel. */
Object.assign(MEASURES, {
  /** The knee over the foot, from the front: 0 over the ankle, 1 over the toes, under 0 caving in. */
  kneeOverFoot: ({ front }, s) => (front ? (front[s].knee[0] - front[s].ankle[0]) / (front[s].toe[0] - front[s].ankle[0]) : NaN),
  /** Feet from each other, in widths between the shoulder joints. */
  feetApart: ({ front }) => (front ? (front.near.ankle[0] - front.far.ankle[0]) / (front.near.shoulder[0] - front.far.shoulder[0]) : NaN),
  /** Does a limb keep its length once its depth is counted? Units it is off by. */
  limbOff: ({ S }, s) => (S.front ? NaN : Math.max(Math.abs(size(S[s].upper) - SEG.upper), Math.abs(size(S[s].fore) - SEG.fore))),
});

const HELD = { near: [], far: [] };
/** What a card or a rep frame (0..1) shows: the body, and the weight as drawn in each hand. first: the rep's first frame. */
export function picture(move, id, { loads = 0 } = {}) {
  const t = typeof id === 'number' ? id : null;
  const key = t === null ? id : t < 0.5 ? 'start' : farCard(move);
  const j = jointsOf(move, id);
  const drawn = (cardOf(move, key).hold ?? move.hold)(j, isSetup(key) ? 'setup' : key, { loop: t !== null });
  const load = { ...HELD, ...(worn() && j.view !== 'front' ? worn().gear(drawn, j, gripOf(move.id)) : drawn) };
  if (load.over) load.near = [...load.near, ...load.over];
  return { S: solid(j), first: solid(jointsOf(move, 0)), front: STANCES[move.id]?.stance ? stanceJoints(move.id) : null, load, loads };
}
