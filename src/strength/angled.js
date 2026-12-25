/**
 * A lying press seen the way a spotter sees it: standing at the lifter's
 * feet, looking down the bench from a little above. One picture shows both
 * things to get right: the elbows open out, and the weights go up over the
 * shoulders. The side view can only show the second.
 *
 * It is the same arm the side view draws (card.js jointsOf), so nothing here
 * decides how the lift is done. A lift asks for this view with `angled` in its
 * move file. Original art: no face, no brand's dumbbell.
 */
import { rad, SEG, partPoint } from './figure.js';
import { guideLines, guidesOf } from './guides.js';
import { jointsOf, repPhase, toSvg, esc, PIC } from './card.js';
import { smooth } from './anatomy.js';
import { brush, press, path } from './ink-brush.js';
import { camera, hull, ring, ball, joined, solid, tube, between } from './solid.js';
import { loadOf, LATELY } from './load.js';
import { deep, rest } from './muscle-hue.js';

/** The picture's height (it is PIC wide). */
export const ANGLED_H = 200;
/**
 * Where the camera stands: low, at the foot end of the bench, straight on. Low, because from high up a press travels toward the
 * head in the picture; from here up is up. High enough to see over the knees how far the elbows open and where the head lies.
 */
export const STAND = { lift: 36, round: 0, aim: [112, 116, 0], far: 260, zoom: 1.12, mid: [100, 120] };
/** The side view turned toward the feet and raised: both weights apart, the elbows' width, and the whole chest in sight when it works hardest (from straight aside the arm covers it). Pass as `stand`. */
export const TURNED = { round: 45, lift: 32, zoom: 1.3, mid: [110, 108] };
/** Can a lesson bring the camera round on this lift (from the side the arm hides how far out it is)? */
export const isTurned = (move) => !!move.angled?.turned;
const mixAt = (a, b, u) => (Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * u) : a + (b - a) * u);
/** Where the camera stands on its way from straight aside (0, where the way in was drawn) to turned (1). */
export function swing(move, u) {
  const own = move.angled.stand ?? {};
  const aim = own.aim ?? STAND.aim;
  const from = { round: 90, lift: 0, zoom: 1, far: 2000, mid: [aim[0], aim[1]] }; // exactly where the side view has them, so one can give way to the other
  const to = { far: STAND.far, ...TURNED };
  return { aim, ...Object.fromEntries(Object.keys(from).map((k) => [k, mixAt(from[k], to[k], k === 'far' ? u ** 0.5 : u)])) };
}
/** From higher up while an angle is on the picture, so its fan opens out: all the way to a flat bench, less to a tilted one, which faces you already. */
const higher = (stand, move, u) => ({ ...stand, lift: stand.lift + (move.angled.pad.incline ? 6 : 26) * u });

/**
 * The rep of a turned lift, as the set and the lesson draw it. o: { sec, phase, ring: parts to circle, guide, guideO,
 * turn: 0..1 how far the camera has come round (1: there), clean: no mark of how far to go }.
 */
export function turnedView(move, at, { sec = null, phase = null, ring = [], ringO = null, guide = null, guideO = 1, turn = 1, clean = false } = {}) {
  const marks = ({ cam, j, armOf: arm }) => {
    const spots = { hands: (o) => arm(o).wrist, elbow: (o) => arm(o).elbow, shoulder: (o) => arm(o).shoulder };
    const near = (part) => (spots[part] ? spots[part](1) : part === 'handsFar' ? arm(-1).wrist : [...partPoint(j, part), 0]);
    return [
      ...ring.map((part) => ({ k: 'circle', at: cam.at(near(part)), r: 13, c: 'none', stroke: 'cyan', sw: 3, ...(ringO !== null && { o: ringO }) })),
      ...(guide === null ? [] : guideLines(move, j, guide, guideO, { cam, arm, low: (o) => armOf(jointsOf(move, 1), o), pad: move.angled.pad })),
    ];
  };
  const form = guide !== null && guidesOf(move.id)[guide]?.kind === 'flare'; // good and bad are on the picture: the muscle's color steps back, so each color says one thing
  return angledView(move, at, { sec, phase, marks, muscle: form ? 1 - guideO : 1, gate: guide === null && !clean, stand: form ? higher(swing(move, turn), move, guideO) : swing(move, turn) }).map((p) => (p.k === 'poly' && p.pts.length > 8 ? { ...p, pts: fewer(p.pts) } : p));
}
/** The same outline with the points nobody could see left out (closer than `off` to the line past them): this view redraws many times a second. */
function fewer(pts, off = 0.18) {
  const out = [pts[0]];
  let from = 0;
  for (let i = 2; i < pts.length; i++) {
    const [a, b] = [pts[from], pts[i]];
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    const long = Math.hypot(dx, dy) || 1;
    for (let k = from + 1; k < i; k++) if (Math.abs((pts[k][0] - a[0]) * dy - (pts[k][1] - a[1]) * dx) / long > off) { out.push(pts[i - 1]); from = i - 1; break; }
  }
  out.push(pts.at(-1));
  return out;
}
const HALF = 20; // middle of the body to a shoulder
const FLOOR = 179;
const PAD = 17; // half the bench's width

