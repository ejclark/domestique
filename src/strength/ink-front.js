/**
 * The ink figure seen from the front: the same body as figure-ink.js, turned to
 * face you, on the joints figure-views.js frontJoints() solved. Both sides are
 * equally near, so both are bright. It returns frontBody()'s groups in its order
 * (legs, then the trunk over them, then the arms), and only paints.
 *
 * On each side "out" is away from the middle, so one profile serves both. A
 * torso bent toward you is shorter but no narrower, and a bowed head shows its
 * crown, the band riding low.
 */
import { add, sub, mul, unit, lerp2, len } from './figure.js';
import { smooth, along, limb } from './anatomy.js';
import { path, brush, press, edged, solid, grain } from './ink-brush.js';
import { lit } from './ink-muscle.js';
import { wake, TAIL_LAG } from './ink-cloth.js';
import { FRONT } from './figure-views.js';

/** +1 for the lifter's side on the right of the picture, -1 for the left: the way "out" points. */
const OUT = { near: 1, far: -1 };
const ink = (pts, w, peak = 0.45) => path(brush(smooth(pts, 6), press(w, peak)), 'bg');

/** One leg: thigh, shin and shoe, toes a little out. */
function legFront(s, o) {
  const th = along(s.hip, s.knee, o);
  const sh = along(s.knee, s.ankle, o);
  const [x, y] = s.ankle;
  const [l, r] = [Math.min(s.heel[0], s.toe[0]) - 3.4, Math.max(s.heel[0], s.toe[0]) + 3.2];
  const sole = Math.max(y + 4.4, s.toe[1] + 2);
  return {
    th, sh,
    thigh: limb(th, [[-0.1, 2.5, 5], [0.08, 7, 7], [0.34, 8.3, 7.2], [0.64, 6.9, 6.2], [0.88, 5.4, 5], [1.03, 4.9, 4.6]]),
    shin: limb(sh, [[-0.04, 4.6, 4.4], [0.13, 5, 4.7], [0.3, 5.9, 5.3], [0.46, 5, 5.2], [0.74, 3.4, 3.5], [1, 3, 3]]),
    shoe: smooth([[x - 3.7, y - 5], [x + 3.7, y - 5], [r - 1.2, y - 0.4], [r, sole - 1.6], [r - 2, sole], [l + 2, sole], [l, sole - 1.6], [l + 1.2, y - 0.4]], 3, true),
  };
}

function legInk(s, o, tone) {
  const L = legFront(s, o);
  if (tone === 'ghost') return [L.thigh, L.shin, L.shoe].map((p) => path(p, tone));
  const hem = smooth([[-0.08, 4], [0.07, 8.5], [0.34, 9.4], [0.52, 9]].map(([u, f]) => L.th.at(u, f)), 4);
  const inner = smooth([[0.55, -7.6], [0.34, -8.2], [0.06, -8.2], [-0.1, -7]].map(([u, f]) => L.th.at(u, f)), 4);
  return [
    ...solid([L.shin, L.thigh, L.shoe], tone), // one leg, hip to toe, with one edge round it
    path([...hem, ...inner], 'far', { stroke: 'bg', sw: 2.4, under: true }), // shorts to mid-thigh, a clean hem
    ...grain(L.th, [[0.18, 0.5, 2.6, 4.2, 1.4, 0.4]]), // one fold
    ink([L.sh.at(-0.03, 3.4), L.sh.at(0.09, 1.6), L.sh.at(0.09, -1.6), L.sh.at(-0.03, -3.2)], 1.3, 0.5), // under the kneecap
    ...grain(L.sh, [[0.16, 0.62, -3, -1.4, 1.3, -0.4]]),
  ];
}