/** Trunk slices, hip to collar, for a lifter flat on a bench: [x, half width, half thickness, y of the middle]. onBody() turns them to the pad's angle. */
const TRUNK = [[70, 12.5, 8.5, 130], [78, 13.6, 10, 129.5], [90, 12.6, 9, 130], [100, 13.4, 9.6, 129.6], [110, 16, 11, 128.6], [118, 17.4, 11.2, 128.4], [126, 16, 9.6, 129], [132, 10, 6.5, 129.5]];
/** The trunk at x: its row, filled in between slices. */
function slice(x) {
  const i = Math.min(Math.max(TRUNK.findIndex((r) => r[0] > x), 1), TRUNK.length - 1);
  const [a, b] = [TRUNK[i - 1], TRUNK[i]];
  return between(a, b, Math.min(Math.max((x - a[0]) / (b[0] - a[0]), 0), 1));
}
/** A point on the front of the trunk (it faces up): x along the body, side -1..1 across it. */
const skin = (x, side) => { const [, w, h, y] = slice(x); return [x, y - h * Math.sqrt(Math.max(1 - side * side, 0)), side * w]; };

/** The lifter's own directions: along the trunk to the head, and out of the chest. A point of the flat body, put where this body lies. */
function onBody(j) {
  const L = Math.hypot(j.shoulder[0] - j.hip[0], j.shoulder[1] - j.hip[1]);
  const t = [(j.shoulder[0] - j.hip[0]) / L, (j.shoulder[1] - j.hip[1]) / L];
  const n = [t[1], -t[0]];
  return {
    at: ([x, y, z]) => [j.hip[0] + t[0] * (x - 78) + n[0] * (128 - y), j.hip[1] + t[1] * (x - 78) + n[1] * (128 - y), z],
    thick: (h) => [n[0] * h, n[1] * h, 0],
  };
}

/** Both arms' joints in space. o: +1 the lifter's left, -1 the right (the same arm, mirrored). */
const armOf = (j, o) => {
  const out = (p, z) => [p[0], p[1], o * (HALF + z)];
  const [shoulder, elbow, wrist] = [out(j.shoulder, 0), out(j.near.elbow, j.near.z.elbow), out(j.near.wrist, j.near.z.wrist)];
  // a locked-out arm keeps a few degrees of bend. Looked at along its length those few degrees read as a bent arm, so the
  // last of the bend is drawn out straight; past 40 degrees the elbow is exactly where the side view has it
  const reach = Math.hypot(...shoulder.map((v, k) => wrist[k] - v));
  const bend = 180 - (Math.acos(Math.min(Math.max((SEG.upper ** 2 + SEG.fore ** 2 - reach ** 2) / (2 * SEG.upper * SEG.fore), -1), 1)) * 180) / Math.PI;
  const u = Math.min(Math.max((40 - bend) / 25, 0), 1);
  return { shoulder, elbow: between(elbow, between(shoulder, wrist, SEG.upper / (SEG.upper + SEG.fore)), u * u * (3 - 2 * u)), wrist };
};

/** Which way a handle lies: across the body, turned some degrees off that. o: +1 the lifter's left hand, -1 the right. */
const lies = (turn, o) => [-Math.sin(rad(turn) * o), 0, Math.cos(rad(turn) * o)];

/** An adjustable dumbbell, round: plates in a stack on each side of a handle, a dial on each end. axis: the way the handle runs. */
function bell(cam, at, axis) {
  const from = Math.abs(axis[0]) > 0.8 ? [0, 0, 1] : [1, 0, 0]; // any way square to the handle
  const off = from.reduce((sum, v, k) => sum + v * axis[k], 0);
  const raw = from.map((v, k) => v - off * axis[k]);
  const u = raw.map((v) => v / Math.hypot(...raw));
  const w = [axis[1] * u[2] - axis[2] * u[1], axis[2] * u[0] - axis[0] * u[2], axis[0] * u[1] - axis[1] * u[0]];
  const on = (d) => at.map((v, k) => v + axis[k] * d);
  const disc = (d, r) => ring(cam, on(d), u.map((v) => v * r), w.map((v) => v * r));
  const ends = [-1, 1].sort((a, b) => cam.depth(on(b * 10)) - cam.depth(on(a * 10))); // the farther end first
  const end = (s) => {
    const seen = cam.depth(on(s * 40)) < cam.depth(on(0)); // its outside faces the camera
    const plates = [[5.4, 8.1, 8.6], [8.5, 11.2, 8.6], [11.6, 14, 7.4]];
    const order = seen ? plates : [...plates].reverse();
    return [
      ...order.flatMap(([a, b, r]) => [
        path(hull([...disc(s * a, r), ...disc(s * b, r)]), 'kit', { stroke: 'bg', sw: 2, under: true }),
        path(disc(s * (seen ? b : a), r - 0.9), 'panel'),
      ]),
      ...(seen ? [path(disc(s * 14, 4), 'kit'), path(disc(s * 14, 2.6), 'panel')] : []),
    ];
  };
  const handle = path(brush([cam.at(on(-6)), cam.at(on(6))], () => 3.4 * cam.size(at)), 'kit', { stroke: 'bg', sw: 1.4, under: true });
  return { behind: [...end(ends[0]), handle], front: end(ends[1]) };
}

/** A closed hand on the handle, palm to the feet: four fingers come over the top toward you, the thumb under, on the inside. */
function fist(cam, at, o) {
  const s = cam.size(at);
  const [x, y] = cam.at(at);
  const p = (u, v) => [x + o * u * s, y + v * s];
  const line = (pts, w) => path(brush(smooth(pts.map(([u, v]) => p(u, v)), 4), press(w * s, 0.4, 0.3)), 'bg');
  return [
    path(smooth([p(-4.9, -2.6), p(-2.6, -4.4), p(1.6, -4.5), p(4.6, -3), p(5, 0.6), p(3.8, 3.2), p(0, 3.9), p(-3.8, 3.3), p(-5.1, 0.6)], 3, true), 'body', { stroke: 'bg', sw: 2.6, under: true }),
    ...[-2.5, 0, 2.5].map((u) => line([[u, -3.2], [u * 0.98, 0], [u * 0.94, 2.2]], 0.95)),
    path(smooth([p(-5, 1.6), p(-3.4, 1.3), p(-0.2, 2.8), p(0.2, 4.4), p(-1.8, 5), p(-4.4, 4)], 3, true), 'body', { stroke: 'bg', sw: 1.3, under: true }),
  ];
}

/** The bench: a padded board and its two feet, long way on. */
function benchOf(cam, { x0, x1, y, incline = 0, hinge = x0, seat = 0 }, onFloor = []) {
  const box = (a, b, w, top, low, c, more) => path(hull([a, b].flatMap((x) => [-w, w].flatMap((z) => [top, low].map((v) => cam.at([x, v, z]))))), c, more);
  const post = (x, top = y) => [box(x - 1.6, x + 1.6, 1.8, top + 6, FLOOR, 'far'), box(x - 3, x + 3, 30, FLOOR - 4, FLOOR, 'far', { stroke: 'bg', sw: 1.6, under: true })];
  // the floor in square mats, lines running the same way as the bench: both are level, so the bench reads as level too
  const tile = (a, b) => ({ k: 'line', pts: [cam.at([a[0], FLOOR, a[1]]), cam.at([b[0], FLOOR, b[1]])], w: 1, c: 'rule', o: 0.45 });
  const floor = [...[-90, -54, -18, 18, 54, 90].map((z) => tile([40, z], [260, z])), ...[60, 96, 132, 168, 204, 240].map((x) => tile([x, -110], [x, 110]))];
  // one padded board from a point, tipped up toward the head
  const board = ([bx, by], tip, long) => {
    const [d, n] = [[Math.cos(rad(tip)), -Math.sin(rad(tip))], [Math.sin(rad(tip)), Math.cos(rad(tip))]];
    const P = (u, down, z) => cam.at([bx + d[0] * u + n[0] * down, by + d[1] * u + n[1] * down, z]);
    return [
      path(hull([0, long].flatMap((u) => [-PAD, PAD].flatMap((z) => [P(u, 0, z), P(u, 8, z)]))), 'far', { stroke: 'bg', sw: 2, under: true }),
      path(hull([2, long - 2].flatMap((u) => [2 - PAD, PAD - 2].map((z) => P(u, 0, z)))), 'panel', { stroke: 'kit', sw: 1.6 }),
    ];
  };
  const shade = path(hull([[x0 - 2, -PAD], [x0 - 2, PAD], [x1 + 4, -PAD], [x1 + 4, PAD]].map(([x, z]) => cam.at([x, FLOOR, z * 1.25]))), 'panel');
  return [
    ...floor, shade, ...onFloor,
    ...post(x1 - 16, incline ? y - 40 : y), ...post(x0 + 22),
    ...(incline ? [...board([hinge, y], incline, x1 - hinge), ...board([x0, y - (hinge - x0) * Math.tan(rad(seat))], -seat, (hinge - x0) / Math.cos(rad(seat)))] : board([x0, y], 0, x1 - x0)),
  ];
}