/** The trunk's frame: at(v, x, up): v from the hips (0) to the shoulders (1), x toward the picture's right, up in plain units. */
function trunkFront(j) {
  const d = unit(sub(j.shoulder, j.hip));
  const n = [-d[1], d[0]];
  const w = Math.min(len(sub(j.near.shoulder, j.far.shoulder)) / (2 * FRONT.shoulder), 1); // turned a little away: narrower
  const at = (v, x, up = 0) => add(lerp2(j.hip, j.shoulder, v), add(mul(n, x * w), mul(d, up)));
  const tall = Math.min(len(sub(j.shoulder, j.hip)) / 48, 1);
  const rows = [[0, 12, -3], [0, 16.4, 0], [0.14, 16.8, 0], [0.4, 13.4, 0], [0.64, 15.6, 0], [0.84, 17.6, 0], [1, 16.4, 0], [1, 13, 4], [1, 7, 7], [1, 4.4, 10.5]];
  const ring = (list) => smooth([...list.map(([v, x, u]) => at(v, x, u)), ...[...list].reverse().map(([v, x, u]) => at(v, -x, u))], 3, true);
  return { at, tall, outline: ring(rows), seat: ring([[0, 1.2, -10.5], [0, 8, -10], [0, 16, -9], [0, 21.2, -6], [0, 20, -1.5], [0.06, 18.3, 0], [0.13, 17.2, 0], [0.16, 15, 0], [0.16, 6, 0]]) };
}

/** Neck and head, with a plain face. bow: how far the head hangs toward you, 0 upright .. 1. */
function headFront(j) {
  const v = sub(j.head, j.nape ?? j.shoulder);
  const base = j.nape ? lerp2(j.nape, j.shoulder, 0.55) : j.shoulder;
  const d = unit(v);
  const n = [-d[1], d[0]];
  const at = (up, x) => add(j.head, add(mul(d, up), mul(n, x)));
  const bow = Math.min(Math.max((1 - len(v) / 15) / 0.7, 0), 1);
  const half = [[10.8, 3.4], [8.4, 6.8], [3.6, 8.5], [-0.8, 8.3], [-4.6 + bow, 7 + bow], [-8 + bow * 1.4, 4.6 + bow], [-9.9 + bow * 1.6, 1.8]];
  const b = 5.8 - 7.6 * bow; // the band rides lower on a bowed head
  const sag = 0.9 + 2.2 * bow;
  return {
    at, bow, d,
    neck: smooth([add(base, mul(n, -6.4)), at(-9, -4.9), at(-3, -4.9), at(-3, 4.9), at(-9, 4.9), add(base, mul(n, 6.4))], 3, true),
    skull: smooth([...half.map(([u, x]) => at(u, x)), ...[...half].reverse().map(([u, x]) => at(u, -x))], 3, true),
    band: [at(b + 0.7, -8.2), at(b - sag * 0.7, -4.6), at(b - sag, 0), at(b - sag * 0.7, 4.6), at(b + 0.7, 8.2)],
    knot: at(b + 0.6, -9.3),
  };
}

/** Brows, nose and mouth: gone when the head is bowed and you see its crown. */
function face(H) {
  if (H.bow > 0.35) return [];
  const down = -3 * H.bow;
  const s = (list, w, peak = 0.5) => ink(list.map(([u, x]) => H.at(u + down, x)), w, peak);
  return [
    ...[1, -1].map((o) => s([[1.5, o * 1.9], [2, o * 3.4], [1.3, o * 5.2]], 1.6, 0.4)),
    s([[1, 0.9], [-1.4, 1.2], [-2.2, 1.9], [-2.6, 0.2], [-2.3, -1.4]], 1.1, 0.6),
    s([[-5.2, -2.2], [-5.6, 0], [-5.2, 2.2]], 1.4),
  ];
}

/** A short, foreshortened bone: two rounds and what is between them, no muscle shape to squash. */
function stub(a, b, ra, rb) {
  const t = Math.atan2(b[1] - a[1], b[0] - a[0]);
  const arc = (c, r, from) => Array.from({ length: 9 }, (_, i) => { const q = from + (Math.PI * i) / 8; return add(c, [Math.cos(q) * r, Math.sin(q) * r]); });
  return [...arc(b, rb, t - Math.PI / 2), ...arc(a, ra, t + Math.PI / 2)];
}
const SHORT = 20;