/**
 * Head: a skull, a jaw, and just enough face to say which way he looks (brows, a nose, a mouth, an ear), each pinned to its
 * height on the head: brows half way up, nose and mouth under them, the headband on the forehead above. One thin headband,
 * all the way round, square to the head, so it sits at one height from every side.
 */
function headOf(cam, j) {
  const B = onBody(j);
  const [t, n] = [B.at([79, 128, 0]), B.thick(1)].map((v, i) => (i ? v : [v[0] - j.hip[0], v[1] - j.hip[1]]));
  const c = [j.head[0] + t[0], j.head[1] + t[1], 0];
  const along = (x, up, z) => [c[0] + t[0] * x + n[0] * up, c[1] + t[1] * x + n[1] * up, z];
  const round = (x) => Math.sqrt(Math.max(1 - (x / 9.4) ** 2, 0.02));
  const fwd = (x) => (x < 0 ? 1.5 * Math.sin(Math.min(-x / 8, 1) * Math.PI * 0.7) : -0.9 * Math.min(x / 6, 1)); // the jaw sits forward, the crown back
  const on = (x, side) => along(x, fwd(x) + 7.9 * round(x) * Math.sqrt(Math.max(1 - side * side, 0)), side * 7 * round(x));
  const slices = [-9.2, -8, -6, -3, 0, 3, 6, 8.2, 9.2].map((x) => ring(cam, along(x, fwd(x), 0), [0, 0, (x < -4 ? 5.9 : 7) * round(x)], B.thick(7.9 * round(x))));
  // the part of a hoop round the head that faces you
  const hoop = (x) => Array.from({ length: 49 }, (_, i) => { const a = (2 * Math.PI * i) / 48; return along(x, fwd(x) + 8.3 * round(x) * Math.sin(a), 7.4 * round(x) * Math.cos(a)); });
  const [low, high] = [hoop(5.1), hoop(7.2)];
  const mid = cam.depth(along(5.6, fwd(5.6), 0));
  const seen = low.map((p, i) => cam.depth(p) + cam.depth(high[i]) < 2 * mid + 0.4);
  const first = seen.findIndex((v, i) => v && !seen[(i + 47) % 48]);
  const arc = []; // hoops are closed: 48 steps round
  for (let i = 0; first >= 0 && i < 48 && seen[(first + i) % 48]; i++) arc.push((first + i) % 48);
  // the face: only the parts turned toward you
  const facing = (x, s) => cam.depth(on(x, s)) < cam.depth(along(x, fwd(x), 0)) - 0.6;
  const stroke = (list, w, peak = 0.5) => { const pts = list.filter(([x, s]) => facing(x, s)); return pts.length < 3 ? [] : [path(brush(smooth(pts.map(([x, s]) => cam.at(on(x, s))), 4), press(w * cam.size(c), peak, 0.25)), 'bg')]; };
  const tip = along(-1.6, fwd(-1.6) + 7.9 * round(-1.6) + 1.5, 0);
  const nose = hull([cam.at(on(1.8, 0)), cam.at(tip), ...[-0.2, 0, 0.2].map((s) => cam.at(on(-2.5, s)))]);
  const lips = hull([-3.7, -4.7, -5.6].flatMap((x, i) => [-0.24, 0.24].map((s) => { const p = on(x, s); const out = i === 1 ? 0.7 : 0; return cam.at([p[0] + n[0] * out, p[1] + n[1] * out, p[2]]); })));
  const chin = ball(cam, along(-7, fwd(-7) + 7.9 * round(-7) - 1.7, 0), 2.2);
  const ear = [1, -1].filter((o) => cam.depth(along(-0.6, -1.4, o * 7)) < cam.depth(along(-0.6, -1.4, 0)) - 3).map((o) => path(smooth([[1.4, -1.6], [1, -3], [-1.2, -2.8], [-2.4, -1.4], [-1, -0.6]].map(([x, up]) => cam.at(along(x, up, o * 6.9))), 4, true), 'body', { stroke: 'bg', sw: 1.2, under: true }));
  const face = [
    ...[1, -1].flatMap((o) => stroke([[0.3, o * 0.2], [0.8, o * 0.34], [0.7, o * 0.46], [0.2, o * 0.56]], 1.4, 0.4)), // brows
    ...(facing(-2.6, 0) ? [path(brush(smooth([on(-2.4, -0.24), along(-2.3, fwd(-2.3) + 7.9 * round(-2.3) + 1.3, 0), on(-2.4, 0.24)].map((p) => cam.at(p)), 4), press(1.1 * cam.size(c), 0.5, 0.3)), 'bg')] : []), // under the nose
    ...stroke([[-4.9, -0.34], [-5.1, -0.17], [-5.1, 0], [-5.1, 0.17], [-4.9, 0.34]], 1.2), // mouth
    ...ear,
  ];
  const band = arc.length > 2 ? [path([...arc.map((i) => cam.at(high[i])), ...arc.reverse().map((i) => cam.at(low[i]))], 'mood', { stroke: 'bg', sw: 1.3, under: true })] : [];
  return [
    ...solid(tube(cam, [j.shoulder[0], j.shoulder[1], 0], along(-5, 0, 0), [[0, 6], [1, 5.2]]), 'body'),
    ...solid([...joined(slices), nose, lips, chin], 'body'),
    ...face,
    ...band,
  ];
}