/** Upper arm and forearm. An arm pointing at you is nearer, so drawn a little larger. */
function armFront(s, o) {
  const k = s.ahead ? 1.12 : 1;
  const r = (rows) => rows.map(([u, a, b]) => [u, a * k, b * k]);
  const up = along(s.shoulder, s.elbow, o);
  const fo = along(s.elbow, s.wrist, o);
  const [short1, short2] = [len(sub(s.elbow, s.shoulder)) < SHORT, len(sub(s.wrist, s.elbow)) < SHORT];
  return {
    up, fo, plain: short1,
    upper: short1 ? stub(s.shoulder, s.elbow, 6.4, 5.2) : limb(up, r([[-0.23, 1.8, 1.4], [-0.16, 4.6, 3.6], [0.02, 6.2, 5], [0.22, 6.1, 5.1], [0.42, 5, 5.3], [0.64, 4.6, 5.2], [0.86, 3.9, 4.2], [1.04, 3.6, 3.7]])),
    fore: short2 ? stub(s.elbow, s.wrist, 4.8, 4.4) : limb(fo, r([[-0.06, 3.8, 3.6], [0.14, 4.9, 4.6], [0.34, 4.6, 4.3], [0.6, 3.5, 3.4], [0.82, 2.8, 2.8], [1, 2.7, 2.7]])),
  };
}

/**
 * A hand from the front, about the wrist point. closed: round a handle. Palms in
 * show the thumb side, the grip open toward the body; palms back or down show
 * four knuckles in a row across the handle.
 */
function handFront(s, o, { grip, closed, tone }) {
  const { d, n } = along(s.elbow, s.wrist, o);
  const lay = tone === 'ghost' ? (p) => [path(p, tone)] : (p) => edged(p, tone);
  const line = (pts, w) => ({ k: 'line', pts, w, c: 'bg' });
  if (!closed) {
    const at = (a, b) => add(s.wrist, add(mul(d, a), mul(n, b)));
    return [...lay(smooth([at(-4, 2.6), at(1, 3.6), at(6, 3.2), at(10.4, 1.6), at(10.4, -1.4), at(6, -3), at(1, -4.4), at(-4, -2.6)], 3, true)),
      ...(tone === 'ghost' ? [] : [1.8, 0.1, -1.6].map((x) => line([at(4.8, x), at(9.4, x * 0.7)], 0.8)))];
  }
  if (grip === 'in') {
    const at = (a, b) => add(s.wrist, add(mul(d, a), mul(n, -b))); // b: toward the palm, which faces the body
    const fingers = smooth([at(4.8, -3.4), at(7, -0.2), at(6.2, 3.8), at(2.8, 5.9), at(-0.8, 5.2)], 5);
    const thumb = smooth([at(-5.4, 0.8), at(-3.6, 3.8), at(-0.6, 5.4), at(2.2, 4.8)], 5);
    const palm = smooth([at(-8.4, 2.7), at(-5, 2.7), at(-2.6, 0.4), at(1.6, -1), at(5, 0.4), at(7, -1.4), at(5.6, -5.2), at(1, -6.2), at(-4.4, -4.8), at(-8.4, -2.9)], 3, true);
    if (tone === 'ghost') return [path(palm, tone), { k: 'line', pts: fingers, w: 4, c: tone }];
    return [...edged(palm, tone), { k: 'circle', at: s.wrist, r: 2.5, c: 'kit', stroke: 'bg', sw: 1.6 },
      line(fingers, 6), { k: 'line', pts: fingers, w: 4, c: tone }, line(thumb, 5.8), { k: 'line', pts: thumb, w: 3.6, c: tone }];
  }
  // knuckles: across the picture when the arm points at you, else across the end of the forearm
  const [a, b] = s.ahead ? [[0, 1], [o, 0]] : [d, n];
  const k = s.ahead ? 1.2 : 1;
  const at = (down, out) => add(s.wrist, add(mul(a, down * k), mul(b, out * k)));
  const fist = smooth([at(-4.6, -4.6), at(-5, 0), at(-4.6, 4.8), at(0, 6.2), at(4.2, 5.2), at(4.8, 0), at(4.2, -5), at(0, -6)], 3, true);
  if (tone === 'ghost') return [path(fist, tone)];
  return [...edged(fist, tone), ...[-2.9, 0.1, 3.1].map((x) => line([at(-3.4, x), at(2.2, x)], 1)),
    path(brush(smooth([at(3.6, -5.4), at(4.4, -1.6), at(3.6, 2.4)], 5), () => 3.6 * k), tone, { stroke: 'bg', sw: 1.8, under: true })]; // the thumb, under the fingers
}

function armInk(s, o, told, tone) {
  const A = armFront(s, o);
  const h = handFront(s, o, { ...told, closed: told.grip !== 'open' && told.grip !== 'flat', tone });
  if (tone === 'ghost') return [path(A.upper, tone), path(A.fore, tone), ...h];
  return [...solid([A.upper, stub(add(s.elbow, [0, -0.1]), s.elbow, 3.7, 3.7), A.fore], tone),
    ...(A.plain ? [] : grain(A.up, [[0.1, 0.5, -3.8, 0.4, 1.4, 0.4], [0.5, 0.92, 2.6, 2.2, 1.3, 0.5]])), // under the shoulder cap; between biceps and triceps
    ...h];
}

/** The band's ends: tucked out of sight while the head is still, out to one side when it travels. */
function tails(j, motion) {
  if (!motion) return [];
  const at = (s) => headFront(motion.at(s)).knot;
  const now = at(motion.sec);
  const far = len(sub(at(motion.sec - TAIL_LAG), now));
  if (far < 2) return [];
  const pts = Array.from({ length: 7 }, (_, i) => add(at(motion.sec - (TAIL_LAG * i) / 6), [-1.6 * i, 0.5 * i]));
  return [path(brush(smooth(pts, 3), () => 3.2), 'mood')];
}

export function frontInk(j, { tone = 'body', ...told } = {}) {
  const T = trunkFront(j);
  const H = headFront(j);
  const sides = ['far', 'near'];
  const legs = sides.flatMap((s) => legInk(j[s], OUT[s], tone));
  const arms = sides.flatMap((s) => armInk(j[s], OUT[s], j.nape && s === 'far' ? { ...told, grip: 'down' } : told, tone)); // facing(): the far hand grips the door frame
  if (tone === 'ghost') return { farArm: [], farLeg: legs, trunk: [H.neck, T.outline, H.skull].map((p) => path(p, tone)), nearLeg: [], nearArm: arms };
  const loaded = ['near', 'far', 'over'].some((s) => told.load?.[s]?.length);
  const strokes = told.motion && loaded ? sides.flatMap((s) => wake((t) => told.motion.at(t)[s].wrist, told.motion.sec)) : [];
  const s = (list, w, peak) => ink(list.map((q) => T.at(...q)), w, peak);
  const both = (list, w, peak) => [1, -1].map((o) => s(list.map(([v, x, u]) => [v, x * o, u]), w, peak));
  return {
    farArm: [], farLeg: legs,
    trunk: [
      ...tails(j, told.motion),
      ...edged(H.neck, tone), ...edged(T.outline, tone), path(H.neck, tone),
      path(T.seat, 'far'),
      s([[0.14, -16.4, 0.4], [0.13, 0, 0.4], [0.14, 16.4, 0.4]], 1.7, 0.5), // waistband
      ...both([[1, 1.6, 0.6], [1, 6, 1.6], [1, 11.5, 3.4]], 1.3), // collarbones
      ...both([[0.86, 13.4], [0.72, 9], [0.7, 1.6]], 1.9, 0.5), // under the chest
      ...(T.tall > 0.85 ? [s([[0.62, 0], [0.42, 0.3], [0.24, 0]], 1.3, 0.4), ...both([[0.56, 10.6], [0.4, 9], [0.24, 10.2]], 1.2)] : []), // the middle line, the waist
      ...edged(H.skull, tone), ...face(H),
      ...(H.bow < 0.4 ? [] : [ink([H.at(9, 0), H.at(6, 0.2), H.at(2.6, 0)], 1, 0.5)]), // the crown's parting
      path(brush(smooth([H.knot, add(H.knot, [-1.7, 3.4]), add(H.knot, [-1.1, 6.6])], 4), (u) => 2.8 - 0.4 * u), 'mood', { o: 0.75 }), // one short end behind the ear
      path(brush(smooth(H.band, 5), () => 3), 'mood'),
      { k: 'circle', at: H.knot, r: 1.9, c: 'mood' },
    ],
    nearLeg: strokes, nearArm: arms,
  };
}