/** One chest muscle as an outline on the trunk; upper: only the part under the collarbone. */
function chest(cam, B, o, upper = false) {
  const p = upper ? [[122.5, 0.12], [124.5, 0.45], [122, 0.8], [117.4, 0.86], [115.8, 0.5], [116.8, 0.09]] : [[122.5, 0.12], [124.5, 0.45], [122, 0.8], [116, 0.86], [109.5, 0.78], [106.8, 0.46], [108.6, 0.13], [115, 0.07]];
  return smooth(p.map(([x, s]) => cam.at(B.at(skin(x, seen(cam, B, x, o * s))))), 4, true);
}
/** How far round the trunk (side) a point can lie and still face you: past the edge it stops at the edge, so a turned view keeps both halves. */
function seen(cam, B, x, side) {
  const [, w, h] = slice(x);
  const faces = (v) => { const p = skin(x, v); const out = [p[0], p[1] - Math.sqrt(1 - v * v) / h, p[2] + v / w]; return cam.depth(B.at(out)) < cam.depth(B.at(p)); };
  let v = side;
  while (Math.abs(v) > 0.03 && !faces(v)) v *= 0.93;
  return v;
}

function trunkOf(cam, j, muscles, load, show = 1, upper = false, hue = 'work') {
  const B = onBody(j);
  const slices = TRUNK.map(([x, w, h, y]) => ring(cam, B.at([x, y, 0]), [0, 0, w], B.thick(h)));
  const line = (pts, w, peak = 0.4) => path(brush(smooth(pts.map(([x, s]) => cam.at(B.at(skin(x, s)))), 5), press(w, peak)), 'bg');
  // only what faces you: from the side the far half of the chest is out of sight
  const both = (f) => [-1, 1].filter((o) => cam.depth(B.at(skin(110, o * 0.55))) < cam.depth(B.at([110, 128.6, 0]))).flatMap(f);
  const works = muscles.includes('chest') && show > 0.01;
  return [
    ...solid(joined(slices), 'body'),
    ...(works ? [-1, 1].flatMap((o) => [
      ...(hue === 'work' ? [path(chest(cam, B, o), 'idle', { o: (rest().o ?? 1) * show })] : []),
      path(chest(cam, B, o), hue, { o: (upper ? 0.24 + 0.26 * load : deep(load)) * show }), // one color, only brighter as the load builds
      ...(upper ? [path(chest(cam, B, o, true), hue, { o: (0.3 + 0.7 * load) * show })] : []), // a tipped-up bench asks most of the upper chest
    ]) : []),
    ...both((o) => [
      line([[107.4, o * 0.1], [105.6, o * 0.45], [109, o * 0.86]], 2),
      line([[101, o * 0.28], [94, o * 0.34], [87, o * 0.24]], 1.4),
      line([[104, o * 0.9], [97, o * 0.8], [90, o * 0.86]], 1.5),
    ]),
    line([[123, 0], [114, 0], [107, 0]], 1.5), line([[104, 0], [95, 0], [86, 0]], 1.3),
    ...[101.6, 95.6].map((x) => line([[x, -0.3], [x - 0.8, 0], [x, 0.3]], 1.1, 0.5)),
  ];
}

const unit3 = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); };
const from3 = (a, b) => b.map((x, i) => x - a[i]);

/**
 * One leg as one body, hip to toe: a thigh fuller in front, a kneecap, a calf fuller behind, and a shoe with a heel, an arch and
 * a flat sole. One edge goes round all of it, so no joint looks bolted on; the knee is told by its shape and two short strokes.
 */
function legOf(cam, j, o) {
  const L = j.near;
  const hip = [j.hip[0] - 1, j.hip[1] + 1, o * 8];
  const knee = [L.knee[0], L.knee[1], o * 21];
  const ankle = [L.ankle[0], L.ankle[1] - 5, o * 22];
  const [up, down] = [unit3(from3(knee, hip)), unit3(from3(knee, ankle))];
  const cap = unit3([0, 1, 2].map((i) => -(up[i] + down[i]))); // where the kneecap points: away from the inside of the bend
  const square = (d) => { const s = cap.reduce((sum, v, i) => sum + v * d[i], 0); return unit3(cap.map((v, i) => v - s * d[i])); };
  const [quad, shin] = [square(up), square(down)];
  const on = (a, b, u, d, off) => between(a, b, u).map((v, i) => v + d[i] * off);
  const rows = (a, b, d, list) => { // rounded between the rows
    const offs = smooth(list.map(([u, , off]) => [u, off]), 3);
    return smooth(list.map(([u, r]) => [u, r]), 3).map(([u, r], i) => ball(cam, on(a, b, u, d, offs[i][1]), r));
  };
  const leg = [
    ...rows(hip, knee, quad, [[0.35, 7.7, 0.6], [0.6, 7, 0.7], [0.82, 5.9, 0.5], [0.95, 5.2, 0.6]]),
    ball(cam, knee.map((v, i) => v + cap[i] * 1.1), 5),
    ...rows(knee, ankle, shin, [[0.1, 4.9, 0.3], [0.24, 5.4, -1.1], [0.4, 5.2, -1.5], [0.62, 3.9, -0.7], [0.85, 2.9, 0], [1, 2.9, 0]]),
  ];
  // the shoe: slices from heel to toe, each flat on the floor: [along the foot, half width, height, how far the sole lifts (the arch)]
  const point = unit3([L.toe[0] - L.heel[0], 0, o * 3.2]);
  const wide = [-point[2], 0, point[0]];
  const shoe = [[-6.4, 2.6, 5.5, 0], [-4.8, 3.6, 8.4, 0], [-1, 3.8, 9.6, 0], [3, 3.7, 8.6, 0.5], [7, 4.1, 6.4, 0.2], [11, 4.3, 4.9, 0], [14.6, 3.5, 3.9, 0], [16.4, 1.8, 2.8, 0]].map(([d, w, h, lift]) => {
    const p = [ankle[0] + point[0] * d, FLOOR + 0.6, ankle[2] + point[2] * d];
    return Array.from({ length: 9 }, (_, i) => { const a = (Math.PI * i) / 8; const c = Math.cos(a); const y = i === 0 || i === 8 ? lift : Math.max(lift, h * Math.sin(a) ** 0.7); return cam.at([p[0] + wide[0] * c * w, p[1] - y, p[2] + wide[2] * c * w]); });
  });
  const across = (u, r) => { const p = between(hip, knee, u); return ring(cam, p, [0, 0, r], [0, r, 0]); }; // the thigh runs along the bench
  const side = unit3([down[1] * cap[2] - down[2] * cap[1], down[2] * cap[0] - down[0] * cap[2], down[0] * cap[1] - down[1] * cap[0]]);
  const mark = (list, w, peak = 0.45) => path(brush(smooth(list.map(([d, f, s]) => cam.at(knee.map((v, i) => v + down[i] * d + cap[i] * f + side[i] * s))), 5), press(w * cam.size(knee), peak)), 'bg');
  const towardUs = cam.depth(knee.map((v, i) => v + cap[i] * 6)) - cam.depth(knee); // under 0: the kneecap faces the camera
  const near = cam.depth(knee.map((v, i) => v + side[i] * 5)) < cam.depth(knee) ? 1 : -1;
  return [
    ...solid([...joined(shoe), ...joined(leg)], 'body'),
    ...(towardUs < -3 ? [mark([[2.8, 5.4, near * 4.2], [4.7, 5, near * 1.6], [4.9, 5, -near * 1.4], [3.4, 5.4, -near * 3.8]], 1.2, 0.5)] : []), // under the kneecap
    ...(towardUs > -4.5 ? [mark([[3.4, -6, near * 3.4], [1.6, -3.4, near * 4.4], [0.4, -0.6, near * 5], [0.6, 1.6, near * 4.8]], 1.7, 0.25)] : []), // the crease, from behind the knee
    ...solid(joined([across(-0.02, 9), across(0.25, 8.9), across(0.56, 8.4)]), 'far'), // a leg of the shorts, with a clean hem
  ];
}