/** Side-view joints read as a figure facing you (the lean-away raise: one arm to a door frame): shoulders and hips given their width, every solved joint kept. */
export function facing(j) {
  const d = unit(sub(j.shoulder, j.hip));
  const n = [-d[1], d[0]];
  const w = 10;
  const c = add(j.shoulder, mul(n, -w + 2.5));
  return {
    ...j, view: 'front', face: 1, shoulder: c, nape: j.shoulder,
    near: { ...j.near, hip: add(j.hip, mul(n, 6)), shoulder: j.shoulder },
    far: { ...j.far, hip: add(j.hip, mul(n, -8)), shoulder: add(c, mul(n, -w)) },
  };
}

const row = (at, rows) => smooth([...rows.map(([u, , o]) => at(u, o)), ...[...rows].reverse().map(([u, i]) => at(u, i))], 3, true);
/** Working muscles from the front, on one side: s that side's joints, o the way out. */
const MUSCLES = {
  delts: (j, s, o) => row(armFront(s, o).up.at, [[-0.14, -2.4, 3], [0.02, -4, 5.6], [0.2, -3.6, 5.6], [0.36, -1.6, 4.4], [0.48, 0, 2.6]]),
  biceps: (j, s, o) => row(armFront(s, o).up.at, [[0.26, -3.4, 1.4], [0.45, -4.6, 1.6], [0.66, -4.6, 1.6], [0.88, -3.4, 0.6]]),
  triceps: (j, s, o) => row(armFront(s, o).up.at, [[0.3, 1.8, 4.8], [0.5, 1.6, 4.4], [0.7, 1.4, 4], [0.92, 0.8, 3]]),
  chest: (j, s, o) => row((v, x) => trunkFront(j).at(v, x * o), [[0.7, 1.4, 8], [0.76, 1.1, 11.6], [0.86, 1.1, 13.4], [0.95, 1.2, 13], [1, 2, 9]]),
  back: (j, s, o) => row((v, x) => trunkFront(j).at(v, x * o), [[0.4, 11.4, 12.4], [0.56, 11, 14], [0.72, 11.6, 15.8], [0.86, 13.4, 16.8]]),
  quads: (j, s, o) => row(legFront(s, o).th.at, [[0.12, -4, 5], [0.35, -5.6, 7.2], [0.62, -5, 6.2], [0.86, -3.4, 4.4], [0.94, -2, 3]]),
  calves: (j, s, o) => row(legFront(s, o).sh.at, [[0.12, 2, 4.4], [0.3, 2.4, 5.4], [0.46, 2.2, 4.6], [0.6, 2, 3.4]]),
};
const SAME = { shoulders: 'delts', 'rear-delts': 'delts', 'side-delts': 'delts' };
/** A working muscle on a figure facing you: both sides, or the near one alone on a side-view pose turned to face you. [] for one behind the lifter. */
export function frontShape(j, name, c) {
  const shape = MUSCLES[SAME[name] ?? name];
  if (!shape) return [];
  const q = j.view === 'front' ? j : facing(j);
  return (j.view === 'front' ? ['far', 'near'] : ['near']).flatMap((k) => lit(name, shape(q, q[k], OUT[k]), c));
}