/** The top of the shorts, over both legs: one straight waistband across the hips. From the feet it dips a little at the front, so it looks level. */
function waistOf(cam, j, { lift, round }) {
  const B = onBody(j);
  const pad = (Math.atan2(j.hip[1] - j.shoulder[1], j.shoulder[0] - j.hip[0]) * 180) / Math.PI; // a tipped-up back is seen squarer
  const lean = Math.cos(rad(Math.min(Math.abs(round), 90))) / Math.tan(rad(Math.min(Math.max(lift + pad, 34), 110)));
  const cut = (x) => { const [, w, h, y] = slice(x); return ring(cam, [0, 0, 0], [1, 0, 0], [0, 1, 0]).map((_, i, all) => { const a = (2 * Math.PI * i) / all.length; const up = Math.sin(a) * (h + 0.7); return cam.at(B.at([x - Math.max(up, 0) * lean, y - up, Math.cos(a) * (w + 0.7)])); }); };
  const [top, low] = [cut(87), cut(84)].map((all) => (Math.abs(round) < 45 ? all.slice(0, 9) : all)); // from the feet only the front of it shows; from the side, all of it
  const seat = [...top, ...[[70, 12.7, 8.7], [78, 13.8, 10.2]].flatMap(([x, w, h]) => ring(cam, B.at([x, 129.8, 0]), [0, 0, w], B.thick(h)))];
  return [path(hull(seat), 'far'), path(hull([...top, ...low]), 'kit', { stroke: 'bg', sw: 1.6, under: true })];
}

/** The upper arm, forearm and shoulder cap of one arm. */
function armInk(cam, A) {
  const upper = tube(cam, A.shoulder, A.elbow, [[-0.04, 5.6], [0.12, 6.6], [0.3, 5.9], [0.5, 5.8], [0.82, 4.3], [1, 4]]);
  const fore = tube(cam, A.elbow, A.wrist, [[0, 4], [0.2, 4.9], [0.42, 4.4], [0.7, 3.1], [0.97, 2.6]]);
  const open = A.tip ? tube(cam, A.wrist, A.tip, [[-0.1, 2.9], [0.35, 3.5], [0.7, 3], [1, 2]]) : []; // an empty hand, one shape with the arm
  // the shoulder grows out of the trunk: no edge where they meet, only a stroke under the round of the muscle
  const o = Math.sign(A.shoulder[2]);
  const root = hull([...ball(cam, [A.shoulder[0], A.shoulder[1], A.shoulder[2] - o * 0.6], 5.2), ...ball(cam, [A.shoulder[0] + 3, A.shoulder[1], A.shoulder[2] - o * 5], 2.6)]);
  const s = cam.size(A.shoulder);
  const [a, b] = [cam.at(A.shoulder), cam.at(A.elbow)];
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const [d, n] = [[(b[0] - a[0]) / L, (b[1] - a[1]) / L], [-(b[1] - a[1]) / L * o, (b[0] - a[0]) / L * o]];
  const on = (u, v) => [a[0] + d[0] * L * u + n[0] * v * s, a[1] + d[1] * L * u + n[1] * v * s];
  const w = cam.at(A.wrist);
  const fold = 1 - (d[0] * (w[0] - b[0]) + d[1] * (w[1] - b[1])) / (Math.hypot(w[0] - b[0], w[1] - b[1]) || 1); // 0 on a straight arm, where that stroke would look like a fold
  const deep = 1.5 * Math.min(Math.max((fold - 0.02) / 0.1, 0), 1);
  const round = deep > 0.1 ? [path(brush(smooth([on(0.16, 4.8), on(0.4, 2.6), on(0.5, -0.6), on(0.42, -3.6)], 4), press(deep, 0.4)), 'bg')] : [];
  // held straight, the arm is told by the edge of the shoulder cap and a short crease at the elbow
  const held = 1 - Math.min(Math.max((fold - 0.02) / 0.1, 0), 1);
  const long = L / (s * SEG.upper); // 1 seen from the side, 0 along its length
  const straight = held > 0.1 && long > 0.25 ? [
    path(brush(smooth([on(0.1, -5.4), on(0.34, -3.4), on(0.5, -0.4), on(0.44, 2)], 4), press(1.5 * held, 0.4)), 'bg'),
    path(brush(smooth([on(1, -3.4), on(1.05, -1), on(1, 1.4)], 4), press(1.2 * held, 0.5)), 'bg'),
  ] : [];
  return [...solid([...upper, ...fore, ...open], 'body'), path(root, 'body'), ...round, ...straight];
}

/**
 * The picture as primitives in a PIC x ANGLED_H box, or null for a lift that has no such view.
 * @param {object} move @param {number|string} at the moment: 0..1 of the way down, or a card's name
 * @param {{sec?:number, phase?:(s:number)=>number, stand?:object, marks?:Function, beside?:Function, under?:Function, tint?:object, gate?:boolean}} when
 *   only: 'body' leaves out the bench, the floor and the frame; arms: (o) => { shoulder, elbow, wrist } to place the arms, with tip for an empty hand or axis (and fade) for a dumbbell; muscle: 0..1, how much of the working muscle shows;
 *   for a moving picture: the second, and where the rep is at a second; stand: another place for the camera; marks, beside and under: more to draw, over the lifter, between the body and the arms, or on the floor; tint: { c, o } a wash over the upper arms; gate: the marks at the height to reach
 */
export function angledView(move, at, { sec = null, phase = null, stand = {}, marks = null, beside = null, under = null, tint = null, gate = true, only = null, arms = null, muscle = 1, hue = 'work' } = {}) {
  const told = move.angled;
  const j = jointsOf(move, at);
  if (!told || !(j.near.z || arms)) return null;
  const from = { ...STAND, ...told.stand, ...stand };
  const cam = camera(from);
  const aside = from.round > 40; // seen more from the side than from the feet: the far arm and leg go behind the body
  const when = phase ?? ((s) => repPhase(move.tempo, s, move.starts));
  const low = jointsOf(move, 'bottom');
  const before = sec === null ? null : jointsOf(move, when(sec - LATELY));
  const there = !arms && Math.abs(low.near.wrist[1] - j.near.wrist[1]) < 1.5;
  const side = (o) => {
    if (arms) {
      const A = arms(o);
      if (!A.axis) return armInk(cam, A);
      const at = [A.wrist[0] - 2.4, A.wrist[1] - 2.6, A.wrist[2]];
      const B = bell(cam, at, A.axis);
      const seen = (list) => (A.fade === undefined ? list : list.map((p) => ({ ...p, o: (p.o ?? 1) * A.fade })));
      const fist1 = fist(cam, at, o);
      return [...armInk(cam, A), ...seen(B.behind), ...(aside ? [...seen(B.front), ...fist1] : [...fist1, ...seen(B.front)])];
    }
    const A = armOf(j, o);
    const hold = [A.wrist[0] - 2.4, A.wrist[1] - 2.6, A.wrist[2]]; // the handle lies in the palm, on the side of the feet
    const B = bell(cam, hold, lies(told.turn, o));
    const W = armOf(low, o).wrist; // where the weight comes down to: a mark each side of it, lime when it is there
    const mark = (a, b) => ({ k: 'line', pts: [cam.at([W[0], W[1], o * (Math.abs(W[2]) + a)]), cam.at([W[0], W[1], o * (Math.abs(W[2]) + b)])], w: 3, c: there ? 'lime' : 'cyan' });
    return [...(!gate || from.round > 70 ? [] : [mark(17.5, 25)]), ...armInk(cam, A), ...(tint?.o ? [path(hull([...ball(cam, between(A.shoulder, A.elbow, 0.12), 6), ...ball(cam, between(A.shoulder, A.elbow, 0.5), 5.6), ...ball(cam, A.elbow, 4.3)]), tint.c, { o: tint.o })] : []), ...B.behind, ...((told.turn > 45) !== aside ? [...fist(cam, hold, o), ...B.front] : [...B.front, ...fist(cam, hold, o)])];
  };
  const body = [
    ...(aside ? [...side(-1), ...legOf(cam, j, -1)] : []),
    ...headOf(cam, j),
    ...trunkOf(cam, j, move.muscles, arms ? 0 : loadOf(move, 'chest', j, before), muscle, told.upper, hue),
    ...(beside ? beside({ cam, j, armOf: (o) => armOf(j, o) }) : []),
    ...(aside ? [...legOf(cam, j, 1), ...waistOf(cam, j, from), ...side(1)] : [...side(-1), ...side(1), ...legOf(cam, j, -1), ...legOf(cam, j, 1), ...waistOf(cam, j, from)]),
  ];
  if (only === 'body') return body;
  return [
    { k: 'rect', x: 0.8, y: 0.8, w: PIC - 1.6, h: ANGLED_H - 1.6, rx: 8, c: 'bg', stroke: 'rule', sw: 1 },
    ...benchOf(cam, told.pad, under ? under({ cam, armOf: (o) => armOf(j, o) }) : []),
    ...body,
    ...(marks ? marks({ cam, j, armOf: (o) => armOf(j, o) }) : []),
    { k: 'rect', x: 0.8, y: 0.8, w: PIC - 1.6, h: ANGLED_H - 1.6, rx: 8, c: 'none', stroke: 'rule', sw: 1 }, // the frame, over the legs it cuts off
  ];
}

/** The view as an SVG string; '' for a lift that has none. */
export function angledSvg(move, at, when) {
  const prims = angledView(move, at, when);
  return prims ? `<svg class="st-fig" viewBox="0 0 ${PIC} ${ANGLED_H}" role="img" aria-label="${esc(`${move.name}, seen from the feet`)}" font-family="Manrope, ui-sans-serif, system-ui, sans-serif">${prims.map(toSvg).join('')}</svg>` : '';
}
